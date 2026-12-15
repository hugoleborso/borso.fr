# Technical validation — Runners register, pay and follow the 2027 edition on one site

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: [`../plan/plan.md`](../plan/plan.md)
- Branch: claude/last-loop-lepin-google-button-17973403964814
- Base: 1370e4811225456ae1344dccbf3205d53ef18d6d
- Run at: 2026-12-15T14:52:19Z
- Round: 2
- Reviewed: 1fccca0fa5212562c11e7bf47cc8822ac3d9ebc2
- Touched workspaces: @borso-app/last-loop-lepin (api, domain, site)

Scope. Round 2 reads `git diff 73545cad9e723cf24b0ac1e6ff46b845ccdeaf50..1fccca0fa5212562c11e7bf47cc8822ac3d9ebc2`, three commits and no merge commit (`git rev-list --merges` printed nothing). The fix brings new scope. Spec row 45 (a Google sign-in takes over the password account of its email) replaces the second half of row 40. It adds `api/src/auth/password-account.repository.ts`, migration `0014_google_takeover.sql` and the `accounts.google_subject` column. Categories A and D are walked for row 45 and for each file round 1 never read. Row 45 has no plan section, so its files come from the diff (A01). The spec's *Use cases / edge cases* section was not amended for row 45, so the D rows come from row 45's own claims. 0 use cases routed to /visual-validation; out of scope for this report. The diff changes no screen layout. The only visible change is the "Try again in {{minutes}} minutes" interpolation, which reads the same.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Q45 | Spec amended after the plan; files taken from the diff | plan.md has no row 45 | (no plan section for row 45) | PASS |
| A02 | Q45 | A Google sign-in on the email of a password account takes it over: it becomes a Google account and keeps its id, so its registrations stay with it | api/src/auth/auth.service.ts:124-131 | `const takenAccountId = await takeOverPasswordAccount(executor, normaliseEmail(identity.email));` / `(await findAccountIdOfGoogleSubject(identity.subject, executor)) ?? takenAccountId ?? identity.subject;` / `await upsertGoogleAccount({ ...account, googleSubject: identity.subject }, now, executor);` | PASS |
| A03 | Q45 | Its password credential and failed attempts are deleted, its other sessions end, all in one transaction | auth.service.ts:115-118 | `const takenAccountId = await deletePasswordCredential(executor, normalisedEmail);` / `await deleteAccountSessions(takenAccountId, executor);` / `await forgetSignInAttempts(normalisedEmail, executor);` inside `runInOneTransaction` (:124) | PASS |
| A04 | Q45 | A password sign-in on that email then answers `email-uses-google` | api/src/auth/password-account.service.ts:84-85 | `if (credential === null) {` / `if (await isEmailHeldByGoogleAccount(email)) throw denyPasswordSignIn('email-uses-google');` | PASS |
| A05 | Q45 (row 40, first half kept) | A password sign-up on an email that has a Google account is still refused | password-account.service.ts:56 | `if (await isEmailHeldByGoogleAccount(email)) throw denyPasswordSignIn('email-uses-google');` | PASS |
| A06 | Q45 | When both accounts exist for one email, the next Google sign-in removes the password credential | auth.service.ts:115,127 | The credential is deleted whatever the subject lookup finds, and `findAccountIdOfGoogleSubject` keeps the existing Google account ahead of `takenAccountId` | PASS |
| A07 | Q45 data shape | Existing Google accounts get their subject, nullable column as DSQL allows | api/src/database/migrations/0014_google_takeover.sql | `ALTER TABLE "accounts" ADD COLUMN IF NOT EXISTS "google_subject" text;` / `UPDATE "accounts" SET "google_subject" = "id" WHERE "sign_in_method" = 'google' AND "google_subject" IS NULL;` | PASS |
| A08 | Q41 (touched) | The 15-minute window and 5 attempts are one rule both sides read | domain/account-limits.core.ts; api/src/auth/auth.core.ts:1-4; site/.../sign-in-errors.core.ts | `export const PASSWORD_SIGN_IN_WINDOW_MINUTES = 15;` / `export const SIGN_IN_ERROR_VALUES = { minutes: PASSWORD_SIGN_IN_WINDOW_MINUTES } as const;` / `"Trop d'essais. Réessaie dans {{minutes}} minutes."` | PASS |
| A09 | Q44 (touched) | At the new-password step the field stays while the new password is on its way and after a refusal | site/src/components/organisms/password-form.core.ts | `return isPasswordChangeRequired(lastSignInError) \|\| lastSentSignIn?.newPassword !== undefined;` | PASS |

