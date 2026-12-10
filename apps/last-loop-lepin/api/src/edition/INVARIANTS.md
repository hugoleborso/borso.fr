# Invariants of last-loop-lepin, in `api/src/edition`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/last-loop-lepin/`.

## Edition

- An edition starts before it ends.
Held by: `edition.service.test.ts` › rejects startsAt >= endsAt on create and on replace, and stores neither
- An edition's slug is unique, even when two creations arrive at once.
Held by: `edition.service.test.ts` › createEdition answers EditionAlreadyExistsError to the second of two simultaneous creates
- An edition that has started can no longer be deleted.
Held by: `edition.service.test.ts` › removeSetupEdition refuses an edition that has already started
- The schedule, the track and the name of an edition can change only while it
  is in setup.
Held by: `edition.service.test.ts` › refuses to replace the schedule, the track or the name once the edition has started

## Slug

- An edition's slug never changes once the edition exists, because runners and
  punches point at it.
Held by: `edition.controller.test.ts` › keeps an edition under its slug when an update names another
