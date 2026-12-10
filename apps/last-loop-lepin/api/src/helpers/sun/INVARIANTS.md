# Invariants of last-loop-lepin, in `api/src/helpers/sun`

The rules the terms of [the vocabulary](../../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/last-loop-lepin/`.

## Sunrise and sunset

- Moving the start of an edition in setup, or replacing its track, recomputes
  its stored sunrise and sunset.
Held by: `api/src/edition/edition.service.test.ts` › recomputes sunrise and sunset when the start moves and again when the track is replaced
