# Invariants of pragma, in `domain`

The rules the terms of [the vocabulary](../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/pragma/`.

## Lineup

- Deleting a member removes them from every song's usual lineup and from every
  setlist entry's lineup.
Held by: `api/src/members/members.controller.test.ts` › scrubs the member from every song default lineup and setlist entry override on delete

## Derived read root

- A screen that reads data drawn from another part of the app refreshes when
  that other part is written.
Held by: `api/src/realtime/derived-read-roots.test.ts` › lists in a slice’s row every slice its services and repositories read
- A write that cascades into another part, such as deleting a song, also
  refreshes the screens that read that part.
Held by: `api/src/realtime/derived-read-roots.test.ts` › lists the writer in the row of every slice a write cascades into

## Read group

- Every read route is kept on the phone or is an exception with its reason, so
  a new feature cannot ship data that goes missing without network.
Held by: `api/src/read-batch/read-group-coverage.test.ts` › puts every read route in one group, so a new slice cannot ship without choosing
- Every collection of the band is read whole in one request, except the
  registrations, which hold addresses and are read for one concert.
Held by: `api/src/read-batch/read-group-coverage.test.ts` › reads every collection whole in one request, except the registrations of one concert

## Written root

- Every write route says what it writes, so a new feature cannot ship writes
  that leave other members' screens stale.
Held by: `api/src/realtime/stale-scope-coverage.test.ts` › decides every write route, so a new slice cannot ship without saying what it writes
- A write through the assistant announces only what that tool's routes touch,
  not everything.
Held by: `api/src/mcp/mcp-stale-scope.test.ts` › sends the roots a writing tool’s routes touch, not everything
