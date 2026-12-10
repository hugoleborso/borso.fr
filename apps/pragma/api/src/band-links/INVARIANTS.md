# Invariants of pragma, in `api/src/band-links`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/pragma/`.

## Band link

- The server keeps a link only with an https address, so a link can never run
  a script or load over plain http.
Held by: `band-links.controller.test.ts` › refuses an address that is not https and keeps nothing
- A create sent twice keeps one link.
Held by: `band-links.controller.test.ts` › answers the same link when a create is retried with the same id
