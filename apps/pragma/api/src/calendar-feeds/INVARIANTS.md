# Invariants of pragma, in `api/src/calendar-feeds`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/pragma/`.

## Calendar feed

- A member keeps up to ten calendars and holds each address once, even when
  two saves arrive at the same moment.

Held by: `api/src/free-slots/free-slots.controller.test.ts` › holds the cap when two calendars are added at once to a member one short of it

- A calendar carries the name its feed declares. One that cannot be read yet
  is saved with no name.

Held by: `api/src/free-slots/free-slots.controller.test.ts` › saves a calendar with no name when its feed cannot be read yet

- A calendar address is secret, because it lets anyone read the calendar. No
  answer ever sends it back.

Held by: `api/src/free-slots/free-slots.controller.test.ts` › saves an address under the name its feed declares, and never sends the address back

- Calendar addresses stay out of preview copies and away from the read-only
  database user.

Held by: `cdk/test/stack.test.ts` › clones prod into a preview with its passwords and its takes, but no passkey, no avatar key, no concert registration, and no push subscription or key pair

- Only https addresses are read, webcal turned into https. Every redirect is
  checked again, so a feed cannot point the server at its own internals.

Held by: `feed-address.core.test.ts` › turns a webcal address into https

- A member removes only their own calendars, and every one goes with the
  member.

Held by: `api/src/free-slots/free-slots.controller.test.ts` › removes the one calendar named, and never one of another member

## Busy interval

- An event marked free, or cancelled, is not busy.

Held by: `ics.core.test.ts` › leaves out an event marked free, and a cancelled one

- An all-day event is busy for the whole Paris day.

Held by: `ics.core.test.ts` › makes an all-day event busy for the whole Paris day

- A time with no zone, or with a zone name that is not a standard one, is read
  as Paris time.

Held by: `ics.core.test.ts` › reads a floating time, or a zone name that is not IANA, as Paris time
