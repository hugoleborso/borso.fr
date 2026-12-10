# Invariants of pragma, in `site/src/lib/queries`

The rules the terms of [the vocabulary](../../../../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/pragma/`.

## Query read roots

- When another member writes, every screen that reads what was written
  refreshes.

Held by: `site/src/lib/queries/query-key-roots.test.ts` › lists under each key root every API root its query module reads

- Everything the server can announce as written is read by some screen, or is
  named as read by none.

Held by: `site/src/lib/queries/query-key-roots.test.ts` › reads every root the API can announce from some query, or names it as read by none

## Offline reading

- The session preloaded for offline use is the one Home shows, so a session
  that started earlier today still counts.

Held by: `site/src/lib/queries/offline-reading.queries.test.ts` › preloads a session that started earlier today, as home shows it

- Offline preloading never checks the sign-in itself. Without a cached
  sign-in answer it sends nothing.

Held by: `site/src/lib/queries/offline-reading.queries.test.ts` › never probes the session itself, so a start with no probe answer sends nothing
