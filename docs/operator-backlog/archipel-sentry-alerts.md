---
status: open
found-in: 'branch claude/festive-knuth-c5cowa, pull request not open yet'
right: 'The Sentry console of the borsofr organisation'
---

# Archipel Sentry alerts

Archipel reports three failures the spec asks to alert on, so a stuck table is
seen before the friends give up on it. Each report carries the tag `app` =
`archipel`, and the game tags `game_code` and `revision`, so the game's log
replays the failure up to that revision
(`apps/archipel/api/src/helpers/observability/error-reporting.adapter.ts`).

- `IllegalStateError`: the rules reached a state they declare impossible. It
  reaches Sentry as an unhandled error of a request that read a game.
- `StalledGameError`: a live game had a connected player and a deadline passed
  for more than 60 s when a request read or woke it
  (`apps/archipel/api/src/play/due-work.core.ts`, `findStall`).
- `ConflictRetriesExhaustedError`: a game write whose commit still conflicted
  after its retry budget. The request answers 500, and its wide event carries
  `conflict_retries_exhausted: true` and the count `conflict_retries`
  (`apps/archipel/api/src/games/games.service.ts`, `retryGameWrite`).

Create these rules in project `borsofr`, environment `prod`, filtered on tag
`app` equal to `archipel`:

1. Any event of type `IllegalStateError`. Alert on the first occurrence and
   email the issue owners.
2. Any event of type `StalledGameError`. Alert on the first occurrence and email
   the issue owners.
3. Any event of type `ConflictRetriesExhaustedError`. Alert on the first
   occurrence. The spec asks to look for the burst that caused it before any
   limit is raised.

## Done when

`borsofr` lists the three rules, each filtered on `app` = `archipel` and
environment `prod`.
