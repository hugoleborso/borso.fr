# Invariants of last-loop-lepin, in `api/src/edition`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/last-loop-lepin/`.

## Edition

- An edition starts before it ends.
Held by: `edition.service.test.ts` › rejects startsAt >= endsAt on create and on replace, and stores neither
- An edition that would end before it starts is refused as a bad request that
  names the reason, never as a server error.
Held by: `edition.controller.test.ts` › answers 400 ends-before-start, never 500, when an edition would end before it starts
- An edition's slug is unique, even when two creations arrive at once.
Held by: `edition.service.test.ts` › createEdition answers EditionAlreadyExistsError to the second of two simultaneous creates
- An edition that has started can no longer be deleted.
Held by: `edition.service.test.ts` › removeSetupEdition refuses an edition that has already started
- An edition being deleted can no longer be started.
Held by: `edition.service.test.ts` › refuses to start an edition while it is being deleted
- A runner added to an edition being deleted is refused, and none is kept.
Held by: `edition.service.test.ts` › refuses a runner added to an edition being deleted, and keeps no runner
- A seat marked paid while or after its edition is deleted leaves no runner, and
  is refused once the edition is gone.
Held by: `api/src/registration/admin-registration.controller.test.ts` › refuses to mark a seat paid while its edition is being deleted, and keeps no runner
- An edition being started can no longer be deleted or changed.
Held by: `edition.service.test.ts` › refuses to %s an edition while it is being started
- A change that names no track keeps the track another organiser uploads at the
  same moment.
Held by: `edition.service.test.ts` › keeps the track one organiser uploads while another renames the edition
- The schedule, the track and the name of an edition can change only while it
  is in setup.
Held by: `edition.service.test.ts` › refuses to replace the schedule, the track or the name once the edition has started

## Slug

- An edition's slug never changes once the edition exists, because runners and
  punches point at it.
Held by: `edition.controller.test.ts` › keeps an edition under its slug when an update names another

## Edition settings

- The public registration settings never carry the IBAN, the Wero number, the group link or the organisers.
Held by: `edition-settings.controller.test.ts` › shows the public the opening, quotas and stations, but not the IBAN, the Wero number or the group link

- Two stations of one edition never share an id.
Held by: `edition-settings.schema.test.ts` › refuses two stations with one id, a team of one, a plain-http link and a malformed IBAN

## Relay team price

- A relay team pays the relay team price, and the bib price while the edition has none.
Held by: `edition-settings.core.test.ts` › charges a relay team its own price, and the bib price while none is set
