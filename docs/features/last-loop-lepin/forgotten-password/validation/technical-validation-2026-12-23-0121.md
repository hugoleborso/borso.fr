# Technical validation — A runner resets a forgotten Last Loop Lépin password by e-mail

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1)
- Branch: claude/gracious-hamilton-oxawpy
- Base: 6c7d6de64eb357c4be376ec0bd4b662210543267
- Run at: 2026-12-23T01:26:35Z
- Round: 2
- Reviewed: 7b897ff82dc4000438ca2b4bdfdb1fd716ae521a
- Touched workspaces: @borso-app/last-loop-lepin

This round reads `4d110ebdd6c84a5a8834965abc0112215168c8e7..7b897ff82` only. 0 new use cases routed to /visual-validation; the 375 px one was routed in round 1.

The fix commits also amend the spec (behaviours 5, 6, 12, 15 and *Defect fixed on the way*). Those claims are walked in A and D. Paths starting with `api/` or `site/` are under `apps/last-loop-lepin/`.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 5 | Choosing the password signs this browser out, whichever account was signed in | api/src/auth/auth.controller.ts:94-95 | `await chooseNewPassword(…); await signOutBrowser(context);` which clears the cookie and calls `signOut(cookieHeader)`. Probed too with the reset account's own cookie, whose session the reset already deleted: 200 and `Max-Age=0` | PASS |
| A02 | 6 | A malformed link is refused as expired | api/src/auth/password-reset.service.ts:52, auth.core.ts:156 | `if (isPasswordResetTokenMalformed(input.token)) throw denyPasswordSignIn('reset-link-expired');` with `/^[\w-]{1,128}$/` | PASS |
| A03 | 12 | A reset also cancels the account's other unused links | api/src/auth/password-account.repository.ts:173-185 | `.delete(authVerificationTable).where(and(like(identifier, 'reset-password:%'), inArray(value, holder)))` | PASS |
| A04 | 15 | No token and no address in the event or Sentry when the database fails | failed-query.core.ts:35 and :65, wide-event.core.ts:56, error-reporting.adapter.ts:59 | `describeFailedQuery` replaces the message, `beforeSend: redactFailedQuery` | PASS |
| A05 | Defect fixed on the way; 5 | "After a sign-out, `/compte` shows the sign-in form alone" | site/src/lib/queries/auth.ts:29-33 | **Failing case.** Lou is signed in and opens `/compte` from another page, so the cached menu shows while `GET /api/auth/me` is refetched. Lou taps *Déconnexion* before that answer arrives. The sign-in form shows, then the late answer, read before the sign-out, overwrites the cache: `/compte` shows Lou's menu again and no sign-in form, though the session is gone. Nothing refetches after that until a remount, a reconnection or a reload. Probed in `AccountPage.test.tsx` by holding the second `me` answer: `Lou` shown, form absent, 2 calls to `me`. With the former `invalidateQueries({ queryKey: authKeys.all })` put back in `useSignOut`, the same probe shows the form, because it cancels the read in flight and reads again. `setQueryData` does not cancel. With `queryClient.cancelQueries({ queryKey: authKeys.signedInAccount() })` as the first line of `forgetTheSignedInAccount`, the probe shows the form too. `useNewPassword` calls the same function, so behaviour 5 has the same gap (read, not probed). Introduced: this branch, commit 7b897ff82; Fix size: one line and one test | FAIL (blocking) |
| A06 | Defect fixed on the way | The next account never sees the registration or the profile of the one that left | site/src/lib/queries/auth.ts:31-32, AccountPage.tsx:35 | `removeQueries({ queryKey: registrationKeys.everyMine() })`, `removeQueries({ queryKey: registrationKeys.profile() })`, and `<Show when={isSignedIn && …}>` | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A16 | `7b897ff82` api/src/helpers/observability/failed-query.core.ts. Checked on the envelopes the real SDK sends with tracing on: the error, the request span and its `error.message` and `error.stack` hold the statement with `$1` placeholders and no value. Nothing reached `console.error` or stderr | PASS |
| R02 | D29 | `7b897ff82` api/src/auth/password-reset-failure.test.ts:100, four failures over both routes; `expect(record).not.toContain(secret)` at :150 for the event and for Sentry | PASS |
| R03 | B03 | `7b897ff82` VOCABULARY.md, the claim-token line is back under **Password credential** | PASS |
| R04 | B04 | `7b897ff82` api/src/auth/INVARIANTS.md:83-87, the rule is split. The second half names auth.controller.test.ts:277, which asserts `expect(await askedForNobody.text()).toBe(await asked.text())` and one e-mail for the two requests | PASS |
| R05 | B05, dismissed in the message of `7b897ff82`: "the commit gate refuses a new unmarked file in the atoms layer, and atom-plain is the form nearest a class string" | The claim holds. A staged copy of the file without its marker made `blueprint-indexing.ts --check` exit 1 with "a new `atom` file carries no `// @FollowsBlueprint <id>`", and the gate itself proposes `atom-plain` | PASS |
| R06 | E03 | `7b897ff82` password-reset.service.test.ts:160, `lets at most 5 of 6 requests for one email sent at once leave`; 5 accepted, 1 `too-many-attempts`, 5 e-mails | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the four folders holding every changed `.ts` and `.tsx` file | exit 0 | PASS |
| B02 | Assertions limited to `as const` and `as unknown`, no `any` | `grep -nP '\bany\b'` and `grep -nP '\bas (?!const\|unknown)\w'` on the same files | only prose, test titles, `import * as Sentry` and `expect.any` match | PASS |
| B03 | Standards checklist, `reviewer` bullets | the files the fix touched, read against the bullets | no finding beyond A05 | PASS |

