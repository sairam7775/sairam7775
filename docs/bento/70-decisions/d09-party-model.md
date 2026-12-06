---
type: decision
status: superseded
date: 2026-09
---

# D9: Party model: one profile per trip

## Context
Groups travel together, and modelling each traveller separately is expensive to build.

## Decision
One shared preference profile per trip, plus the party size. Trips own the profile, so per-traveller profiles can be added later.

## Consequences
Simple to build; per-person profiles stay possible.

## Today
**Superseded on 6 December 2026:** the owner decided the profile belongs to the account, as the code already had it (`user_preferences` is keyed by `user_id`). See [one travel profile per account](2026-12-profile-per-account.md). `trips.party_size` stays on the trip.

Source: the original spec, §02 (decision D9). All decisions: [70-decisions](README.md).
