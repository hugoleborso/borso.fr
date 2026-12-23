# Invariants of mois-des-darons, in `api/src/members`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/mois-des-darons/`.

## Admin

- The admin right is read from the database at each request, so it ends at the
  first request after it is taken away.
Held by: `admin.middleware.test.ts` › reads the right again at each request, so it holds and ends at once
- An admin can remove another one, never themselves.
Held by: `members.controller.test.ts` › lets no admin remove themselves or the first admin
- Each route of the application names who may call it, and an admin route
  refuses a member.
Held by: `test/route-gates.test.ts` › answers 403 to a member on each admin route

## New password

- A new password ends every session of its member in the same transaction, and no
  log line holds it.
Held by: `members.controller.test.ts` › replaces the old password and ends every session of the member, and no other
- No admin replaces the password of the first admin, nor any password while
  nobody can tell who the first admin is.
Held by: `admin-change.core.test.ts` › keeps every password while nobody can tell who the first admin is

## First admin

- Without a readable first-admin parameter the application runs with no first
  admin, and it asks again at the next request.
Held by: `first-admin.service.test.ts` › runs without a first admin when the parameter cannot be read, and tries again next time
