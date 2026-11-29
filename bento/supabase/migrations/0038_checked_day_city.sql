-- A checked hand edit (a stop edit in the day box, "Add a place") also
-- checks the day's saved city, not only its stops (Codex review of the
-- checked stop edits, P2). Before this, a day whose city changed under the
-- edit but kept the same stops passed 0036's day_base check, and the edit
-- wrote its old city back over the new one.
--
-- What this changes:
--   1. replace_day_items_checked(p_trip, p_date, p_city, p_items, p_base,
--      p_was_city): a NEW six-argument function. Under the trip lock (FOR
--      UPDATE on the trip row, as replace_day_items, apply_proposal and
--      swap_day_plans take it) the day must still be p_base as day_base
--      (0036) reads it AND still saved in p_was_city ('' for a day with no
--      saved row or no city, as swap_day_plans (0037) takes was_city).
--      Otherwise 'stale_day' and nothing written.
--
-- Nothing else: no table, column or policy. 0036's five-argument
-- replace_day_items_checked stays exactly as it is. p_was_city has no
-- default on purpose: with one, a call naming only the five old arguments
-- would match both functions, and PostgREST would refuse it as ambiguous.
--
-- RLS: security invoker, so the trip lock, day_base and replace_day_items
-- run as the traveller, and RLS on trips, itinerary_days and
-- itinerary_items applies (another traveller's trip is "not found"). The
-- row cap and the write allowance triggers (0029) apply to the rows written.
--
-- Two connections at once are not exercised by any test here.
--
-- Release order: this migration BEFORE the code that sends p_was_city.
-- Old code keeps calling the five-argument function, which is unchanged,
-- so it keeps working after this migration. New code without this
-- migration fails every checked write (function not found): "Add a place"
-- says it couldn't add, and a stop edit fails, writing nothing. A later
-- migration may drop the five-argument function once no deployed code
-- calls it.

create or replace function replace_day_items_checked(p_trip uuid, p_date date, p_city text, p_items jsonb, p_base jsonb, p_was_city text)
returns text
language plpgsql
security invoker
set search_path = public
as $$
begin
  perform 1 from trips where id = p_trip for update;
  if not found then
    raise exception 'trip not found';
  end if;
  if day_base(p_trip, p_date) is distinct from coalesce(p_base, '[]'::jsonb)
     or (select d.city_id from itinerary_days d where d.trip_id = p_trip and d.date = p_date)
        is distinct from nullif(p_was_city, '') then
    return 'stale_day';
  end if;
  perform replace_day_items(p_trip, p_date, p_city, p_items);
  return 'applied';
end;
$$;

revoke all on function replace_day_items_checked(uuid, date, text, jsonb, jsonb, text) from public, anon;
grant execute on function replace_day_items_checked(uuid, date, text, jsonb, jsonb, text) to authenticated, service_role;
