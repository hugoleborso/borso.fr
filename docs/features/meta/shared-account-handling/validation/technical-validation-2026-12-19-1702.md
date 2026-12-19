# Technical validation — Members of pragma, skull-king, talos and last-loop-lepin keep their accounts on one shared sign-in library

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: [`../plan/plan.md`](../plan/plan.md)
- Branch: claude/better-auth-migration
- Base: a999048490893b9074ce8da5bc8bdd112d9ed7b0
- Run at: 2026-12-19T17:14:33Z
- Round: 2
- Reviewed: 191926a32ad78a011ea515ee73e330dde28dc157
- Touched workspaces: @borso-app/pragma, @borso-app/skull-king, @borso-app/talos (docs only elsewhere)

Round 2 reads `git diff 63ef9f39ce64363edb4f5a13989752ea02ae002a..HEAD`, two commits: `6c5683cce` (round-1 report, dismissals of B10 and of the skull-king challenge lifetime) and `191926a32` (the fixes, plus the reason for keeping the talos owner session). `git rev-list --merges` over that range prints nothing. The fix commits carry no new scope: every changed source file sits in a file round 1 already read. The only spec change is the *Zero-defect strategy* log-field bullet, rewritten to match the code (A01). 0 use cases routed to /visual-validation; out of scope for this report.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Zero-defect (amended in 191926a32) | "`account.sign_in_failed` and `account.credential_copied` fields on the request's wide event when a sign-in fails … method (`password`, `passkey` or `google`)" | docs/features/meta/shared-account-handling/spec/spec.md:159; apps/pragma/api/src/auth/passkey.service.ts:101-102; apps/pragma/api/src/auth/credentials.service.ts:108-109; apps/last-loop-lepin/api/src/auth/auth.service.ts:221-222 | `'account.sign_in_failed': PASSKEY_SIGN_IN_METHOD,` `'account.credential_copied': passkey !== null && isCopiedPasskey(passkey),`; `'account.sign_in_failed': 'google',` | PASS |
| A02 | ADR revision (E08 of round 1) | Inline `UNIQUE` on the `auth_*` tables is granted, with the DSQL enforcement left as a named check | docs/adr/2026-12-19T1234-better-auth-carries-every-app-account.md:90 | `- **Grant:** the \`auth_*\` tables may declare an inline \`UNIQUE\` constraint inside their \`CREATE TABLE\`` | PASS |

