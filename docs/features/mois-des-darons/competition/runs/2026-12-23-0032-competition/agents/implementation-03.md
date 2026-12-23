---
status: done
summary: A member can sign up, sign in, sign out, read their page and change their goal until 1 January, the first admin comes from the deployment, and a test route moves the clock of one browser outside production.
artifacts:
  - apps/mois-des-darons/api/src/accounts/
  - apps/mois-des-darons/api/src/members/
  - apps/mois-des-darons/api/src/me/
  - apps/mois-des-darons/api/src/helpers/clock/
  - apps/mois-des-darons/api/src/helpers/competition/
  - apps/mois-des-darons/api/src/__test/
  - apps/mois-des-darons/api/src/database/migrations/0000_initial.sql
  - apps/mois-des-darons/test/account-utils.ts
---

## For the next slices

- Every write service calls `assertCompetitionIsOpen(now)` from `api/src/helpers/competition/competition-gate.core.ts` first. It refuses only after the end. Declaring before the start needs its own `competition-not-started` check in slice 6.
- A controller takes `now` from `readRequestNow(context)`, re-exported by its own service. The lint refuses a controller that imports a helper.
- `requireMember` and `getMemberId` are in `accounts/member-session.middleware.ts`, `requireAdmin` is in `members/admin.middleware.ts`. A tool calls `assertIsAdmin(memberId)` from `members.service.ts`.
- `members.service.ts` exists since this slice, because sign-in, the member's page and the admin gate read one member the same way. Slice 8 adds to it.
- `MemberView` holds `id`, `pseudo`, `goalPoints` and `isAdmin`. Slice 4 adds the photo. The strict schema of `test/account-utils.ts` changes with it.
- `test/account-utils.ts` gives `Browser`, `signUpAs`, `moveClock` and `giveAdminRight`. The back-end tests run with the test clock on and `Chef Atelier` as first admin.
- `PUT /api/__test/clock` takes `{ "now": "2027-01-10T12:00:00+01:00" }`, `DELETE` gives the real clock back. The moved clock keeps running.

## Choices, for the pull request

- Signing up stays open after 31 January, because nothing is readable without an account.
- A goal change after the end answers "le mois est terminé" (`competition-over`), and `goal-locked` during the month.
- A pseudo takes Latin letters only, so nobody imitates another member with a look-alike letter of another alphabet. It needs one letter or digit, and repeated spaces count as one.
- A session lasts 90 days.
- `FAILED_TO_CREATE_USER` answers "pseudo pris", as the plan says. The library gives the same code when the database fails at that insert, so such a failure would read as a taken pseudo and not reach Sentry.
- A request body that is not JSON answered 500 and was reported to Sentry. It now answers 400.

## Checks

Core tests 209 of 209 with 100% coverage on the gated files, back-end tests 47 of 47 on Postgres, no surviving mutant in the new pure files and adapters. Lint, format, types and the migration check for DSQL pass. Sign-up, the member's page, the moved clock, the locked goal and sign-out answered through the local site. DSQL itself and the parameter store were not called.
