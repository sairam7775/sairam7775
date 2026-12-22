-- Time or money: on a travel day with a much cheaper way there, the
-- traveller picks between it and the fastest (engine/cheaper.ts).
--
-- What this changes: trips.ride_picks, the traveller's picks, each
-- "from-city>to-city=cheaper" or "...=fastest", one way only. "ground" and
-- "flight" are allowed too, for the flight-or-ground choice to come: one
-- pick per journey, so it needs no second migration. Code that knows only
-- the first two treats either as no pick. Both are
-- kept, because Bento itself goes the cheaper way where it is nearly as
-- fast. A journey with no pick (every trip already saved) goes Bento's own
-- way. A pick for a journey the route no longer has does nothing.
--
-- One column and its check, nothing else. A pick moves no saved time: the
-- app updates this column alone, only where it still holds the picks it
-- read. The day is re-timed separately, when the traveller asks, through
-- replace_day_items_checked (0038).
--
-- The check: at most sixty, none null, each one pick. A check can't look at
-- an array's elements one by one, so they are joined with commas and
-- matched together, and splitting the text again must give the same array:
-- an element with a comma inside would come back as two.
--
-- RLS: the "own trips" policy covers the new column.
--
-- Not shared: shared_trip() (0040) lists what it sends, and doesn't send
-- this.
--
-- Release order: this migration BEFORE the code. The code reads
-- ride_picks with the trip, and a named column the database doesn't
-- have fails the whole read: no trip page would open. Code from before
-- ignores the column.

alter table trips
  add column ride_picks text[] not null default '{}';

alter table trips
  add constraint trips_ride_picks_shape check (
    cardinality(ride_picks) <= 60
    and array_position(ride_picks, null) is null
    and (cardinality(ride_picks) = 0
         or (string_to_array(array_to_string(ride_picks, ','), ',') = ride_picks
             and array_to_string(ride_picks, ',') ~ '^[a-z0-9-]{1,60}>[a-z0-9-]{1,60}=(cheaper|fastest|ground|flight)(,[a-z0-9-]{1,60}>[a-z0-9-]{1,60}=(cheaper|fastest|ground|flight))*$'))
  );
