-- Bento · 0061 · a day planned before the trip's dates moved is never
-- accepted onto the moved calendar
--
-- A day is planned on dates: 23 Nov in Kyoto is a Kyoto night only while
-- the trip keeps its dates. When the dates move after the chat turn that
-- planned it read the trip (the Edit trip form in another tab, while the
-- turn runs), 0054's accept_proposal could still apply it:
--   - the route is unchanged, so proposal_seen differs from the trip now
--     only in its dates;
--   - every day carries a base, and the planned days move with the start,
--     so a date that was empty is still empty and its base still matches;
-- so the Kyoto day was saved on what is now an Osaka night. The app closes
-- open day proposals when the dates change (prepareDates in
-- store.supabase.ts), but only the ones already stored when it reads
-- them: a proposal stored after that read (while the turn was still
-- running, or between that read and the date change committing) stays
-- open. The race bench (supabase/race-tests/checked-writes.test.ts) shows
-- both.
--
-- What this changes: accept_proposal, the same arguments, the same
-- result, one more refusal. A proposal that carries days (p_days not
-- empty) is refused when the dates its turn read (proposal_seen's start
-- and end) are not the trip's dates now. That is the rule prepareDates
-- follows when it closes day proposals on a date change, judged by what
-- the turn read rather than by when the proposal was stored, so it covers
-- every moment a date change can land in.
--
-- What it doesn't change:
--   - a proposal with no days (a route alone) still survives a date
--     change, as before: it is laid on the dates there are now;
--   - accept_proposal_with_dates (a proposal that moves the dates itself)
--     already refuses any change since its turn read the trip, dates
--     included, and compares each day's base before the shift (0041);
--     unchanged;
--   - a proposal stored without proposal_seen (before 0054) keeps 0054's
--     checks: there is no record of the dates its turn read;
--   - apply_proposal, which code from before 0054 still calls: unchanged.
--
-- Refused means what it meant in 0054: only that proposal is closed as
-- rejected, nothing else changes, and the function returns 'stale_day' (a
-- normal return, so the close commits). The app shows the words it shows
-- for a changed day ("The plan has changed since I suggested this ...").
--
-- Locks and RLS as in 0054: the trip row FOR UPDATE first, then the
-- message row; security invoker, so it runs as the traveller.
--
-- Release order: the app first (the same pull request), then this.
-- The app calls accept_proposal the same way before and after, but only
-- the app from this change stamps the dates of its own date move into a
-- proposal it began with a route (restampDates): a turn that proposes a
-- route, saves its own date move without asking, then plans days. With
-- this applied under the app from before, that proposal's stamp keeps the
-- old dates and Accept refuses it. Cards stored that way by the app from
-- before and still open when this lands are refused too (the traveller
-- asks again); the pull request has a read-only count to run just before
-- applying.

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
  -- 0061: its days were planned on the dates its turn read. As text, so a
  -- missing date and a JSON null are the same (no date).
  elsif jsonb_array_length(coalesce(p_days, '[]'::jsonb)) > 0
        and (v_seen->>'start' is distinct from v_now->>'start' or v_seen->>'end' is distinct from v_now->>'end') then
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
