# Invariants of last-loop-lepin, in `api/src/edition`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/last-loop-lepin/`.

## Edition

- An edition starts before it ends.

Held by: `edition.service.test.ts` › rejects startsAt >= endsAt

- An edition's slug is unique, even when two creations arrive at once.

Held by: `edition.service.test.ts` › createEdition answers EditionAlreadyExistsError to the second of two simultaneous creates

- An edition that has started can no longer be deleted.

Held by: `edition.service.test.ts` › removeSetupEdition refuses an edition that has already started

- The current edition is the live one.

Held by: `domain/edition-selection.core.test.ts` › prefers the live edition over anything else

- With no live edition, the current one is the upcoming one starting soonest.

Held by: `domain/edition-selection.core.test.ts` › falls back to the setup edition starting soonest

- With no live or upcoming edition, the current one is the one that ended last.

Held by: `domain/edition-selection.core.test.ts` › falls back to the finished edition that ended last

## Edition status

- An edition is only ever in setup, live or finished.

Held by: `edition.schema.test.ts` › accepts each state and refuses one the race does not have

- Spectators see the announcement while the edition is in setup.

Held by: `site/src/components/organisms/spectator.core.test.ts` › waits while the edition is still in setup

## Hourly top

- Tops are between 1 and 240 minutes apart.

Held by: `edition.schema.test.ts` › refuses an interval outside the range a loop can take

- Before the race, the next top is the start, however early the question is
  asked.

Held by: `edition.core.test.ts` › returns startsAt when now is more than one interval before the race begins

- No top falls exactly at the end.

Held by: `edition.core.test.ts` › returns null when the next boundary lands exactly on endsAt

- No top falls after the end.

Held by: `edition.core.test.ts` › returns null when the next boundary would land after endsAt

## Loop

- A loop starts at its own top, set by its number, whatever punches came
  before.

Held by: `api/src/punch/punch.core.test.ts` › keys the hourly top on the recorded loopIndex, not on how many punches there are

- The per-loop export has one column per scheduled loop.

Held by: `api/src/ranking/laps-csv.core.test.ts` › emits a header row with bib, slug, name and one column per scheduled loop

## Slug

- A slug holds lower-case letters, digits and dashes only.

Held by: `edition.schema.test.ts` › accepts lowercase letters, digits and dashes, and refuses the rest

- An edition's slug never changes once the edition exists.

Held by: `edition.schema.test.ts` › drops the slug, which the path carries, and lets the trace stay as it is
