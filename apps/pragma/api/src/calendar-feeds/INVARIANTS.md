# Invariants of pragma, in `api/src/calendar-feeds`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/pragma/`.

## Calendar feed

- A member keeps up to ten calendars, even when two saves arrive at the same
  moment.

Held by: `api/src/free-slots/free-slots.controller.test.ts` › holds the cap when two calendars are added at once to a member one short of it

- A member holds each calendar address once, even when two saves arrive at the
  same moment.

Held by: `api/src/free-slots/free-slots.controller.test.ts` › keeps one copy when the same address is added twice at once

- A calendar carries the name its feed declares.

Held by: `api/src/free-slots/free-slots.controller.test.ts` › saves an address under the name its feed declares, and never sends the address back

- A calendar whose feed cannot be read yet is saved with no name.

Held by: `api/src/free-slots/free-slots.controller.test.ts` › saves a calendar with no name when its feed cannot be read yet

- A calendar address is secret, because it lets anyone read the calendar.
  Saving it or reading the member never sends it back.

Held by: `api/src/free-slots/free-slots.controller.test.ts` › saves an address under the name its feed declares, and never sends the address back

- The free slots answer never carries a calendar address.

Held by: `api/src/free-slots/free-slots.controller.test.ts` › subtracts every calendar of a member, and never puts an address in the slots response

- Calendar addresses stay away from the read-only database user.

Held by: `cdk/test/stack.test.ts` › keeps the reader off every table holding a credential, a key, a secret address, a ballot token or a fan email

- Calendar addresses stay out of preview copies.

Held by: `cdk/test/stack.test.ts` › clones prod into a preview with its passwords and its takes, but no passkey, no avatar key, no concert registration, and no push subscription or key pair

- A webcal address is read as https.

Held by: `feed-address.core.test.ts` › turns a webcal address into https

- Every redirect is checked again, so a feed cannot point the server at its
  own internals.

Held by: `calendar-feed.adapter.test.ts` › refuses a redirect to the Lambda runtime API

- A member removes only their own calendars.

Held by: `api/src/free-slots/free-slots.controller.test.ts` › removes the one calendar named, and never one of another member

- Every calendar of a member goes with the member.

Held by: `api/src/free-slots/free-slots.controller.test.ts` › deletes every address with its member

## Busy interval

- An event marked free, or cancelled, is not busy.

Held by: `ics.core.test.ts` › leaves out an event marked free, and a cancelled one

- An all-day event is busy for the whole Paris day.

Held by: `ics.core.test.ts` › makes an all-day event busy for the whole Paris day

- A time with no zone, or with a zone name that is not a standard one, is read
  as Paris time.

Held by: `ics.core.test.ts` › reads a floating time, or a zone name that is not IANA, as Paris time
