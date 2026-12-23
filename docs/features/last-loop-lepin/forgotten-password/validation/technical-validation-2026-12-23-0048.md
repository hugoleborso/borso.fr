# Technical validation — A runner resets a forgotten Last Loop Lépin password by e-mail

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1)
- Branch: claude/gracious-hamilton-oxawpy
- Base: 6c7d6de64eb357c4be376ec0bd4b662210543267
- Run at: 2026-12-23T00:58:06Z
- Round: 1
- Reviewed: 4d110ebdd6c84a5a8834965abc0112215168c8e7
- Touched workspaces: @borso-app/last-loop-lepin, @borso-app/archipel, @borso/shared, @borso/shared-infra

1 use case routed to /visual-validation (every screen fits 375 px); out of scope for this report.

Row numbers in *Spec ref* are the spec's own Behaviours numbers. Paths starting with `api/`, `site/`, `domain/` or `cdk/` are under `apps/last-loop-lepin/`. The spec's *Out of scope* items are not walked. The merge commit `def59ca86` has the base as its second parent, so the diff carries only the feature.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 1 | The link shows on *Se connecter* only, under the password, never on the admin sign-in | site/src/components/organisms/PasswordSignInForm.tsx:135, password-form.core.ts:34, SignInPanel.tsx:86 | `<Show when={view.offersForgottenPassword}>`; true for `sign-in` only; `<Show when={textKeys.offersPassword}>` with `admin: { offersPassword: false }` | PASS |
| A02 | 2 | The link swaps the form for one prefilled e-mail field, a send button and a way back | site/src/components/organisms/PasswordAccess.tsx:20, PasswordResetLinkForm.tsx:27 | `setEmail(typedEmail); setIsForgotten(true);` and `defaultValues: { email: initialEmail }` | PASS |
| A03 | 3 | The answer names the condition, the hour and the spam folder | site/src/i18n/fr.json:463 | "Si un compte avec mot de passe existe pour cette adresse, le lien est parti. Il marche pendant une heure. Regarde aussi dans tes indésirables." | PASS |
| A04 | 4 | `/compte?reset=<token>` shows the new password form alone, signed in or not | site/src/routes/AccountPage.tsx:57-62 | `<NewPasswordForm key={token} token={token} />` and `<Show when={resetToken === null}><AccountOverview /></Show>` | PASS |
| A05 | 5 | Says so, offers one button to `/compte`, token gone from the address | site/src/components/organisms/NewPasswordForm.tsx:24,78 | `replaceLocation(PATH_BY_TAB.account);`, which calls `history.replaceState` | PASS |
| A06 | 6 | A dead link is refused with a sentence and a way back | NewPasswordForm.tsx:86, api/src/auth/password-reset.service.ts:56 | `<Show when={isExpired}><Button onClick={openSignInForm}>`; `throw denyPasswordSignIn('reset-link-expired')` | PASS |
| A07 | 7 | French and English | site/src/i18n/fr.json:463, en.json:463 | the `forgotten-password` block and `reset-link-expired` exist in both | PASS |
| A08 | 8 | One e-mail for a password account in any case, nothing and the same answer for an unknown address | password-reset.service.ts:34-39 | `normaliseEmail(input.email)` … `if (credential === null) return; await sendPasswordResetEmail(email);` | PASS |
| A09 | 9 | A Google address gets `email-uses-google` and no e-mail | password-reset.service.ts:36 | `if (await isEmailHeldByGoogleAccount(email)) throw denyPasswordSignIn('email-uses-google');` | PASS |
| A10 | 10 | 5 requests per 60 minutes per e-mail, counted before the account is looked up, apart from sign-ins | password-reset.service.ts:35, api/src/auth/auth.core.ts:142, domain/account-limits.core.ts:7 | `await consumeResetRequest(email, now);` precedes the lookup; `PASSWORD_RESET_WINDOW_MINUTES = 60`; own table `passwordResetRequestsTable` | PASS |
| A11 | 11 | One transaction spends the token, stores the password, ends sessions, clears attempts, lifts the forced change | password-reset.service.ts:47-55, password-account.repository.ts:181 | `runInOneTransaction(async (executor) => { … spendPasswordResetToken … replacePasswordOfAccount … deleteAccountSessions … forgetSignInAttempts` ; `mustChoosePassword: false` | PASS |
| A12 | 12 | A token works once | password-account.repository.ts:163-172 | `.delete(authVerificationTable).where(and(eq(identifier…), gt(expiresAt, now))).returning(…)` | PASS |
| A13 | 13 | Never gives a password to a Google account, never calls Better Auth's `resetPassword` | password-account.repository.ts:101-107,182 | an `UPDATE` guarded by `isPasswordSignIn`, no insert; `if (accountId === undefined) return null;` | PASS |
| A14 | 14 | Both routes refuse a foreign origin | api/src/auth/auth.controller.ts:74,84 | `'/password/reset-request', rejectForeignOrigin,` and `'/password/reset', rejectForeignOrigin,` | PASS |
| A15 | 15 | A refusal by SES changes no answer, is recorded and reported | api/src/auth/account-email.setup.ts:25-31 | `addWideEventFields(describeAccountEmailOutcome(email.kind, outcome));` then `reportTaggedFailure({ name: ACCOUNT_EMAIL_REFUSED, …` | PASS |
| A16 | 15 | "No token and no e-mail address reaches the event or Sentry" | password-account.repository.ts:163 → api/src/helpers/observability/wide-event.core.ts:66, unhandled-error.middleware.ts:17 | **Failing case.** `POST /api/auth/password/reset` with a live token while the `DELETE` on `auth_verification` fails in the database answers 500, and the wide event holds `"error.message":"Failed query: delete from \"auth_verification\" … params: reset-password:u2unuitblDGjonSokf85Nfsq,…"` (also in `error.stack`). The same token then answered 200, so what was written was a working link. Probed by renaming the table during one request. The same error object goes to `Sentry.captureException(error)` (error-reporting.adapter.ts:63) with no `beforeSend` (read, not probed). Two sibling cases, also probed: a failed `UPDATE auth_account` writes the new scrypt hash, and a failed `INSERT` in `password_reset_requests` writes the e-mail address. Introduced: this branch for the token; the unfiltered error message is pre-existing | FAIL (blocking) |
| A17 | 16 | Sender, French then English, link to the sending stage | cdk/lib/stack.ts:30, account-email.core.ts:27, account-handling.adapter.ts:70 | `compte@${ACCOUNT_EMAIL_DOMAIN}`; `${APP_NAME} <${address}>`; `sendingAccountEmailFrom(siteOrigin)` | PASS |
| A18 | 17 | Recorded in memory without a sender; shown by the development server alone | account-email.setup.ts:17, api/src/main.dev.ts:24 | `address === undefined ? deliverToRecorder : deliverThroughSes(…)`; `.get(RECORDED_ACCOUNT_EMAILS_PATH, …)` is in `main.dev.ts` only | PASS |
| A19 | 18 | SES identity and three DKIM records; Archipel's logical ids unchanged | infra/shared/lib/shared-stack.ts:58,226-231 | `LastLoopLepinMail: \`last-loop-lepin.${HOSTED_ZONE_NAME}\``; ids built as `` `${idPrefix}Identity` `` and `` `${idPrefix}Dkim${String(index)}` ``; the snapshot diff only adds resources | PASS |
| A20 | 19 | `ses:SendEmail` on that identity only, prod and previews | cdk/lib/stack.ts:141-146,229 | `resources: [\`arn:aws:ses:${stack.region}:${stack.account}:identity/${ACCOUNT_EMAIL_DOMAIN}\`]`, added on every stage | PASS |
| A21 | 20 | Adapter, recorder, types and layout are shared; words, path and sender stay in each app; Archipel's text is unchanged | packages/shared/account-handling/account-email.core.ts:50, apps/archipel/api/src/accounts/account-email.core.ts | `layOutAccountEmail(…)` builds the same subject and paragraphs; Archipel keeps `WORDS_BY_KIND` and `buildAccountLink` | PASS |
| A22 | Decisions | Own table, never purged, one row per address, count back to 1 after the hour | password-account.repository.ts:188-207, migrations/0017_password_reset_requests.sql | `CASE WHEN ${isWindowOver} THEN 1 ELSE ${table.attemptCount} + 1 END`; no delete on the table; `"email" text PRIMARY KEY` | PASS |
| A23 | Decisions | The table joins the secret tables | cdk/lib/stack.ts:42 | `'password_reset_requests',` in `SECRET_TABLES` | PASS |
| A24 | Decisions | The organiser's temporary password stays | api/src/auth/password-account.service.ts:163 | `resetPassword` still writes `mustChoosePassword: true` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <changed .ts and .tsx files>` | exit 0 | PASS |
| B02 | Assertions limited to `as const` and `as unknown`, no `any` | `grep -nP '\bany\b'` and `grep -nP '\bas (?!const\|unknown)\w'` on the changed files | only prose, test titles and visible strings match | PASS |
| B03 | "checks that a definition in a `VOCABULARY.md` and a rule in an `INVARIANTS.md` are still true" | read in full | `Not to be confused with: the claim token, which claims a signed-out shotgun click` at VOCABULARY.md:212. It belonged to **Password credential**. The new entry was inserted above it, so **Password reset link** now carries two such lines and the credential none. Introduced: this branch; Fix size: one line | FAIL (non-blocking) |
| B04 | "checks that each test named under a rule asserts that rule" | read in full | `an unknown email gets the same answer as a known one` at api/src/auth/INVARIANTS.md:83 names `sends nothing to a Google account and says it signs in with Google`, which never asks for an unknown e-mail. `auth.controller.test.ts:277` asserts that half. Introduced: this branch; Fix size: one line (split the rule in two) | FAIL (non-blocking) |
| B05 | A file carrying `@FollowsBlueprint` copies that blueprint | `scripts/blueprint.sh show atom-plain` | `// @FollowsBlueprint atom-plain` at site/src/components/atoms/text-link-styles.ts:1 marks a class string. The blueprint "Renders a single element". Its sibling `button-styles.ts` opens with no marker. Introduced: this branch; Fix size: one line | FAIL (non-blocking) |
| B06 | Remaining `reviewer` bullets | every changed source file read in full | no finding | PASS |

