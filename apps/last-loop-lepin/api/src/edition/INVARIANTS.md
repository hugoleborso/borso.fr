# Invariants of last-loop-lepin, in `api/src/edition`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/last-loop-lepin/`.

## Edition

- A new edition starts before it ends.
Held by: `edition.schema.test.ts` › refuses an edition that ends at or before its start, on the end field
- A changed edition still starts before it ends, once merged with the saved one.
Held by: `edition.service.test.ts` › rejects startsAt >= endsAt on replace, and stores nothing
- An edition that would end before it starts is refused as a bad request that
  names the reason, never as a server error.
Held by: `edition.controller.test.ts` › answers 400 ends-before-start, never 500, when an edition would end before it starts
- An edition's slug is unique, even when two creations arrive at once.
Held by: `edition.service.test.ts` › createEdition answers EditionAlreadyExistsError to the second of two simultaneous creates
- An edition that has started can no longer be deleted.
Held by: `edition.service.test.ts` › removeSetupEdition refuses an edition that has already started
- An edition started at the same instant is neither deleted nor rescheduled.
Held by: `edition.service.test.ts` › never lets a write that %s an edition land on one started meanwhile
- An edition being deleted takes neither a start nor a new runner.
Held by: `edition.service.test.ts` › refuses %s that reaches an edition being deleted, and keeps nothing
- A seat marked paid just before its edition is deleted leaves no runner behind.
Held by: `api/src/registration/admin-registration.controller.test.ts` › keeps no runner when an edition is deleted while a seat of it is being marked paid
- The schedule, the track and the name of an edition can change only while it
  is in setup.
Held by: `edition.service.test.ts` › refuses to replace the schedule, the track or the name once the edition has started

- Two organisers who change different parts of one edition at once keep both
  changes. The parts are each field and the track.
Held by: `edition.service.test.ts` › keeps both changes of two organisers who change different parts at once: %s
- When both change the same part, the later one is refused with the name of
  every such part and writes nothing.
Held by: `edition.service.test.ts` › refuses the later of two changes to the %s, writes nothing of it, and takes it once seen
- The order of the schedule is checked on the merged values, never on what one
  organiser sent.
Held by: `edition.service.test.ts` › refuses a merged schedule that would end before it starts, though each change alone is ordered

- The server alone picks the current edition, and every write of an edition
  answers with it.
Held by: `edition.controller.test.ts` › names the current edition in the answer to every write of an edition
- An edition that is deleted takes its runners, bibs, punches and passages with
  it.
Held by: `edition.service.test.ts` › removeSetupEdition takes the runners, bibs, punches and passages with it

- An edition goes from setup to live to finished, and back to setup. A press on
  an old page that asks for any other move is refused with the saved edition.
Held by: `edition.service.test.ts` › refuses a start pressed on an old page once the race is finished, and leaves it finished

## Slug

- An edition's slug never changes once the edition exists, because runners and
  punches point at it.
Held by: `edition.controller.test.ts` › keeps an edition under its slug when an update names another

## Edition settings

- The public registration settings never carry the IBAN, the Wero number, the group link or the organisers.
Held by: `edition-settings.controller.test.ts` › shows the public the opening, quotas and stations, but not the IBAN, the Wero number or the group link

- Two stations of one edition never share an id.
Held by: `edition-settings.schema.test.ts` › refuses two stations with one id, a team of one, a plain-http link and a malformed IBAN

- Two organisers who change different settings of one edition at once keep both
  changes, the first save included. Each station and each organiser is a part of
  its own.
Held by: `edition-settings.controller.test.ts` › keeps both first saves of two organisers who set different parts at once: %s
- When both change the same setting or the same station, the later one is refused
  with the name of each and writes nothing.
Held by: `edition-settings.controller.test.ts` › refuses the later of two changes to one %s with each name and the saved settings, and takes it once seen

## Relay team price

- A relay team pays the relay team price, and the bib price while the edition has none.
Held by: `edition-settings.core.test.ts` › charges a relay team its own price, and the bib price while none is set

- Two organisers who both empty the relay team price agree, so neither is refused.
Held by: `edition-settings.core.test.ts` › takes a relay team price two organisers both emptied