## Round-1 findings

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | B09 / E13 recovery (blocking) | `191926a32` apps/pragma/api/src/auth/credentials.service.ts:186-190: `await runInOneCredentialTransaction(async (executor) => { await updateCredentialPassword(executor, …); await deleteSessionsOfMember(executor, …); await deleteAssistantGrantsOfMember(executor, …); });`. Held by `keeps the old password when ending the sessions of a recovery loses every commit conflict` (auth.controller.test.ts:212, assertion :222 `…NEW_PASSWORD…).status).toBe(401)`). Probed: with `runInOneCredentialTransaction` changed to `return await work(getDatabase());`, this test fails `expected 200 to be 401` (file restored) | PASS |
| R02 | B09 / E13 band-password rotation (blocking) | `191926a32` apps/pragma/api/src/auth/auth.service.ts:36-39: `await updateAppConfig(executor, hash, hmacKey, now); await deleteEverySession(executor);` inside one transaction. Held by `keeps the band password when ending every session of a rotation loses every commit conflict` (auth.controller.test.ts:610, assertion :628). Same probe makes it fail on the password hash comparison | PASS |
| R03 | B09 / E13 password change and grants (blocking) | `191926a32` credentials.service.ts:254-263 verifies the current password first (`verifyAccountPassword`), deletes the grants in one transaction, then lets Better Auth change the password. Better Auth's own write cannot join the app's transaction, so the order is the guarantee: a failure partway leaves no new password beside a live grant. Held by `ends every grant before the password changes, so losing the password write leaves none alive` (oauth.controller.test.ts:908) and `keeps the password and every grant when ending the grants … loses every commit conflict` (:894); `keeps every grant of a member whose current password is wrong` (:882) shows the pre-check stops a wrong password before any delete. See Notes for the remaining direction | PASS |
| R04 | D08 copied pragma access token at `/mcp` (blocking) | `191926a32` `it('answers /mcp for an access token copied from before the switch and for one rotated from a copied grant')` at apps/pragma/api/src/oauth/oauth.controller.test.ts:849; `expect(copied.status).toBe(200);` :860, `expect(rotated.status).toBe(200);` :861. Probed: with 0038's access-token statement writing `grant_row."access_token_hash" \|\| 'x'`, the test fails `expected 401 to be 200` (file restored) | PASS |
| R05 | D18 passkeys deleted with the member (blocking) | `191926a32` `it('deletes the passkeys of a member with the member they belong to')` at apps/pragma/api/src/auth/credentials.repository.test.ts:42; `expect(await listPasskeysForMember(memberId)).toEqual([]);` :53. Probed: with credentials.repository.ts's `executor.delete(authPasskeyTable)…` line removed, the test fails `expected [ { …(3) } ] to deeply equal []` (file restored) | PASS |
| R06 | E03 signing secret concurrent proof (blocking) | `191926a32` `it('agrees on one signing secret when the first two claims write it at the same instant')` at apps/skull-king/api/src/accounts/accounts.controller.test.ts:632: two cold module instances run under `runWritersWhileHeld(holdWritesToTable('auth_signing_secret'), …)`, which holds a `SHARE` lock until both writers wait, so the two inserts overlap; `expect(await countRows('SELECT count(*) FROM auth_signing_secret', [])).toBe(1);` :643 proves the primary key refused one. The read-back of the stored secret is held by the shared unit tests (probe: with the loser returning a fresh random secret, `signing-secret.repository.test.ts › answers the secret an earlier claim stored when its own write is refused` fails). The skull-king test itself does not assert agreement, see B05 | PASS |
| R07 | B10 dismissed in 6c5683cce: "borso/no-database-client-outside-repository refuses the database client in an adapter" | eslint-rules/no-database-client-outside-repository.js:13 `const REPOSITORY_FILE_PATTERN = /\.repository\.tsx?$/;` and the rule reports any `database/client` import from a non-repository file; apps/pragma/api/src/auth/account-handling.repository.ts:9 imports `getDatabase` from `'../database/client'`. The claim holds | PASS |
| R08 | Note dismissed in 6c5683cce: "@better-auth/passkey hard-codes 300 seconds and no screen shows it" | node_modules/@better-auth/passkey/dist/index.mjs:871 `const MAX_AGE_IN_SECONDS = 300;`, passed at :900-901 to both option generators with no option to override. The claim holds | PASS |
| R09 | Note dismissed in 191926a32: the talos owner session is kept because "the code exchange reads it (authorize-J-KKLn2h.mjs:2379-2389) and it expires after a day" | node_modules/@better-auth/oauth-provider/dist/authorize-J-KKLn2h.mjs:2379-2389 `const session = await ctx.context.adapter.findOne({ model: "session", where: [{ field: "id", value: verificationValue.sessionId }] }); if (!session \|\| session.expiresAt < new Date()) throw new APIError("BAD_REQUEST", …)`. The day lifetime is pinned by round 1's oauth.controller.test.ts:496. The claim holds | PASS |