## C. Tests pass

`<reviewed-sha>` is 4d110ebdd6c84a5a8834965abc0112215168c8e7.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:core --changed <reviewed-sha> --coverage --reporter=verbose` (12 files, 185 tests, `AccountPage.test.tsx`, `queries/auth.test.ts` and `failed-query.core.test.ts` among them, coverage 100%) | 0 | PASS |
| C02 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:e2e --changed <reviewed-sha> --reporter=verbose` (37 files, 388 tests, `password-reset.service.test.ts`, `password-reset-failure.test.ts` and `auth.controller.test.ts` among them) | 0 | PASS |
| C03 | mutation | `scripts/mutate-changed.sh <reviewed-sha> apps/last-loop-lepin` (297 killed, 2 timed out, 0 survived) | 0 | PASS |

## D. Test coverage of spec

AP is `site/src/routes/AccountPage.test.tsx`, PR is `api/src/auth/password-reset.service.test.ts`, AC is `api/src/auth/auth.controller.test.ts`.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 5: the API signs the browser out, another account included | `signs out the browser that chose the password, even when another account was signed in on it` AC:301; `expect(await findSessionAccount(otherSession ?? '')).toBeNull()` :326 | PASS |
| D02 | 5: the form shows even when another account was signed in | `opens the sign-in form once the password is chosen, even when another account was signed in` AP:176; `expect(screen.queryByText('Lou')).toBeNull()` :188 | PASS |
| D03 | 6: malformed link | `answers 410 reset-link-expired to a link that is %s` AC:341, on an unknown, a too long, an empty and a null-byte token | PASS |
| D04 | 12: the other unused links are cancelled | `cancels the other unused links of the account, and no link of another account` PR:278; `.toBe('reset-link-expired')` | PASS |
| D05 | 15: a request that fails in the database | password-reset-failure.test.ts:100, see R02 | PASS |
| D06 | Defect: the sign-in form alone after a sign-out | `shows the sign-in form alone after a sign-out, without the registration of the account that left` AP:191 covers a sign-out with no read in flight. No test covers the case of A05, where the claim is false | FAIL (blocking) |
| D07 | Defect: the next account sees nothing of the one that left | `drops the registrations and the profile of the account that left, and keeps the signed-out clicks` site/src/lib/queries/auth.test.ts:10; `expect(queryClient.getQueryData(registrationKeys.profile())).toBeUndefined()` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `chooseNewPassword` → `spendPasswordResetLinks` (password-account.repository.ts:158) | Check-then-write | One `DELETE … WHERE value IN (holder of the live token) … RETURNING` decides, and the caller wins only if its own link came back. Concurrent tests: one link twice, PR:269, and two links of one account, PR:311, each `new Set([null, 'reset-link-expired'])`. On Aurora DSQL the loser aborts at commit, and the client runs it again through `retryingConflictAbortsOf` (database/client.ts:82) (read, not probed on DSQL) | PASS |
| E02 | The refusals now throw inside the transaction (password-reset.service.ts:56-58) | Check-then-write | A refused reset rolls back. A Google takeover leaves the link unspent, and every retry is refused by the same conditional `UPDATE`. Test PR:298 for the untouched links | PASS |
| E03 | `requestPasswordReset` → `countPasswordResetRequest` | Check-then-write | Unchanged code, one upsert on the primary key `email`. Concurrent test PR:160 | PASS |
| E04 | `signOutBrowser` → `signOut` (auth.controller.ts:46) | Check-then-write | A delete by the cookie's own token. Nothing is decided from an earlier read | PASS |
| E05 | Module-level state in the changed API files | Per-process state | The diff adds only constants: `ATTRIBUTES_QUOTING_THE_QUERY`, `driverErrorSchema`, `PASSWORD_RESET_TOKEN_PATTERN` (no `g` flag, so no `lastIndex`) | PASS |

## Blocking findings

- A05 — a sign-out while `GET /api/auth/me` is in flight brings the account that left back on `/compte`. The fix commit introduced it by replacing `invalidateQueries`, which cancelled that read, with `setQueryData`, which does not.
- D06 — no test signs out with that read in flight. It closes with A05.

## Non-blocking findings

- None.

## Notes

- If `signOut` fails in the database just after the password changed, does the runner get a 500 for a reset that worked, then `reset-link-expired` on the next try? Read from auth.controller.ts:94-95, not probed. The new password works all the same.
- Two rounds is the limit, so no third round checks the fix of A05. The probe is described in its row and can be written as the missing test.

## Verdict: FAIL
