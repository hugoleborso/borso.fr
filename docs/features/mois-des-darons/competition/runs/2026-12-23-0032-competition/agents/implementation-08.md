---
status: done
summary: An admin names or removes admins and gives a member a new password that ends their sessions, and every admin with alerts on gets a push at each proposal.
artifacts:
  - apps/mois-des-darons/api/src/members/
  - apps/mois-des-darons/api/src/notifications/
  - apps/mois-des-darons/api/src/accounts/accounts.repository.ts
  - apps/mois-des-darons/api/src/tasks/tasks.service.ts
  - apps/mois-des-darons/api/src/database/migrations/0003_notifications.sql
  - apps/mois-des-darons/test/push-utils.ts
  - apps/mois-des-darons/test/route-gates.test.ts
  - apps/mois-des-darons/VOCABULARY.md
---

## For the next slices

- `didReplacePassword` in `api/src/accounts/accounts.repository.ts` writes the hash and deletes the sessions in one transaction. Slice 9 adds the deletion of the member's assistant tokens inside it.
- `test/route-gates.test.ts` names the audience of every route the application serves, and fails when a route is missing. Slices 9, 10 and 16 add their routes there. A write that freezes after the end also gives a valid body.
- `GET /api/members` answers `{ members }` to admins only. Each one is a `MemberView` plus `isFirstAdmin`, which tells Équipe where to hide the removal and the new password. `PUT /api/members/:id/admin` answers `{ member }` in the same shape.
- `POST /api/members/:id/password` answers `{ password }` once, with `no-store`.
- `GET /api/notifications/public-key` answers `{ publicKey }`. `PUT /api/notifications/subscription` takes the browser's subscription as `toJSON()` writes it, and `DELETE` needs its `endpoint` alone. Both answer 204.
- The push holds `{ title, body, url, tag }`, and `sw.js` of slice 15 reads those names.
- `test/push-utils.ts` gives `stubPushService`, `subscribeDevice` and `readSentNotifications`. A proposal calls a real push service only when an admin has a device and no stub is set.

## Choices, for the pull request

- After the end, nobody gives a password, names an admin or turns alerts on, since the spec refuses every change of a setting. A member who forgets their password in February cannot read the honours board any more.
- A device can still be removed after the end, so signing out keeps working.
- An admin who proposes a task gets the alert too, because the spec says every admin.
- An admin can replace their own password. It signs them out everywhere.
- No password is replaced while the first-admin parameter cannot be read, so nobody takes over the first admin's account during an outage. The answer is the one given for the first admin.
- The proposal waits for the push services, five seconds at most.

## Checks

The 124 back-end tests pass on Postgres and the 352 core tests pass at 100% coverage. No mutant survives in the five pure or adapter files changed. Lint, format, types, knip and the vocabulary check pass. No push was sent to a real push service or phone, and DSQL was not called.