Non-blocking round-1 findings also fixed in 191926a32, read in categories B and E below: A21 (spec amended, A01), B11 (`summarizeAssistantGrant` moved to oauth.core.ts:159), B12 (Zod schema at passkey.core.ts:5), B13 (new test, see B05), B16 (talos adapter :80-86), E08 (ADR grant, A02), E09 (E04 below).

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <21 changed .ts files>`; `pnpm exec knip`; `pnpm --filter <app> run typecheck` for pragma, talos, skull-king | exit 0, no output; knip exit 0; typecheck exit 0 for each | PASS |
| B02 | No abbreviations / 1-letter locals; magic values named | grep on the 12 changed sources, read in full | none found; `MISSING_PASSKEY_USER_MESSAGE = 'User not found'`, `MISSING_PASSKEY_USER_CODE = 'USER_NOT_FOUND'` (account-handling-error.core.ts:3-4) | PASS |
| B03 | Assertions only `as const` / `as unknown`, no `any`; `noUncheckedIndexedAccess`; `useEffect` | `grep -nP '\bany\b'`, `grep -nE '\bas [A-Za-z{(\[]'`, `grep -nE '\buseEffect\('` | `any` only inside the import alias `answerOAuthRequest as answerBetterAuthOAuthRequest` (account-handling.repository.ts:7), an import rename not an assertion; no new index read; no effect | PASS |
| B04 | Standards checklist: multi-table write in one service-owned transaction (04, 11); repository returns rows (04); untrusted input parsed with Zod and derived types derived (03) | read in full | credentials.service.ts:186, auth.service.ts:36 open the transaction in the service through `runInOneCredentialTransaction` (credentials.repository.ts, `@FollowsBlueprint repository-owned-transaction`); `listGrantsOfMember` now `return await database.select(…)` (oauth.repository.ts:64); `export type PasskeyAuthenticationResponse = z.infer<typeof passkeyAuthenticationResponseSchema>;` (passkey.core.ts) | PASS |
| B05 | Standards checklist: "each test named under a rule asserts that rule" (01-naming) | read apps/skull-king/api/src/accounts/INVARIANTS.md:25-27 | Rule "Two first sign-ins at the same instant agree on one signing secret, so neither session is lost", held by `agrees on one signing secret when the first two claims write it at the same instant`, which asserts only `typeof answer.body.challenge` and the row count. Failing case, probed: with signing-secret.repository.ts's loser returning `randomBytes(SIGNING_SECRET_BYTES).toString("hex")` instead of `stored.secret`, the two skull-king instances hold different secrets (a cookie one signs is refused by the other) and the cited test still passes, 1 of 1 (file restored). The shared unit test catches that change, so no defect ships; the citation names a test that does not hold the rule. Introduced: this branch; Fix size: one test (sign in on one instance, read the session on the other) or cite the shared test beside it | FAIL (non-blocking) |
| B06 | Standards checklist: every other new or changed INVARIANTS rule is held by its cited test | probes | pragma auth: recovery and rotation rules fail under probe R01/R02; passkey deletion fails under probe R05; the enrolment race rule fails when `hasInsertedCredential` rethrows (`duplicate key value violates unique constraint "auth_user_username_unique"`, probe restored). pragma oauth: `/mcp` rule fails under probe R04. `./scripts/check-vocabulary-paths.sh` exit 0 | PASS |
| B07 | Standards checklist: `find…` null, `get…` throws, `select…`/`summarize…` returns what it says (01) | read in full | `readCodelessRefusalCode(error: unknown): string \| null` (account-handling-error.core.ts:47); `readPasskeyAuthenticationResponse(…): PasskeyAuthenticationResponse \| null`; `summarizeAssistantGrant(row, now): AssistantGrantSummary` | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma exec vitest run --project core --changed 63ef9f39ce64363edb4f5a13989752ea02ae002a --coverage --reporter=verbose` (7 files, 66 tests, `passkey.core.test.ts`, `account-handling-error.core.test.ts`, `oauth.core.test.ts` named; All files 100%) | 0 | PASS |
| C02 | @borso-app/talos | same command (1 file, 4 tests, `account-handling.adapter.test.ts › inserts the protected resource again on the next call once a cold start failed to, without a second instance`; 100%) | 0 | PASS |
| C03 | @borso-app/skull-king | same command: selects no file, because the only changed TypeScript is `accounts.controller.test.ts` in the back-e2e project; C06 runs it | 0 | PASS |
| C04 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:e2e --changed 63ef9f39ce64363edb4f5a13989752ea02ae002a --reporter=verbose` (54 files, 602 tests; all ten new tests named, e.g. `credentials.repository.test.ts › deletes the passkeys of a member with the member they belong to`) | 0 | PASS |
| C05 | @borso-app/talos | `pnpm --filter @borso-app/talos run test:e2e --changed 63ef9f39ce64363edb4f5a13989752ea02ae002a --reporter=verbose` (34 files, 304 tests) | 0 | PASS |
| C06 | @borso-app/skull-king | `pnpm --filter @borso-app/skull-king run test:e2e --changed 63ef9f39ce64363edb4f5a13989752ea02ae002a --reporter=verbose` (1 file, 26 tests, `accounts.controller.test.ts › agrees on one signing secret when the first two claims write it at the same instant` named) | 0 | PASS |
| C07 | mutation, gated files | `scripts/mutate-changed.sh 63ef9f39ce64363edb4f5a13989752ea02ae002a apps/pragma` (account-handling-error.core.ts 6, passkey.core.ts 2, oauth.core.ts 76 killed); `… apps/talos` (account-handling.adapter.ts 22 killed); `… apps/skull-king` (no gated file changed) | 0 each, 0 survived | PASS |
| C08 | `*.utils.ts` siblings | `git diff --name-only <reviewed>..HEAD` | no `*.utils.ts` added or changed | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Happy 5: `/mcp` answers for a connector holding a copied pragma grant (round-1 D08) | `it('answers /mcp for an access token copied from before the switch and for one rotated from a copied grant')` at apps/pragma/api/src/oauth/oauth.controller.test.ts:849; `expect(copied.status).toBe(200);` :860; red under probe (R04) | PASS |
| D02 | Edge: deleting an account removes its passkeys (round-1 D18) | `it('deletes the passkeys of a member with the member they belong to')` at apps/pragma/api/src/auth/credentials.repository.test.ts:42; `expect(await listPasskeysForMember(memberId)).toEqual([]);` :53; red under probe (R05) | PASS |
| D03 | Error: a Better Auth error maps to the error the site reads, extended to the code-less "User not found" of a passkey whose member is gone | `it('refuses a passkey whose member account is gone as it refuses a passkey nobody registered')` at apps/pragma/api/src/auth/auth.controller.test.ts:276; `expect(await refused.json()).toEqual({ error: 'passkey-verification-failed' });` | PASS |

The other round-1 D rows passed and no file they cite lost a test in this diff.

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | pragma `recoverPassword` (credentials.service.ts:186) and `rotatePassword` (auth.service.ts:36) | Multi-table write | One transaction per workflow; conflict tests auth.controller.test.ts:212 and :610 use `abortCommitsWritingTable(…, CONFLICTED_WRITE_MAX_ATTEMPTS)` | PASS |
| E02 | pragma `changePassword` (credentials.service.ts:254-263) | Multi-table write | Grants deleted in one transaction, then Better Auth's own write; the order keeps the unsafe half out (R03) | PASS |
| E03 | `claimSigningSecret` (packages/shared/account-handling/signing-secret.repository.ts) | Concurrent proof | `.onConflictDoNothing()` on `id: SIGNING_SECRET_ID`; concurrent back-e2e accounts.controller.test.ts:632 under a held `SHARE` lock, `toBe(1)` row count :643 | PASS |
| E04 | pragma `createCredentialForMember` (credentials.service.ts:205-234) | Check-then-write | The early `findCredentialByUsername` check is a fast path; the rule is held at write time by the `auth_user` primary key (member id) and `auth_user_username_unique`, and the loser's `isLostInsertRace` decides `username-taken` or `already-enrolled` from `findCredentialByMemberId`. Concurrent test credentials.repository.test.ts:56 (`Promise.all`), assertion :65 `toEqual(['ok', 'username-taken'])`; probe showed the race path reached (`23505` on `auth_user_username_unique` when the catch rethrows) | PASS |
| E05 | talos `let ensuredResource` (apps/talos/api/src/auth/account-handling.adapter.ts:25, 80-86) | Per-process state | Caches this instance's resource insert and resets on failure (`ensuredResource = null;` :82); holds no rule the spec states for the application, and the insert itself is idempotent per stage | PASS |

## Blocking findings

- none

## Non-blocking findings

- B05: skull-king's signing-secret invariant cites a test that counts one row but never checks that both instances hold the same secret. A loser returning its own secret still passes it.

## Notes

- Password change (R03): a commit conflict on Better Auth's `auth_account` write, after the grants were deleted, answers 500 with the password unchanged and every assistant connection gone, so the member reconnects their assistants and retries. Is that trade, chosen in apps/pragma/api/src/oauth/INVARIANTS.md, accepted?
- `readCodelessRefusalCode` maps any Better Auth error whose body message is exactly `User not found` to `passkey-verification-failed`. On `changePassword` that reaches `selectPasswordChangeRefusal`, which answers `invalid-password` rather than `unknown-member`. No caller is known to raise that message outside the passkey sign-in, so no failing case is shown. Should the mapping be limited to the passkey call?
- The enrolment race test (credentials.repository.test.ts:56) relies on `Promise.all` and argon2 hashing time to overlap the two inserts, rather than a held lock. It reached the race on the probe run, but nothing forces the overlap on every run.
- The inline `UNIQUE` enforcement on Aurora DSQL stays unverified, as ADR-2026-12-19T1234's revision says, until the first preview deploy applies the migration.

## Verdict: PASS