## C. Tests pass

`<base>` is 6c7d6de64eb357c4be376ec0bd4b662210543267.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin exec vitest run --project core --changed <base> --coverage --reporter=verbose` (22 files, 217 tests, `AccountPage.test.tsx` and `password-reset-link.core.test.ts` among them, statements 100%) | 0 | PASS |
| C02 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:e2e --changed <base> --reporter=verbose` (33 files, 366 tests, `password-reset.service.test.ts` among them) | 0 | PASS |
| C03 | @borso-app/archipel | the same core command (2 files, 14 tests) | 0 | PASS |
| C04 | @borso-app/archipel | the same e2e command (10 files, 137 tests, `accounts.controller.test.ts` among them) | 0 | PASS |
| C05 | @borso/shared | `pnpm --filter @borso/shared exec vitest run --changed <base> --reporter=verbose` (3 files, 16 tests) | 0 | PASS |
| C06 | @borso/shared-infra | `pnpm --filter @borso/shared-infra exec vitest run --changed <base> --reporter=verbose` (1 file, 46 tests) | 0 | PASS |
| C07 | lockfile moved | `vitest run --project core` whole, last-loop-lepin (142 files, 1724 tests) and archipel (292 files, 2989 tests) | 0, 0 | PASS |
| C08 | mutation | `scripts/mutate-changed.sh <base>` on `apps/last-loop-lepin` (209 killed), `apps/archipel` (12 killed), `packages/shared` (58 killed), 0 survived | 0, 0, 0 | PASS |
| C09 | `*.utils.ts` have a sibling test | `find` in the two apps and `packages/shared` | none missing | PASS |

