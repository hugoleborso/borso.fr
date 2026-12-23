# Invariants of mois-du-daron, in `api/src/members`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/mois-du-daron/`.

## Admin

- The admin right is read from the database at each request, so it ends at the
  first request after it is taken away.
Held by: `admin.middleware.test.ts` › reads the right again at each request, so it holds and ends at once

## First admin

- Without a readable first-admin parameter the application runs with no first
  admin, and it asks again at the next request.
Held by: `first-admin.service.test.ts` › runs without a first admin when the parameter cannot be read, and tries again next time
