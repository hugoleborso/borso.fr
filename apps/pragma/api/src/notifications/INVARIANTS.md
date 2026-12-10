# Invariants of pragma, in `api/src/notifications`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/pragma/`.

## Notification preference

- A member who turns push on gets every kind of notification until they turn
  one off.

Held by: `api/src/notifications/notifications.controller.test.ts` › reads every category as on before the member touches one

- A member's choices are deleted with the member.

Held by: `api/src/notifications/notifications.controller.test.ts` › takes their devices and toggles with them

## Push subscription

- A device is subscribed once, to the member who last subscribed it, even
  when it subscribes twice at the same moment.

Held by: `api/src/notifications/notifications.controller.test.ts` › keeps one subscription per device, owned by the member who last subscribed it
Held by: `api/src/notifications/notifications.controller.test.ts` › keeps one subscription when a device subscribes twice at the same moment

- A preview never pushes to the band's phones, because its copy of the
  production data holds no subscription.

Held by: `cdk/test/stack.test.ts` › clones prod into a preview with its passwords and its takes, but no passkey, no avatar key, no concert registration, and no push subscription or key pair

- A subscription is deleted when its push service says it is gone, and the
  write that sent the push still succeeds.

Held by: `api/src/notifications/notifications.controller.test.ts` › deletes a subscription its push service says is gone, and the write still succeeds

- A member's devices are deleted with the member.

Held by: `api/src/notifications/notifications.controller.test.ts` › takes their devices and toggles with them

## VAPID key pair

- The app has one key pair, made on first use and never changed, because a
  new pair would cut off every subscribed device.

Held by: `api/src/notifications/notifications.controller.test.ts` › is generated on first use, stored, and given unchanged afterwards

- Two first uses at the same moment keep one pair.

Held by: `api/src/notifications/notifications.controller.test.ts` › keeps one pair when two members ask for the first key at the same moment
Held by: `api/src/notifications/notifications.controller.test.ts` › stores the pair once when its first insert loses a conflict

- A preview never signs as production, because its copy of the production data
  holds no key pair.

Held by: `cdk/test/stack.test.ts` › clones prod into a preview with its passwords and its takes, but no passkey, no avatar key, no concert registration, and no push subscription or key pair