## D. Test coverage of spec

AP is `site/src/routes/AccountPage.test.tsx`, PR is `api/src/auth/password-reset.service.test.ts`, AC is `api/src/auth/auth.controller.test.ts`.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 1: link under the password field, not on sign-up | `offers the link right under the password field of the sign-in form, and not to create an account` AP:98; `expect(password.parentElement?.nextElementSibling).toBe(link)` and `queryByRole(…FORGOTTEN)).toBeNull()` | PASS |
| D02 | 1: not on the admin sign-in | `offers no such link on the organiser sign-in` AP:107; `expect(screen.queryByRole('button', { name: FORGOTTEN })).toBeNull()` | PASS |
| D03 | 2: prefilled field, send button, way back | `swaps the form for one email field holding the typed address, with a way back that keeps it` AP:113; `toHaveProperty('value', 'lou@example.fr')` | PASS |
| D04 | 3: condition, one hour, spam folder | `says the link left if an account exists…` AP:123; `toContain('une heure')`, `toContain('indésirables')` | PASS |
| D05 | 4: the form alone, even signed in | `shows only the new password form behind the link, even to a signed-in account` AP:144; `getAllByRole('button')).toHaveLength(1)`, `expect(server.me).not.toHaveBeenCalled()` | PASS |
| D06 | 4: length limits of a sign-up | `holds the new password to the length limits of a sign-up` api/src/auth/auth.schema.test.ts:35, on 7, 8, 128 and 129 characters; `getAttribute('minlength')).toBe('8')` AP:149 | PASS |
| D07 | 5: says so, one button, token gone | `sends the token with the new password, says it is saved, then opens the sign-in form without the token` AP:154; `expect(location.pathname + location.search).toBe('/compte')` | PASS |
| D08 | 6: unknown link | `refuses an unknown link` PR:213; `.toBe('reset-link-expired')` | PASS |
| D09 | 6: used link | `refuses a link already used, and keeps the password it set` PR:203; `.toBe('reset-link-expired')` | PASS |
| D10 | 6: link older than one hour | `takes a link for one hour, then refuses it and keeps the old password` PR:219, at one hour and at 59 minutes | PASS |
| D11 | 6: the sentence and the way back | `asks for a new link when this one no longer works, and leads back to the account page` AP:168; `findByText('Ce lien ne marche plus. Demande un nouveau lien.')` | PASS |
| D12 | 7: French and English | `speaks English to an English reader` AP:187; `finds the shipped catalogues in parity` site/src/i18n/i18n-parity.core.test.ts:79 | PASS |
| D13 | 7: every screen fits 375 px | routed to /visual-validation | routed to /visual-validation |
| D14 | 8: any case, one e-mail | `sends one e-mail to a password account, whatever the case typed…` PR:108; `toHaveLength(1)` | PASS |
| D15 | 8: unknown address, nothing sent, same answer | `mails a reset link, takes the new password once…` AC:277; `expect(await askedForNobody.text()).toBe(await asked.text())`; `sends nothing for an unknown address` PR:125 | PASS |
| D16 | 9: Google address | `sends nothing to a Google account and says it signs in with Google` PR:132; `toBe('email-uses-google')`, `toEqual([])` | PASS |
| D17 | 10: sixth request refused, with or without an account | `refuses the sixth request within 60 minutes for an address %s, then takes it again` PR:144; `toBe('too-many-attempts')` one millisecond inside the hour | PASS |
| D18 | 10: the site names the 60 minutes | `says why no link leaves when the server answers %s` AP:136; "Trop d'essais. Réessaie dans 60 minutes." | PASS |
| D19 | 10: counted apart, a sign-in never clears the count | `counts requests apart from sign-ins, so neither blocks nor clears the other` PR:160; a sign-in passes, then `toBe('too-many-attempts')` | PASS |
| D20 | 11: in one transaction | **structural:** `runInOneTransaction(async (executor) => {` password-reset.service.ts:47, and each write takes `executor` | PASS |
| D21 | 11: stores the password, ends every session | `stores the new password and ends every session of the account` PR:168; `findSignedInAccount(…)).toBeNull()` | PASS |
| D22 | 11: clears the failed attempts | `clears the failed sign-in attempts, so the new password works at once` PR:186; `readDenial(signIn(NEW_PASSWORD))).toBeNull()` | PASS |
| D23 | 11: lifts the forced change | `lifts the step an organiser's reset left, so no second password is asked` PR:196 | PASS |
| D24 | 12: two resets at once change it once | `changes the password once out of two resets sent at once with one link` PR:233; `new Set([null, 'reset-link-expired'])` and one working password | PASS |
| D25 | 13: Google takeover before the click, and at the same moment | `refuses the link once a Google sign-in took the account over…` PR:258 and `gives no password to an account a Google sign-in is taking over at the same moment` PR:268; `findPasswordCredential(LOU.email)).toBeNull()` | PASS |
| D26 | 14: foreign origin on both routes | `POST %s refuses a foreign Origin with 403` AC:318; `toBe(403)` | PASS |
| D27 | 15: refusal keeps the answer, is recorded and reported | `answers the same when SES refuses, and reports the refusal with no address and no token` PR:300; `toMatchObject({ 'account.email_refused': 'MessageRejected' })` | PASS |
| D28 | 15: a sent one records the message id | `sends from the race address through SES, and records the message id alone` PR:284 | PASS |
| D29 | 15: no token and no address in the event or Sentry | PR:310-311 assert it for an SES refusal only. No test covers a request that fails in the database, where the claim is false (A16) | FAIL (blocking) |
| D30 | 16: sender, French then English, link to the stage | PR:291 `'Last Loop Lépin <compte@last-loop-lepin.borso.fr>'`; `writes the reset in French then English…` api/src/auth/account-email.core.test.ts:8; `link.origin` PR:114 | PASS |
| D31 | 17: recorded in memory without a sender | PR:111 `expect(listRecordedAccountEmails()).toHaveLength(1)` with `ACCOUNT_EMAIL_ADDRESS` deleted | PASS |
| D32 | 17: only the development server shows them | `serves the recorded e-mails nowhere but on the development server` AC:327, `toBe(404)`. The positive half is **structural:** `.get(RECORDED_ACCOUNT_EMAILS_PATH, …)` api/src/main.dev.ts:24; run by hand here, it answered 200 with the e-mail just asked for | PASS |
| D33 | 18: identity, DKIM records, stable Archipel ids | infra/shared/test/unit/shared-stack.test.ts:342, :349, :360; `'ArchipelMailIdentity2FA0E5DC'` | PASS |
| D34 | 19: `ses:SendEmail` on that identity only, on every stage | `names the sender of account e-mails and lets the API send from that identity only, on every stage` cdk/test/stack.test.ts:315; `expect(emailStatements).toEqual([…])` for prod and preview | PASS |
| D35 | 20: Archipel keeps subject, text and link | apps/archipel/api/src/accounts/account-email.core.test.ts:22 and :50, whose assertions the diff does not touch | PASS |
| D36 | Decisions: secret from the production reader and preview clones | cdk/test/stack.test.ts:239 and :450, `arrayContaining(ACCOUNT_TABLE_NAMES)` with the new table | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `chooseNewPassword` → `spendPasswordResetToken` (password-account.repository.ts:158) | Check-then-write | One conditional `DELETE … WHERE identifier AND expires_at > now … RETURNING` decides. Concurrent test PR:233 | PASS |
| E02 | `chooseNewPassword` → `replacePasswordOfAccount` (password-account.repository.ts:175) against a Google takeover | Check-then-write | One conditional `UPDATE … WHERE provider_id = 'credential' AND user_id = … RETURNING` decides. Concurrent test PR:268 | PASS |
| E03 | `requestPasswordReset` → `countPasswordResetRequest` (password-account.repository.ts:218) | Check-then-write | The rule holds: one `INSERT … ON CONFLICT DO UPDATE … RETURNING` on the primary key `email`. No committed test fires reset requests at once; the only concurrent test of the shared `countAttempt` is the sign-in one (password-account.service.test.ts:126). Probe: 6 requests at once gave 5 accepted, 1 `too-many-attempts`, 5 e-mails, one row with `attempt_count` 6. Non-blocking because nothing breaks if it ships | FAIL (non-blocking) |
| E04 | `deleteAccountSessions`, `forgetSignInAttempts` in the same transaction (password-reset.service.ts:52-53) | Check-then-write | Unconditional deletes by key. Nothing is decided from an earlier read | PASS |
| E05 | `sendPasswordResetEmail` → Better Auth inserts in `auth_verification` (account-handling.adapter.ts:177) | Check-then-write | Each request inserts a row under a fresh random token. No uniqueness rule in the spec | PASS |
| E06 | `replacePassword`, `replaceVerifiedPassword`, `countSignInAttempt`, reshaped by the diff | Check-then-write | Same single conditional statements as before; tests password-account.service.test.ts:126 and the rest of the file pass | PASS |
| E07 | `const shared: { client }` (packages/shared/account-handling/ses-account-email.adapter.ts:20) and `const recorder` (recorded-account-email.adapter.ts:19) | Per-process state | A cached SES client holds no rule. The recorder serves only when `ACCOUNT_EMAIL_ADDRESS` is unset, and the stack sets it on every deployed stage | PASS |

