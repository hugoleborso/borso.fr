# Invariants of last-loop-lepin, in `api/src/notifications`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/last-loop-lepin/`.

## Push subscription

- A device is subscribed once, and a save that leaves out the opening choice keeps it.
Held by: `notifications.controller.test.ts` › is kept per device without an account, and keeps the opening choice a later save leaves out

- A device keeps the account it was linked to when it saves again signed out.
Held by: `notifications.controller.test.ts` › keeps the account it was linked to when it saves again signed out

- A subscription is deleted at the first send its push service answers expired, and kept after any other failure.
Held by: `notifications.controller.test.ts` › deletes a subscription whose push service answers that it expired

- A preview never pushes to the devices of production, because its copy of the production data holds no subscription.
Held by: `cdk/test/stack.test.ts` › keeps accounts, sessions, registrations, push devices, the key pair and the payee details out of a preview clone

- A push goes out once per kind and subject, even when two senders ask at the same moment, because a delivery row is inserted before the send.
Held by: `notifications.controller.test.ts` › goes out once, however many times it is asked for

- Each push is written in the language the device subscribed with.
Held by: `notifications.controller.test.ts` › carries the pushes of the account signed in when it subscribed, in the device language

- The shotgun opening push reaches only the devices that asked for it, and only during the hour after the opening.
Held by: `notifications.controller.test.ts` › reaches only the devices that asked for it, during the hour after the opening

## Follow

- A passage push reaches only the subscribed devices that follow that runner.
Held by: `notifications.controller.test.ts` › send each passage to the subscribed devices following that runner

## VAPID key pair

- The app has one key pair, made on first use and never changed, because a new pair would cut off every subscribed device.
Held by: `notifications.controller.test.ts` › is generated on first use, stored, and given unchanged afterwards

- A preview never signs as production, because its copy of the production data holds no key pair.
Held by: `cdk/test/stack.test.ts` › keeps accounts, sessions, registrations, push devices, the key pair and the payee details out of a preview clone
