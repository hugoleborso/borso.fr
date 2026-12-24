# Technical validation — Every Last Loop screen fits the screen it opens on

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (passed as `none`)
- Branch: claude/serene-ptolemy-trx06m
- Base: c4cc8aecfe236cc77d27e6589c14425004a50d9c
- Run at: 2026-12-23T09:31:00Z
- Round: 1
- Reviewed: b20c6295082d30b79a50aca01a28c57b59a958c1
- Touched workspaces: @borso-app/last-loop-lepin, @borso/shared, @borso-app/archipel (api, the callers of the shared mail sender only)

This report reads what the branch wrote since the base: the commits up to `223c5bc00`, and the resolutions of the merge `b20c62950`, read with `git show --remerge-diff` and with `git diff origin/main HEAD`. Code that main brought unchanged is not graded, except where the merge made it contradict a rule this branch had already applied. The forgotten password screens are held by [`../../forgotten-password/spec/spec.md`](../../forgotten-password/spec/spec.md), named FP below, because the spec of this branch does not name them.

3 use cases routed to /visual-validation; out of scope for this report: the height of the sign-in panel with the new link "Mot de passe oublié ?", the screen that asks for the link, and the screen that chooses the new password, at both sizes.

`A/` is `apps/last-loop-lepin/api/src/`, `S/` is `apps/last-loop-lepin/site/src/`, `P/` is `packages/shared/account-handling/`. "Probe" means the code was changed to break the claim, the tests were run, and the file was restored.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Names | The receipt keeps one size, and so do the runners of the relay sheet | spec only, commit `223c5bc00` | "The receipt keeps one size, because its rows are 15 px already, and so do the runners offered in the relay sheet, which are a list." It answers the two open notes of the 08:30 report and matches the code | PASS |
| A02 | 15 | With a registration, two tabs, "Inscription" and "Compte" | S/routes/AccountPage.tsx | `<Show when={hasRegistration}>` draws `TabStrip` with `ACCOUNT_TABS`, then `{{ registration: summary, account: menu }[selectedTab]}`. The merge kept it whole inside `AccountOverview` | PASS |
| A03 | FP 4 | The link opens the new password form alone, signed in or not | S/routes/AccountPage.tsx | `<Show when={resetToken === null}><AccountOverview /></Show>`, so no account query runs behind the form | PASS |
| A04 | FP, defect fixed on the way | After a sign-out, the sign-in form shows alone | S/routes/AccountPage.tsx | `isSignedIn &&` guards both `hasRegistration` and the summary. A temporary test that signs out from the "Compte" tab of a confirmed runner passed | PASS |
| A05 | 1, 9 | The header link and the default link keep their looks, and the new text button takes the default one | S/components/atoms/text-link-styles.ts:7-10 | `default: … text-[12px] uppercase`, `header: … text-[11px]`, both on one base with `min-h-11`. Same classes as before the merge | PASS |
| A06 | FP 3 | The screen says the link left if an account exists, that it works for one hour, and to look in the spam folder | S/i18n/fr.json, S/i18n/en.json, `account.forgotten-password.sent` | Input: a French reader asks for a link. Result: "le lien est parti pour une heure", which reads as a link that left for an hour, and never says it works for one hour. The former text said "Il marche pendant une heure". English says "the link left and lasts an hour". "Si ce compte existe, un lien valable une heure est parti. Vois tes indésirables." would say the three facts in 80 characters | FAIL (non-blocking) |
| A07 | FP 15, FP 20 | Both applications send through the shared adapter, each measured in its own wide event | P/ses-account-email.adapter.ts:51-61, A/auth/account-email.setup.ts, apps/archipel/api/src/accounts/account-email.setup.ts | `deliverThroughSes(sender, measureOutboundCall)` in both. The parameter is required, so a caller that forgets it does not compile. A refusal is still caught outside the measure and answered as `refused` | PASS |
| A08 | FP 15 | A request that fails in the database leaves no token and no address in the event | A/helpers/observability/wide-event.core.ts:96-121 | `failedQuery: describeFailedQuery(thrown)?.message`, which holds the statement with its placeholders and the named facts of the driver, never `detail`, `where` or the parameters | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 118 changed `.ts`, `.tsx` and `.js` files of last-loop-lepin, packages/shared, archipel/api and lint-rules | exit 0 | PASS |
| B02 | No `any`, no type assertion | `grep -nP` on the same files, archipel apart | only the word "any" in test titles and `expect.any`, and `import * as` | PASS |
| B03 | Types | `typecheck` of last-loop-lepin, shared and archipel | exit 0, three times | PASS |
| B04 | "`reviewer` checks that no wide-event field can identify a person or open a door" (docs/standards/04-backend-architecture.md:281) | The standard sends to ADR-2026-11-11T1318 for the apps that carry no identity, and that ADR says last-loop-lepin is one: "They carry no identity field" | `addWideEventFields({ 'auth.password_reset_account': resetAccountId });` at A/auth/password-reset.service.ts:64. Failing case: a runner chooses a new password through a link → the wide event holds `"auth.password_reset_account":"9890a6bc-b5b1-4337-90cb-99c31675dc44"` (read in the output of the e2e run), the id of that runner's account. Commit `8311f3d81` of this branch says "last-loop-lepin's events no longer carry an account id", and removed the same field from `resetPassword`, now `'auth.is_password_reset': true` at A/auth/password-account.service.ts:181. The merge brought it back. Introduced: main (`864541b3b`), made false against the branch's own rule by the merge. Fix size: one line | FAIL (blocking) |
| B05 | Documents still true | docs/standards/04-backend-architecture.md, *One wide event per unit of work* | "The error keeps its class, its code and its stack frames, never its message." The event of last-loop-lepin now also keeps `error.failed_query`, which no document names, so a reader of the standard does not know to filter on it. Introduced: this branch. Fix size: one line | FAIL (non-blocking) |
| B06 | Standards checklist, the rest | Each non-test file the merge resolved or the branch changed, read in full | No other finding. `MeasureOutboundCall` keeps the shared module free of any import from an app, and `text-link-styles.ts` is one lookup record | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin exec vitest run --project core --changed c4cc8aecfe236cc77d27e6589c14425004a50d9c --coverage --reporter=verbose --maxWorkers=1` | 0. 31 files, coverage 100 %. Ran, among others: screens-fit, AccountPage, failed-query.core, wide-event.core, wide-event.adapter, sign-in-errors.core, i18n-parity.core | PASS |
| C02 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:e2e --changed c4cc8aecfe236cc77d27e6589c14425004a50d9c --reporter=verbose --maxWorkers=1` | 0. 41 files, 409 tests. Ran, among others: password-reset.service, password-reset-failure, auth.controller, registration-facts.service, wide-event.middleware | PASS |
| C03 | @borso/shared | `pnpm --filter @borso/shared exec vitest run --changed c4cc8aecfe236cc77d27e6589c14425004a50d9c --reporter=verbose --maxWorkers=1` | 0. 5 files, 39 tests, ses-account-email.adapter included | PASS |
| C04 | @borso-app/archipel | The tests of the caller only: `test:e2e api/src/accounts` and `vitest run --project core api/src/accounts api/src/helpers` | 0 and 0. 29 and 180 tests | PASS |
| C05 | @borso-app/last-loop-lepin | `scripts/mutate-changed.sh c4cc8aecfe236cc77d27e6589c14425004a50d9c` on failed-query.core.ts, wide-event.core.ts and database-span.core.ts | 1. 2 survivors, score 99.24 under the threshold of 100, the same two on a run from an empty incremental file. Both are in A/helpers/observability/failed-query.core.ts: line 16, `FAILED_QUERY_TYPE = 'FailedQuery'` → `""`, and line 17, `DRIVER_ERROR_NAME = 'PostgresError'` → `""`. The file differs from `origin/main`, so the mutation job of the pull request grades it too. See the first note for the cause | FAIL (blocking) |
| C06 | @borso/shared | The same script on ses-account-email.adapter.ts, account-email.core.ts and account-handling.core.ts | 116 mutants killed, 0 survived | PASS |
| C07 | all three | Each `*.utils.ts` has a sibling test | none missing (`find`) | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Names. R02 of the 08:30 report, the chosen place is written smaller past 40 characters | `'5. writes a name of more than 40 characters smaller on the chosen place'` at S/screens-fit.test.tsx:568. Probe on `Select`: red, that test | PASS |
| D02 | Names. R02, the position line | The same test, `'the position line'` at S/screens-fit.test.tsx:580. Probe on `StationTimeline`: red, that test | PASS |
| D03 | Names. R02, the last punch beside the keys | `'20. writes a name of more than 40 characters smaller on the last punch beside the keys'` at S/screens-fit.test.tsx:1195; `expect(await readNameClass(LONGER_NAME)).toContain('font-display')`. Probe on `PunchPanel`: red, that test | PASS |
| D04 | 26. D13 of the 08:30 report, the photo field asks in the language of the reader and shows the whole name | `'21. empties the photo field once the runner it was sent with is added'` at S/screens-fit.test.tsx:1264; `expect(screen.getByText(french.common['choose-file'])).toBeDefined()` and `expect(screen.getByText('chloe.png').className).toContain('break-words')`. Probes on `chosenFile` and on `chooseLabel`: red each | PASS |
| D05 | 15. Two tabs with a registration | `'15. splits the account of a registered runner in two tabs'` at S/screens-fit.test.tsx:1026; `expect(screen.queryByTestId('paid-ticket')).toBeNull()` after the tap on "Compte" | PASS |
| D06 | FP 4. The new password form alone | `'shows only the new password form behind the link, even to a signed-in account'` at S/routes/AccountPage.test.tsx:162; `expect(screen.getAllByRole('button')).toHaveLength(1)`. Probe that also draws the account: 3 red | PASS |
| D07 | FP. The sign-in form alone after a sign-out | `'shows the sign-in form alone after a sign-out, without the registration of the account that left'` at S/routes/AccountPage.test.tsx:201; `expect(screen.queryByText(NO_REGISTRATION)).toBeNull()`. Probe on `isSignedIn` of the summary: red | PASS |
| D08 | FP 3. The three facts of the sentence | `'says the link left if an account exists, for how long it works, and to look in the spam folder'` at S/routes/AccountPage.test.tsx:141; `expect(message).toContain('une heure')`. It holds the words, not the meaning A06 questions | PASS |
| D09 | FP 15. The event of a failed query keeps the statement and the code, and no value | `'reports $failure with the statement and the driver code, and no value of the runner'` in A/auth/password-reset-failure.test.ts; `for (const fact of facts) expect(record).toContain(fact)`, `expect(record).not.toContain(secret)`, on four failures | PASS |
| D10 | FP 15. The field `error.failed_query` itself | `'records a failed query by the code of its driver and no parameter, whatever threw it'` at A/helpers/observability/wide-event.adapter.test.ts:112; `'error.failed_query': 'PostgresError code=23505 table_name=rows, in: select $1'` | PASS |
| D11 | FP 20. The send is measured, once, under the name `ses` | `describe('deliverThroughSes')` in P/ses-account-email.adapter.test.ts; `expect(measured).toEqual(['ses'])` | PASS |
| D12 | Commit `50de1b184`. A slug the client typed stays out of the event until it matched an edition | Held for the waiver only: `'keeps an edition the client typed out of the event when it matches none'` at A/registration/registration-facts.service.test.ts:72. Failing case: `getEdition` adds the slug again before its check, and `followRunner` adds `target.editionSlug` again → the event of `GET /api/editions/ada-lovelace` holds that text, and the 85 tests of the edition, notifications, ranking and app files pass (probe). The code is right today | FAIL (non-blocking) |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `requestPasswordReset` → `countPasswordResetRequest` (A/auth/password-account.repository.ts:231) | Check-then-write | One `insert … onConflictDoUpdate … returning({ attemptCount })` keyed on the e-mail decides. `'lets at most 5 of 6 requests for one email sent at once leave'` at A/auth/password-reset.service.test.ts:160, with `Promise.all` | PASS |
| E02 | `chooseNewPassword` → `spendPasswordResetLinks` (A/auth/password-account.repository.ts:158) | Check-then-write | One `delete … returning` spends the link, inside the transaction that writes the password. `'changes the password once out of two resets sent at once with one link'` at A/auth/password-reset.service.test.ts:253, and with two links at :311 | PASS |
| E03 | `createRunner` (A/runner/runner.service.ts:62), event fields only | Check-then-write | `onConflictDoNothing({ target: [runnersTable.editionSlug, runnersTable.slug] })`, a lost claim being the refusal. Concurrent tests at A/runner/runner.service.test.ts:78 and :99 | PASS |
| E04 | `acceptWaiver` (A/registration/waiver.service.ts:23), event fields only | Check-then-write | The claim read first only decides who may sign. The write is one `onConflictDoUpdate` on the edition and the account (A/registration/registration.repository.ts:199), so signing twice leaves one row | PASS |
| E05 | `followRunner`, `unfollowRunner` (A/notifications/notifications.service.ts:128), event fields only | Check-then-write | No decision is read first. `insert(followsTable).values(follow).onConflictDoNothing()` and a keyed `delete` | PASS |
| E06 | `shared.client` (P/ses-account-email.adapter.ts:26) | Per-process state | It holds an SES client, not a rule, so two instances with a client each behave the same | PASS |