## Blocking findings

- A16 — a database failure during `POST /api/auth/password/reset` writes a still-working reset token to the wide event, and the same error goes to Sentry. A failure during `reset-request` writes the e-mail address.
- D29 — no test covers "no token and no e-mail address reaches the event or Sentry" when the request fails in the database. It closes with A16.

## Non-blocking findings

- B03 — VOCABULARY.md:212, the claim-token line moved from **Password credential** to **Password reset link**.
- B04 — api/src/auth/INVARIANTS.md:83, the unknown-e-mail half of the rule is not asserted by the test it names.
- B05 — text-link-styles.ts:1 claims a component blueprint for a class string.
- E03 — no committed test sends reset requests at once.

## Notes

- Should a reset also cancel the other unused links of the account? Two links asked, the newer used, then the older: both answered 200 in a probe. The spec says only that a token works once.
- Can a sign-in with the old password, checked just before the reset commits, open its session just after and outlive it? Read from `signInWithPassword`, not probed. The organiser's reset has the same shape.
- Is the button after a reset meant for a browser signed in to another account? It leads to `/compte`, which then shows that account's menu, not the sign-in form the spec names (read from AccountPage.tsx, not probed).
- Does the time to answer tell a known address from an unknown one? The API waits for SES only when it sends. The spec asks for the same answer and says nothing of time.

## Verdict: FAIL
