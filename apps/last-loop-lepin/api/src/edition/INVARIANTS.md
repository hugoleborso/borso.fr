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
- A change writes only the fields it names, so it keeps what another organiser
  saves at the same moment, in either order.
Held by: `edition.service.test.ts` › keeps the track of one organiser and the rename of another when the %s
- A change of the start or the end is judged with the schedule it lands on, not
  the one its author saw.
Held by: `edition.service.test.ts` › refuses the end of one organiser once it falls before the start another moved
- The schedule, the track and the name of an edition can change only while it
  is in setup.
Held by: `edition.service.test.ts` › refuses to replace the schedule, the track or the name once the edition has started

## Seen value

- Of two changes of one field of an edition, the first is kept, and the second is
  refused until its author has seen the first.
Held by: `edition.service.test.ts` › refuses the second of two names sent at once, and keeps the first
- Of two changes of one setting, the first is kept, and the second is refused
  until its author has seen the first.
Held by: `edition-settings.controller.test.ts` › refuses the second of two changes of one %s, and takes it once its author saw the first
- A change that asks for the value already stored is accepted, whatever its author saw.
Held by: `../../packages/shared/persistence/database/seen-change.core.test.ts` › names no field that types the value the row already holds
- The price of a relay team is refused only when it differs from the one its author
  saw and the one asked for, both as it is stored and as a team pays it.
Held by: `edition-settings.core.test.ts` › names no relay price asked for as it is stored or as a team pays it
- The first bib price and the first relay price are both kept, in either order.
Held by: `edition-settings.controller.test.ts` › accepts both changes when %s

## Slug

- An edition's slug never changes once the edition exists, because runners and
  punches point at it.
Held by: `edition.controller.test.ts` › keeps an edition under its slug when an update names another

## Edition settings

- A change of the settings writes only the settings it names. The stations are
  one setting, and so are the organisers.
Held by: `edition-settings.controller.test.ts` › keeps the price of one organiser and the stations of another when the %s

- The public registration settings never carry the IBAN, the Wero number, the group link or the organisers.
Held by: `edition-settings.controller.test.ts` › shows the public the opening, quotas and stations, but not the IBAN, the Wero number or the group link

- An edition holds 30 stations and 30 organisers at most.
Held by: `edition-settings.controller.test.ts` › takes 30 $list and refuses the 31st, keeping the 30

- The settings form says why one station or organiser too many is refused, and keeps what was typed.
Held by: `site/src/components/organisms/field-bounds.test.tsx` › says in $locale why one more is refused among the $list and keeps what was typed, until one is removed

- Two stations of one edition never share an id.
Held by: `edition-settings.schema.test.ts` › refuses two stations with one id, a team of one, a plain-http link and a malformed IBAN

## Relay team price

- A relay team pays the relay team price, and the bib price while the edition has none.
Held by: `edition-settings.core.test.ts` › charges a relay team its own price, and the bib price while none is set

- A change of the bib price alone keeps what a relay team pays, because the form
  shows that price in the relay field.
Held by: `edition-settings.core.test.ts` › keeps what a relay team pays when only the bib price changes
