---
type: decision
status: accepted
date: 2026-12
---

# One travel profile per account

## Context

The original spec (D9) gave each trip its own shared preference profile. The code was built differently: `user_preferences` has one row per account (`user_id` is its key), and `trips` holds only the party size. Open question Q1 asked which of the two should win.

## Decision

The owner decided on 6 December 2026 that **the travel profile belongs to the account**: one profile per traveller, shared by all their trips. Pace, interests, style, excludes, mobility, dietary needs and display currency are the same on every trip.

## What the code does

It already works this way, so this decision needed no code change:
- `user_preferences` has `user_id` as its primary key, and nothing about the profile is stored on a trip.
- Every reader and writer uses that one row: the trip state Bento Man reads (`SupabaseStore`), his `set_preferences` tool, and the "Plan a Japan trip" form (`trips/actions.ts`).

## Consequences

- Answering the form for a new trip, or telling Bento Man a preference, changes the profile for every trip, including earlier ones.
- A per-trip override (for example a slower pace on one trip with family) would need a new decision. It isn't built.
- `trips.party_size` stays on the trip.

Supersedes [D9](d09-party-model.md). Was [open question Q1](../00-start/open-questions.md). All decisions: [70-decisions](README.md).