## Blocking findings

- B04 — The event of a password reset by link carries the runner's account id, which this branch removed everywhere else in last-loop-lepin and which the ADR forbids there. Fix size: one line, `'auth.is_password_reset': true` as its neighbour does.
- C05 — Two mutants survive in `failed-query.core.ts`, so the mutation job of the pull request will fail. Fix size: one test line, and one constant to move.

## Non-blocking findings

- A06 — The French sentence after a reset request no longer says that the link works for one hour.
- B05 — The standard on wide events does not name the new field `error.failed_query`.
- D12 — Nothing but the waiver test holds that a slug the client typed stays out of the event.

## Notes

- C05, the cause. The core tests do assert both values: changing each constant by hand turned 5 tests and 1 test red. `wide-event.adapter.test.ts` imports its module again inside each test, so Stryker credits the two constants to that test alone, as `docs/knowledge/how-a-mutation-survivor-hides.md` describes under "A test that re-imports a module turns its constants into live mutants". On main that test asserted `'error.type': 'FailedQuery'` and the description of a bare driver error. The resolution dropped both assertions.
- C05, what was tried. Adding `'error.failed_query': 'PostgresError code=23505 table_name=rows'` to the second expected event of A/helpers/observability/wide-event.adapter.test.ts killed the mutant of line 17 (measured). It also restores the only check that a bare driver error is described in the event. The mutant of line 16 stays, because the wide event no longer reads the type. The knowledge entry's remedy is to move that constant beside the function that reads it, here `redactFailedQuery`, in a module the wide event does not import (not tried).
- The spec is incomplete: it names no screen of the forgotten password, though behaviour 9 says each form of the sign-in panel fits. The sign-in form gains a link at least 44 px high. The last visual report, of 07:59, predates the merge. Do the sign-in panel, the link request and the new password form still fit at 375 x 667 on `/compte`, `/shotgun` and `/e/<code>`?
- `auth.password_reset_known` was added by the merge and no test reads it. It names nobody, and nothing breaks without it.

## Verdict: FAIL
