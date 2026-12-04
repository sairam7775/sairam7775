-- Bento · 0041 · a date proposal never overwrites a day changed since
--
-- The rest of open question Q13. Since 0031, accepting an old day proposal
-- is refused when that day was edited by hand after it was made. A
-- proposal that ALSO moves the trip's dates was left unchecked:
-- apply_proposal_with_dates stripped each day's `base`, because nothing
-- said which calendar the base was read on.
--
-- It is always the old one. set_trip_dates refuses to come after plan_days
-- or replan_day in a turn, so a date proposal's days are planned on its NEW
-- dates, and each base is the day saved on that date minus the shift
-- (withProposedDates in tools.ts shifts the saved days the same way). The
-- shift at accept is the shift the days were planned with: the trip's
-- dates are checked against the ones the proposal was measured from
-- first, under the trip lock.
--
-- So, under the trip lock and before the dates move, every day with a base
-- is compared with day_base (0036) on its date minus p_shift. If one
-- differs, only this proposal is closed as rejected and the function
-- returns 'stale_day': nothing else changes, the dates included. Otherwise
-- it carries on as 0031's did and returns 'applied'. Every other failure
-- still raises and rolls everything back.
--
-- The return type changes from void to text, which needs a drop. A drop
-- also drops the grants, so 0016's are restated: authenticated may
-- execute it, anon and public may not.
--
-- Release order: the code first, then this. The code reads no value (null,
-- or "" as Postgres prints void) as applied, which is what the old void
-- function means, since it raises or applies. Code from before this
-- ignores the value, so with this first it would report a refused stale
-- proposal as accepted, though nothing changed.

drop function if exists apply_proposal_with_dates(uuid, uuid, date, date, jsonb, int, jsonb, uuid[], jsonb, jsonb);

create function apply_proposal_with_dates(
  p_trip         uuid,
  p_message      uuid,
  p_expect_start date,
  p_expect_end   date,
  p_patch        jsonb,
  p_shift        int,
  p_cities       jsonb,
  p_reject       uuid[],
  p_route        jsonb,
  p_days         jsonb
)
returns text
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_trip    trips%rowtype;
  v_day     jsonb;
  v_days    jsonb;
  v_outcome text;
begin
  select * into v_trip from trips where id = p_trip for update;
  if not found then
    raise exception 'trip not found';
  end if;
  if v_trip.start_date is distinct from p_expect_start or v_trip.end_date is distinct from p_expect_end then
    raise exception 'the trip dates changed while this was open - ask again';
  end if;

  -- Lock the message too, so a concurrent Reject queues behind this.
  perform 1 from chat_messages
   where id = p_message and trip_id = p_trip and diff_status = 'proposed'
   for update;
  if not found then
    raise exception 'proposal already answered';
  end if;

  -- Each day was planned on the new dates; its base is the day saved now
  -- on its date before the shift. Checked before anything moves.
  for v_day in select * from jsonb_array_elements(coalesce(p_days, '[]'::jsonb)) loop
    if v_day ? 'base' then
      if day_base(p_trip, (v_day->>'date')::date - coalesce(p_shift, 0)) is distinct from v_day->'base' then
        update chat_messages
           set diff_status = 'rejected', resolved_at = now()
         where id = p_message and trip_id = p_trip and diff_status = 'proposed';
        -- A normal return commits the close. An exception would undo it.
        return 'stale_day';
      end if;
    end if;
  end loop;

  perform update_trip_dates(p_trip, coalesce(p_patch, '{}'::jsonb), coalesce(p_shift, 0), p_cities, array_remove(p_reject, p_message));

  select * into v_trip from trips where id = p_trip;
  -- Checked above on the old calendar; the days now sit on the new one.
  select coalesce(jsonb_agg(d - 'base'), '[]'::jsonb) into v_days
    from jsonb_array_elements(coalesce(p_days, '[]'::jsonb)) d;
  v_outcome := apply_proposal(p_trip, p_message, p_route, v_days, v_trip.start_date, v_trip.end_date);
  if v_outcome is distinct from 'applied' then
    raise exception 'proposal not applied: %', coalesce(v_outcome, 'no outcome');
  end if;
  return 'applied';
end;
$$;

revoke all on function apply_proposal_with_dates(uuid, uuid, date, date, jsonb, int, jsonb, uuid[], jsonb, jsonb) from public, anon;
grant execute on function apply_proposal_with_dates(uuid, uuid, date, date, jsonb, int, jsonb, uuid[], jsonb, jsonb) to authenticated;