## Round-1 findings

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | E02 (blocking): a first Google sign-in and a password sign-up for one email at once leave two accounts and lock the Google one out | `83d9c7e8d` spec row 45 accepts both accounts existing and asks the next Google sign-in to remove the credential. `1fccca0fa` drops the `email-uses-password` refusal from `signInWithGoogle` and deletes the credential at auth.service.ts:115. `it('leaves no way into a password account created at the same instant as a first Google sign-in for its email', …)` at auth.service.test.ts:196 fires both through `Promise.allSettled` with writes to `password_credentials` held, then asserts `expect(signIn.account.id).toBe(google.value.account.id);` (:211) and `expect(await findPasswordCredential('camille@example.fr')).toBeNull();` (:212). Probe: making `takeOverPasswordAccount` skip the delete turns this test and the two takeover tests red | PASS |
| R02 | E04 (non-blocking, dismissed): "the hash condition in password-account.repository.ts now also keeps a later reset from being overwritten" | `1fccca0fa` password-account.repository.ts:115-119 `eq(passwordCredentialsTable.email, replacement.email),` / `eq(passwordCredentialsTable.passwordHash, replacement.verifiedPasswordHash),`. An owner's sign-in that read the hash before an organiser's reset now updates 0 rows and answers `invalid-credentials`. Probe: replacing the hash condition with `sql\`true\`` turns `it('replaces a password only while it still has the hash the sign-in verified', …)` at auth.repository.test.ts:195 red. The claim holds | PASS |
| R03 | B10 (non-blocking) transaction owned by the repository; reset with no transaction | `runInOneTransaction(work)` (auth.repository.ts) is called by the services. `resetPassword` writes its three tables inside it (password-account.service.ts:140) | PASS |
| R04 | B11 (non-blocking) rule named a test asserting half of it | INVARIANTS.md splits it: "A reset reaches only a password account, so an organiser resetting a Google account gets 404. Held by: … answers 404 to an organiser resetting a Google account" | PASS |
| R05 | B12 (non-blocking) hand-written request types | `export type PasswordSignUpInput = z.infer<typeof passwordSignUpInputSchema>;` and the site's `InferRequestType<(typeof api.api.auth.password)['sign-in']['$post']>['json']` | PASS |
| R06 | B13 (non-blocking) refetch instead of reconciling | `onSuccess: (answer) => { writeTheSignedInAccount(queryClient, answer); }` in all three sign-in hooks of site/src/lib/queries/auth.ts | PASS |
| R07 | B14 (non-blocking) "15 minutes" restated | A08 | PASS |
| R08 | B15 (non-blocking) ADR and VOCABULARY.md blank lines | ADR now reads "The English field reads its locale as `en-GB` … day, month, year"; the blank lines are fixed | PASS |
| R09 | D14 (non-blocking) Corrections fetches only the open runner's punches | `it('requests no runner punches on opening, then only those of the runner opened', …)` at site/src/components/organisms/CorrectionPanel.test.tsx:84, `expect(listRunnersWhosePunchesAreRequested()).toEqual([]);` (:86) and `.toEqual(['bruno'])` (:88) | PASS |
| R10 | D29 (non-blocking) no test reads `usesPassword` | `it('marks only the rows of a password account as using a password', …)` at admin-registration.controller.test.ts:595 sets one account's method to `null` and asserts `dominique: false, lou: true` (:617-620) | PASS |
| R11 | E01 (non-blocking) no concurrent sign-up test | password-account.service.test.ts:95, see E04 | PASS |
| R12 | E03 (non-blocking) no concurrent attempt-counter test | `it('lets at most 5 of 6 attempts on one email sent at once reach the password check', …)` at password-account.service.test.ts:112, `toHaveLength(MAXIMUM_ATTEMPTS)` for `invalid-credentials` (:124) and `toHaveLength(attemptCount - MAXIMUM_ATTEMPTS)` for `too-many-attempts` (:127) | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <21 changed .ts/.tsx files>` | exit 0, no output | PASS |
| B02 | Workspace lint (custom rules) | `pnpm --filter @borso-app/last-loop-lepin run lint` | `[lint] clean: apps/last-loop-lepin`, exit 0 | PASS |
| B03 | Typecheck | `pnpm --filter @borso-app/last-loop-lepin run typecheck` | exit 0 | PASS |
| B04 | knip | `pnpm exec knip` | exit 0, no output | PASS |
| B05 | No abbreviations or single-letter locals | read in full | none found. `takenAccountId`, `resetAccountId`, `writeTheSignedInAccount`, `isNewPasswordAsked` | PASS |
| B06 | Magic numbers are named | read in full | `PASSWORD_SIGN_IN_WINDOW_MINUTES`, `PASSWORD_SIGN_IN_MAXIMUM_ATTEMPTS` moved to `domain/` | PASS |
| B07 | No `any`, assertions only `as const` / `as unknown` | `grep -nP '\bany\b'` and `grep -nP '\bas (?!const\|unknown)'` on changed sources | none. The one hit is prose in a blueprint comment, auth.core.ts:21 | PASS |
| B08 | `noUncheckedIndexedAccess` | read in full | `return deleted[0]?.accountId ?? null;` (password-account.repository.ts:77), `return rows[0]?.id ?? null;` (auth.repository.ts), `const [account] = await listAccountSummaries([accountId], executor);` then `if (account === undefined)` (password-account.service.ts:123-124) | PASS |
| B09 | `useEffect` is a smell | `grep -nE '\buseEffect\('` on changed sources | none found | PASS |
| B10 | Standards checklist: "`reviewer` checks that a multi-table write is wrapped in one transaction owned by the service" (04, 11) | read in full | `openGoogleSession`, `signUpWithPassword`, `signInWithPassword` and `resetPassword` each pass their writes to `runInOneTransaction`. The repository only opens it | PASS |
| B11 | Standards checklist: "`reviewer` checks that a definition in a `VOCABULARY.md` and a rule in an `INVARIANTS.md` are still true" and "that each test named under a rule asserts that rule" (01) | read in full; probes | The new Account definition matches auth.service.ts:124-131. The takeover rule's test went red when the session delete was removed (probe 1) and when the credential delete was removed (probe 3). The "both exist" rule's test went red in probe 3 | PASS |
| B12 | Standards checklist: "`reviewer` checks that a test name states the behaviour and the condition" (10) | read in full; probe | `it('makes an organiser of a taken-over password account whose email is listed', …)` at api/src/auth/auth.service.test.ts:172 stayed green with the takeover removed (probe 3), because a fresh Google account on a listed email is an organiser too. It asserts only `expect(signIn.account.isOrganiser).toBe(true);` (:177), never that `signIn.account.id` is `signUp.account.id`. Introduced: this branch; Fix size: one line | FAIL (non-blocking) |
| B13 | Standards checklist: comments, verbs, booleans, file names, `.core` vs `.utils`, derived types, i18n keys | read in full | `find…` returns `null` (`findAccountIdOfGoogleSubject`), `isNewPasswordAsked` sits in a `.core.ts` and is positive, `password-account.repository.ts` holds the credential and failure tables only, the migration comment says why the column is nullable, no new i18n key | PASS |
| B14 | Every `*.utils.ts` has a sibling test | loop over the touched workspace | no `*.utils.ts` added or changed | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin exec vitest run --project core --changed 73545cad9e723cf24b0ac1e6ff46b845ccdeaf50 --coverage --reporter=verbose` | 0. 15 files, 166 tests, 100 % statements, branches, functions and lines on 4 gated files. Feature files run include `site/src/components/organisms/CorrectionPanel.test.tsx`, `password-form.core.test.ts`, `sign-in-errors.core.test.ts`, `api/src/auth/auth.core.test.ts`, `domain/account-limits.core.test.ts` | PASS |
| C02 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:e2e --changed 73545cad9e723cf24b0ac1e6ff46b845ccdeaf50 --reporter=verbose` | 0. 31 files, 333 tests, including `api/src/auth/auth.service.test.ts` (16), `password-account.service.test.ts` (17), `auth.repository.test.ts` (17), `auth.controller.test.ts` (20), `registration/admin-registration.controller.test.ts` (24) | PASS |
| C03 | @borso-app/last-loop-lepin | `scripts/mutate-changed.sh 73545cad9e723cf24b0ac1e6ff46b845ccdeaf50 apps/last-loop-lepin` | 0. 4 files, 102 mutants, score 100.00, 0 survived. `domain/account-limits.core.ts` has no mutant (constants only) | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Q45: a Google sign-in on a password account's email takes it over and keeps its id | `it('takes a password account over on a Google sign-in for its email, and keeps its id', …)` at api/src/auth/auth.service.test.ts:141, `expect(await findSessionAccount(signIn.sessionId, NOW)).toMatchObject({ id: signUp.account.id, signInMethod: 'google' })` (:153-155) | PASS |
| D02 | Q45: the account becomes a Google account | same test, `signInMethod: 'google',` (:154) | PASS |
| D03 | Q45: its password credential is deleted | same test, `expect(await findPasswordCredential('camille@example.fr')).toBeNull();` (:157) | PASS |
| D04 | Q45: its failed attempts are deleted | same test, two attempts counted first, then `expect(await countSignInAttempt('camille@example.fr', NOW, new Date(0))).toBe(1);` (:158) | PASS |
| D05 | Q45: its other sessions end | same test, `expect(await findSessionAccount(signUp.sessionId, NOW)).toBeNull();` (:156). Probe 1 turned it red | PASS |
| D06 | Q45: its registrations stay with it | **structural:** registrations reference `account_id` (registration.schema.ts:21) and the account keeps its id, asserted by `expect(signedInResponseSchema.parse(await response.json()).account.id).toBe(passwordAccountId);` at auth.controller.test.ts:276 | PASS |
| D07 | Q45: a password sign-in on that email then answers `email-uses-google` | auth.service.test.ts:164 `).rejects.toMatchObject({ reason: 'email-uses-google' });` and `it('POST /google takes over the password account of its email, then the password answers 409 email-uses-google', …)` at auth.controller.test.ts:267, `'email-uses-google',` (:280) | PASS |
| D08 | Q45: a password sign-up on an email that has a Google account is still refused | auth.service.test.ts:165-166 `await expect(signUpWithPassword(CAMILLE_PASSWORD, NOW)).rejects.toMatchObject({ reason: 'email-uses-google',` | PASS |
| D09 | Q45: when a Google and a password account both exist for one email, the next Google sign-in keeps the Google account and removes the credential | `it('keeps the Google account and shuts the password account out when both exist for one email', …)` at auth.service.test.ts:180, `expect(signIn.account.id).toBe(google.account.id);` (:192), `expect(await findPasswordCredential('camille@example.fr')).toBeNull();` (:193) | PASS |
| D10 | Q45: the same, when the two accounts came from a Google sign-in and a sign-up at the same instant | auth.service.test.ts:196, `.rejects.toMatchObject({ reason: 'email-uses-google' })` (:218) after the next Google sign-in | PASS |
| D11 | Q39 with Q45: a taken-over account on the organiser list becomes an organiser | auth.service.test.ts:172 asserts `isOrganiser` true, but not that the account is the taken-over one (B12). The claim still holds through D01, which asserts the same code path | PASS |
| D12 | Q44 (touched): the new-password field stays shown while the new password is on its way and after a refusal | `it('keeps asking while a new password is on its way and after it is refused', …)` at password-form.core.test.ts, `expect(isNewPasswordAsked(null, resubmitted)).toBe(true);` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `openGoogleSession` → `deletePasswordCredential` (auth.service.ts:115) against `signInWithPassword` → `replaceVerifiedPassword` (password-account.service.ts:121) | Check-then-write, takeover against a password sign-in | Held by the `password_credentials.email` row. Both statements write it, and the conditional `UPDATE … WHERE email AND password_hash … RETURNING` decides the sign-in. A probe fired both at once five times with writes held. Every run left no credential, and each password sign-in that succeeded had its session deleted by the takeover. No committed test fires them at once, so nothing pins that an attacker's password sign-in racing the owner's takeover never keeps a live session on an account that becomes an organiser | FAIL (non-blocking) |
| E02 | `openGoogleSession` twice for one subject (auth.service.ts:115,127) | Check-then-write, two takeovers | Held by the credential delete on Postgres: the second waits, deletes nothing, then finds the subject on the taken account. A probe landed both on the password account's id. No committed test | FAIL (non-blocking) |
| E03 | `findAccountIdOfGoogleSubject` → `upsertGoogleAccount` (auth.repository.ts:54-55, auth.service.ts:127-131) | Check-then-write, one account per Google subject | Not held: `google_subject` has no key and the lookup is `.limit(1)`. Failing case: Google sign-in A for subject `S` (email `camille@example.fr`, no password account yet) finds no credential and no subject, so it picks id `S`. A password sign-up for `camille@example.fr` commits. Google sign-in B for `S`, sent in the same round trip as A, deletes that credential and, A not yet committed, picks the password account's id. Both commit, so two accounts carry `google_subject = S`. Later sign-ins land on either one, and the seat of the other drops out of view. It needs the owner's two Google sign-ins at once with a third party's sign-up between them, and nothing is exposed, since the password sessions are deleted. A key on `google_subject` needs an ADR on DSQL (`docs/standards/11-database.md`) | FAIL (non-blocking) |
| E04 | `signUpWithPassword` → `didClaimPasswordCredential` (password-account.service.ts:59) | Check-then-write, one password account per email | Held by the primary key `password_credentials.email` (`.onConflictDoNothing({ target: passwordCredentialsTable.email })`, `return claimed.length > 0;`). `it('creates one password account out of two sign-ups for one email sent at once', …)` at password-account.service.test.ts:95 asserts `['fulfilled', 'rejected']` (:106) and `reason: { reason: 'email-uses-password' }`. It never counts the `accounts` or `password_credentials` rows, which category E asks for | FAIL (non-blocking) |
| E05 | `signUpWithPassword` (:56) against a first Google sign-in | Check-then-write, one method per email | Accepted by spec row 45 and recovered at the next Google sign-in. Concurrent test at auth.service.test.ts:196 (R01) | PASS |
| E06 | `consumeSignInAttempt` → `countSignInAttempt` (password-account.repository.ts:126) | Rate-limit bucket in one statement | One `INSERT … ON CONFLICT DO UPDATE … RETURNING`, concurrent test at password-account.service.test.ts:112 (R12) | PASS |
| E07 | `resetPassword` → `replacePassword` (password-account.service.ts:141) | Check-then-write | One `UPDATE … WHERE email … RETURNING` decides the 404, in one transaction with the session and attempt deletes. A takeover that commits first leaves it 0 rows, so the organiser gets 404 | PASS |
| E08 | Per-process state | `grep -nE '^(let\|const) [a-zA-Z]+ = new (Map\|Set)\|^let '` on changed api files | none found | PASS |

## Blocking findings

- None.

## Non-blocking findings

- B12: the "taken-over organiser" test stays green with the takeover removed, because it never asserts the account id.
- E01: no committed test fires a takeover and a password sign-in at once. A probe showed the credential row holds it.
- E02: no committed test fires two takeovers at once. A probe showed both land on one account.
- E03: two Google sign-ins of one subject, with a password sign-up committing between them, leave two accounts with the same `google_subject`.
- E04: the concurrent sign-up test asserts the refusal but no row count.

## Notes

- Row 45 is recorded as a session decision ("session, 2026-12-15") that changes what a user sees. A Google sign-in no longer refuses, and a squatter's registrations pass to the email's owner. Did the operator approve it, as CLAUDE.md asks for a product call?
- `password-account.repository.ts` takes `executor` as its first parameter, and `auth.repository.ts` takes it last with a `getDatabase()` default. Should one folder use one order?
- Round-1 note 3, the new-password field hiding while a resubmit is pending, is resolved by `isNewPasswordAsked` (A09).
- Probes ran in this worktree. Each rewritten file was restored with `git checkout HEAD --`, and the probe test file was deleted (`git status --short` printed nothing).

## Verdict: PASS
