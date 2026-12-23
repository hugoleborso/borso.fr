# Invariants of mois-des-darons, in `api/src/notifications`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/mois-des-darons/`.

## Admin alert

- An alert goes to every device of every member who is an admin when the task is
  proposed, the first admin included, and to nobody else.
Held by: `notifications.controller.test.ts` › no longer reaches an admin who lost the right, nor a device that was removed
- An alert that cannot be prepared, sent or answered in time never fails the
  proposal.
Held by: `notifications.controller.test.ts` › never fails the proposal, even when no alert can be prepared

## Push subscription

- A device is kept once and belongs to the last admin who turned alerts on
  there.
Held by: `notifications.controller.test.ts` › are kept once each, and belong to the last admin who turned alerts on there
- A device is deleted at the first alert its push service answers expired, and
  kept after any other failure.
Held by: `notifications.controller.test.ts` › forgets a device its push service calls expired, keeps one that failed, and logs no address
- Only its owner removes a device, admin or not, before and after the end.
Held by: `notifications.controller.test.ts` › are removed by their owner alone, a former admin included, even after the end

## VAPID key pair

- A stage has one key pair, made on first use and never changed, because a new
  one would cut off every device.
Held by: `notifications.controller.test.ts` › is made on first use, once, and given unchanged afterwards
