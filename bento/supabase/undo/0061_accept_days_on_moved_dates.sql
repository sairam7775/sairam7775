-- Bento · undo 0061 · accept_proposal as 0054 made it
--
-- Puts back 0054's accept_proposal, copied from
-- ../migrations/0054_trip_fingerprint.sql byte for byte: the same
-- arguments, search_path and grants, without 0061's refusal of a proposal
-- with days whose turn read other trip dates. 0061 made nothing else, so
-- nothing else is dropped. After this, a day planned before another tab
-- moved the dates can be accepted onto the moved calendar again (the gap
-- 0061 closed); the app keeps working, since it calls accept_proposal the
-- same way with or without 0061.

create or replace function accept_proposal(
  p_trip         uuid,
  p_message      uuid,
  p_route        jsonb,
  p_days         jsonb,
  p_expect_start date,
  p_expect_end   date
)
returns text
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_trip    trips%rowtype;
  v_seen    jsonb;
  v_diff    jsonb;
  v_now     jsonb;
  v_no_base boolean;
  v_stale   boolean := false;
begin
  select * into v_trip from trips where id = p_trip for update;
  if not found then
    raise exception 'trip not found';
  end if;
  -- A route proposal survives a date change: refuse it as apply_proposal
  -- does, without closing it.
  if p_route is not null and (v_trip.start_date is distinct from p_expect_start or v_trip.end_date is distinct from p_expect_end) then
    raise exception 'the trip dates changed while this was open - ask again';
  end if;

  select m.proposal_seen, m.proposed_diff into v_seen, v_diff
    from chat_messages m
   where m.id = p_message and m.trip_id = p_trip and m.diff_status = 'proposed'
   for update;
  if not found then
    raise exception 'proposal already answered';
  end if;

  v_now := itinerary_seen(p_trip);
  v_no_base := exists (select 1 from jsonb_array_elements(coalesce(p_days, '[]'::jsonb)) d where not (d ? 'base'));

  if v_seen is null then
    v_stale := v_no_base
      or (p_route is not null and not proposal_route_current(p_trip, v_diff))
      or (p_route is not null and exists (select 1 from route_orphans(p_trip, p_route, 0)));
  elsif v_seen->'route' is distinct from v_now->'route' then
    v_stale := true;
  elsif v_seen is distinct from v_now then
    v_stale := v_no_base
      or (p_route is not null and exists (select 1 from route_orphans(p_trip, p_route, 0)));
  end if;

  if v_stale then
    update chat_messages
       set diff_status = 'rejected', resolved_at = now()
     where id = p_message and trip_id = p_trip;
    -- A normal return commits the close. An exception would undo it.
    return 'stale_day';
  end if;

  -- 0036's: each day's base, the claim, the route, the days, the close of
  -- older proposals.
  return apply_proposal(p_trip, p_message, p_route, p_days, p_expect_start, p_expect_end);
end;
$$;

revoke all on function accept_proposal(uuid, uuid, jsonb, jsonb, date, date) from public, anon;
grant execute on function accept_proposal(uuid, uuid, jsonb, jsonb, date, date) to authenticated, service_role;
