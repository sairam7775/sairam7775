# Migration undo scripts

One file per migration made since 2 January 2027, named exactly as the
migration it undoes: `../migrations/0063_example.sql` → `0063_example.sql`
here. It puts the schema back as it was before the migration, in an order
that never leaves something naming what it drops.

`../race-tests/undo.test.ts` (`npm run test:races`) runs each one on the
bench (migration, undo, a schema comparison, the migration again) and
fails on a migration without one. How and when to run one on live:
`docs/bento/50-operations/deploying.md`, "Undoing a migration", and
`docs/bento/50-operations/emergencies.md`, "A bad migration".
