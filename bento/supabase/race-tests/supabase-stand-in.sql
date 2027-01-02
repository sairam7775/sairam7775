-- Race bench · the parts of Supabase the migrations expect, for a plain
-- Postgres (embedded-postgres). Runs once, before 0001. Not a migration:
-- live Supabase has the real ones.
--
-- Stands in for:
--   - the API roles anon, authenticated and service_role, and Supabase's
--     default grants to them on everything new in public;
--   - auth.users (only the columns the migrations touch, and
--     email_confirmed_at, which 0062 reads) and auth.uid(),
--     read from request.jwt.claim.sub as PostgREST sets it;
--   - storage.buckets, storage.objects and storage.foldername (0004);
--   - PostGIS, which the embedded binaries don't include: 0001 makes three
--     geography(point, 4326) columns and two GiST indexes on them, and
--     0035 and 0043 write points with ST_SetSRID(ST_MakePoint(...)). Here
--     a point is kept as its text; nothing in the bench reads one.

-- ---------------------------------------------------------------- roles
create role anon nologin noinherit;
create role authenticated nologin noinherit;
create role service_role nologin noinherit bypassrls;

grant usage on schema public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;

-- ----------------------------------------------------------------- auth
create schema auth;
grant usage on schema auth to anon, authenticated, service_role;

create table auth.users (
  id                 uuid primary key,
  email              text,
  email_confirmed_at timestamptz,
  raw_user_meta_data jsonb not null default '{}'::jsonb,
  created_at         timestamptz not null default now()
);

create function auth.uid() returns uuid
language sql stable
as $$
  select coalesce(
    nullif(current_setting('request.jwt.claim.sub', true), ''),
    nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub'
  )::uuid
$$;

create function auth.role() returns text
language sql stable
as $$
  select coalesce(
    nullif(current_setting('request.jwt.claim.role', true), ''),
    nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role'
  )
$$;

grant execute on function auth.uid(), auth.role() to anon, authenticated, service_role;

-- -------------------------------------------------------------- storage
create schema storage;
grant usage on schema storage to anon, authenticated, service_role;

create table storage.buckets (
  id                 text primary key,
  name               text not null,
  public             boolean default false,
  file_size_limit    bigint,
  allowed_mime_types text[]
);

create table storage.objects (
  id        uuid primary key default gen_random_uuid(),
  bucket_id text references storage.buckets (id),
  name      text,
  owner     uuid
);
alter table storage.objects enable row level security;

create function storage.foldername(name text) returns text[]
language sql immutable
as $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;

-- -------------------------------------------------------------- PostGIS
create schema extensions;
grant usage on schema extensions to anon, authenticated, service_role;

-- Bench only: pgrowlocks shows which transaction holds a row and how, so
-- the bench can check that a queued write waits on the trip row held by
-- the other tab.
create extension pgrowlocks with schema extensions;

-- btree_gist gives the GiST support functions for the stand-in's index.
create extension btree_gist with schema extensions;

-- geography: stored as text. The modifier, (point, 4326), is accepted and
-- ignored.
create type extensions.geography;
create function extensions.geography_in(cstring) returns extensions.geography
  language internal immutable strict as 'textin';
create function extensions.geography_out(extensions.geography) returns cstring
  language internal immutable strict as 'textout';
create function extensions.geography_typmod_in(cstring[]) returns int4
  language sql immutable strict as $$ select 0 $$;
create type extensions.geography (
  input = extensions.geography_in,
  output = extensions.geography_out,
  typmod_in = extensions.geography_typmod_in,
  internallength = variable,
  storage = extended,
  collatable = true
);

-- So `create index ... using gist (coords)` works. No operators: nothing
-- searches it here.
create operator class extensions.geography_gist_ops
  default for type extensions.geography using gist as
  function 1 extensions.gbt_text_consistent (internal, text, int2, oid, internal),
  function 2 extensions.gbt_text_union (internal, internal),
  function 3 extensions.gbt_text_compress (internal),
  function 4 extensions.gbt_var_decompress (internal),
  function 5 extensions.gbt_text_penalty (internal, internal, internal),
  function 6 extensions.gbt_text_picksplit (internal, internal),
  function 7 extensions.gbt_text_same (extensions.gbtreekey_var, extensions.gbtreekey_var, internal),
  storage extensions.gbtreekey_var;

-- geometry, for the point functions; both are text underneath.
create type extensions.geometry;
create function extensions.geometry_in(cstring) returns extensions.geometry
  language internal immutable strict as 'textin';
create function extensions.geometry_out(extensions.geometry) returns cstring
  language internal immutable strict as 'textout';
create type extensions.geometry (
  input = extensions.geometry_in,
  output = extensions.geometry_out,
  internallength = variable,
  storage = extended
);
create cast (text as extensions.geometry) without function;
create cast (extensions.geometry as extensions.geography) without function;

create function extensions.st_makepoint(x double precision, y double precision) returns extensions.geometry
  language sql immutable strict as $$ select ('POINT(' || x || ' ' || y || ')')::text::extensions.geometry $$;
create function extensions.st_setsrid(g extensions.geometry, srid int) returns extensions.geometry
  language sql immutable strict as $$ select ('SRID=' || srid || ';' || g::text)::text::extensions.geometry $$;
create cast (extensions.geometry as text) without function;

-- 0001 says `create extension if not exists postgis`. With no PostGIS to
-- install, record it as present (this database only), so that line is
-- skipped as it is on a project where PostGIS is already on.
insert into pg_extension (oid, extname, extowner, extnamespace, extrelocatable, extversion)
values ((select max(oid)::int + 1 from pg_extension)::oid, 'postgis', 10, 'extensions'::regnamespace, false, 'bench-stand-in');
