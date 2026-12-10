# Invariants of borsouvertures, in `api/src/auth`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/borsouvertures/`.

## Account

- Nobody can create an account through the app. Only a script writes the
  operator's password.
Held by: `auth.controller.test.ts` › has no enrolment route, so a password sent to one is never stored
- The sixth failed sign-in from one address is refused, even when the attempts
  arrive at once, so the password cannot be guessed by brute force.
Held by: `auth.controller.test.ts` › counts every one of seven wrong passwords sent at once from one address, and refuses the two above the limit
