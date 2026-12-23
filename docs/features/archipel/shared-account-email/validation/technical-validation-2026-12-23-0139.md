# Technical validation — Archipel sends its account e-mails through the shared package

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1)
- Branch: claude/gracious-hamilton-oxawpy
- Base: 6c7d6de64eb357c4be376ec0bd4b662210543267
- Run at: 2026-12-23T01:48:06Z
- Round: 1
- Reviewed: c52168a5b4e832b8b6d5d9c415cc5faa9da622c1
- Touched workspaces: @borso-app/archipel, @borso/shared, @borso/shared-infra (this spec); @borso-app/last-loop-lepin (tests only, see below)

0 use cases routed to /visual-validation; out of scope for this report.

**Scope.** The diff from the base carries two specs. This report reviews the files the move touches: `apps/archipel/`, `packages/shared/` and `infra/shared/`. The files under `apps/last-loop-lepin/` belong to `docs/features/last-loop-lepin/forgotten-password/spec/spec.md` and were **not** read against the standards here. Its four reports hold them, the last being [`technical-validation-2026-12-23-0134.md`](../../../last-loop-lepin/forgotten-password/validation/technical-validation-2026-12-23-0134.md), which reviewed `31b88dd8a`. No code changed between that commit and HEAD, only documents (`git diff --stat`). Their tests were run again.

Numbers in *Spec ref* are the spec's own Behaviours numbers. `accounts/` is `apps/archipel/api/src/accounts/`, and `shared/` is `packages/shared/account-handling/`.

Both blocking findings are missing tests. The behaviour they cover is correct today, as A04 and A05 show on a running server.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 1 | Subject, text and links kept, character for character | accounts/account-email.core.ts:62, shared/account-email.core.ts:50 | `return layOutAccountEmail({ appName: APP_NAME, …, words: WORDS_BY_KIND[email.kind] })`. The base's `composeAccountEmail` and this one were run side by side on 2 kinds, 3 names and 2 origins, with a token needing URL escapes: 12 of 12 messages identical | PASS |
| A02 | 2 | Same sender, received by SES unchanged | apps/archipel/cdk/lib/stack.ts:27 (not in the diff), shared/ses-account-email.adapter.ts:29 | `` `Archipel <compte@${ACCOUNT_EMAIL_DOMAIN}>` ``; `FromEmailAddress: encodeSenderName(sender)`, which returns an ASCII name as it is | PASS |
| A03 | 2 | Only a sender name outside ASCII is encoded | shared/account-email.core.ts:39 | `/^[^<]*[^<\p{ASCII}][^<]*(?= <)/u` needs a non-ASCII character before ` <` | PASS |
| A04 | 3 | A refusal has the same effect on a sign-up and on a reset request | accounts/account-email.setup.ts:31, accounts/accounts.service.ts:184 and :251 (service not in the diff) | `if (holder !== undefined) holder.outcome = outcome;`. On the development server with refusals on, the sign-up answered `isGuest: true` and `emailDelivery: "refused"`, and the reset request answered 200 `{"emailDelivery":"refused"}` | PASS |
| A05 | 4 | The wide event keeps its three fields and their values | shared/account-email.core.ts:65, accounts/account-email.setup.ts:29 | `addWideEventFields(describeAccountEmailOutcome(email.kind, outcome));`. The server log of the same run held `"account.email_kind":"password-reset"`, `"account.email_message_id":"recorded-2"` and `"account.email_refused":"MessageRejected"` | PASS |
| A06 | 5 | The development server records, lists and refuses on demand | apps/archipel/api/src/main.dev.ts:86 | `.get(RECORDED_ACCOUNT_EMAILS_PATH, …listRecordedAccountEmails())`, `.post(ACCOUNT_EMAIL_REFUSAL_PATH, …)`. Run here: the list held the sign-up e-mail, POST turned refusals on, DELETE cleared both | PASS |
| A07 | 6 | Archipel's identity and DNS records unchanged, same logical ids | infra/shared/lib/shared-stack.ts:225 | `` new EmailIdentity(this, `${idPrefix}Identity`, …) `` with prefix `ArchipelMail`. The template snapshot diff is 96 added lines, all `LastLoopLepinMail*`, and removes or edits none | PASS |
| A08 | Decision | Words stay in the app; layout, outcome description and two deliveries are shared | accounts/account-email.core.ts:20, packages/shared/package.json:16 | `WORDS_BY_KIND` stays in Archipel; the three exports `account-email`, `ses-account-email` and `recorded-account-email` are new. `check-shared-package-admission.ts` exits 0 | PASS |
| A09 | Out of scope | No change to Archipel's screens, routes or limits | `apps/archipel/` file list of the diff | Six files: the e-mail core, its test, its setup, the controller test, `main.dev.ts` and `package.json`, plus the two delivery adapters and their tests moved out. In `main.dev.ts` and the controller test only the import path moved | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 13 changed `.ts` files in scope | exit 0, no output | PASS |
| B02 | No `any`, assertions limited to `as const` and `as unknown` | `grep -nP` on the same source files | only prose and an import alias match | PASS |
| B03 | Standards checklist, every `reviewer` bullet | `accounts/account-email.core.ts`, `accounts/account-email.setup.ts`, `main.dev.ts`, `shared-stack.ts` and the three shared modules read in full | no finding | PASS |
| B04 | Types | `typecheck` of `@borso-app/archipel`, `@borso/shared`, `@borso/shared-infra` | exit 0 each | PASS |

## C. Tests pass

`<base>` is `6c7d6de64eb357c4be376ec0bd4b662210543267`.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/archipel | `test:core --changed <base> --coverage --reporter=verbose`; ran `account-email.core.test.ts` and `account-handling.adapter.test.ts`, 14 tests, 100% coverage | 0 | PASS |
| C02 | @borso-app/archipel | `test:e2e --changed <base> --reporter=verbose`; 10 files, 137 tests, `accounts.controller.test.ts` among them | 0 | PASS |
| C03 | @borso-app/archipel | `vitest run --project core`, whole, because the lockfile moved; 292 files, 2989 tests | 0 | PASS |
| C04 | @borso/shared | `vitest run --changed <base> --reporter=verbose`; the 3 account e-mail test files, 16 tests | 0 | PASS |
| C05 | @borso/shared-infra | `vitest run --changed <base> --reporter=verbose`; `shared-stack.test.ts`, 46 tests | 0 | PASS |
| C06 | archipel, shared | `scripts/mutate-changed.sh <base> packages/shared apps/archipel`; 12 and 58 mutants killed, 0 survived | 0 | PASS |
| C07 | @borso-app/last-loop-lepin | `test:core --changed` 28 files, 310 tests; `test:e2e --changed` 37 files, 388 tests; whole core 144 files, 1754 tests | 0 | PASS |
| C08 | archipel, shared, infra/shared | every `*.utils.ts` has a sibling test | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 1: confirmation e-mail kept | `writes the verification in French then English, to the address it names` accounts/account-email.core.test.ts:22; `expect(message.text).toBe([...].join('\n'))` on the whole text. The diff does not touch it | PASS |
| D02 | 1: reset e-mail kept | `writes the reset with its own words and link` accounts/account-email.core.test.ts:50; subject by `toBe`, each sentence and `/account?reset=t2` by `toContain`. The order of the lines is held by `layOutAccountEmail` shared/account-email.core.test.ts:10, `toEqual` on the whole message | PASS |
| D03 | 2: the sender is `Archipel <compte@archipel.borso.fr>` | apps/archipel/cdk/test/stack.test.ts:216, `ACCOUNT_EMAIL_SENDER: 'Archipel <compte@archipel.borso.fr>'` | PASS |
| D04 | 2: SES receives it unchanged | `leaves an ASCII name and a bare address as they are` shared/account-email.core.test.ts:63, `.toBe('Archipel <compte@example.org>')`; and shared/ses-account-email.adapter.test.ts:56, `FromEmailAddress: SENDER` | PASS |
| D05 | 2: only a name outside ASCII is encoded | `hands SES a sender name outside ASCII encoded, since SES refuses it raw` shared/ses-account-email.adapter.test.ts:67, `.toBe('=?UTF-8?B?TMOpcGlu?= <compte@example.org>')` | PASS |
| D06 | 3: a refused e-mail on a sign-up | `keeps the player a guest with their seats when the sign-up e-mail cannot be sent, and says so` accounts/accounts.controller.test.ts:204; `expect(signedUp.emailDelivery).toBe('refused')` :209 | PASS |
| D07 | 3: a refused e-mail on a reset request | None. **Failing case:** Ada has an account, SES refuses, and `POST /api/accounts/password-reset/request` must answer `{"emailDelivery":"refused"}`. With `askForPasswordReset` changed to answer `sent` for a refusal, the whole e2e suite still passes (147 tests, probe reverted). The controller test covers `sent` and `none` only. The gap predates the branch; the spec now claims the behaviour | FAIL (blocking) |
| D08 | 4: names and values of the fields | `names the message SES accepted` shared/account-email.core.test.ts:74 and `names the reason SES refused` :80, `toEqual` on the full record | PASS |
| D09 | 4: Archipel's wide event carries them | None. **Failing case:** a sign-up on Archipel must write `account.email_kind` and `account.email_message_id` in its wide event. With the `addWideEventFields(...)` call deleted from accounts/account-email.setup.ts:29, the whole core suite (2989 tests) and e2e suite (147 tests) still pass (probe reverted). `password-reset.service.test.ts:372` and `:386` assert it for Last Loop Lépin only. The gap predates the branch; the spec now claims the behaviour | FAIL (blocking) |
| D10 | 5: records and lists | `keeps every message it is given and answers it as sent` shared/recorded-account-email.adapter.test.ts:17, `toEqual([MESSAGE])`. The routes are **structural:** `.get(RECORDED_ACCOUNT_EMAILS_PATH, …)` apps/archipel/api/src/main.dev.ts:87, run by hand in A06 | PASS |
| D11 | 5: refuses the next ones on demand | `answers a refusal once told to, as SES does in its sandbox` shared/recorded-account-email.adapter.test.ts:22, `reason: 'MessageRejected'`. The route is **structural:** `.post(ACCOUNT_EMAIL_REFUSAL_PATH, …)` main.dev.ts:88, run by hand in A06 | PASS |
| D12 | 6: identity, records and logical ids kept | `keeps the logical ids of the Archipel identity and records, so CloudFormation replaces nothing` infra/shared/test/unit/shared-stack.test.ts:349, `'ArchipelMailIdentity2FA0E5DC'` and three `ArchipelMailDkim*` ids; the template snapshot holds their properties | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Database writes of the move | Check-then-write | `grep -nE "insert\(\|update\(\|delete\(\|onConflict\|transaction\("` on the e-mail modules of `accounts/` and `shared/` finds none, and no Archipel service, repository or controller is in the diff. The writes of Last Loop Lépin are in category E of its own report | PASS |
| E02 | `const shared: { client: SESv2Client \| null }` shared/ses-account-email.adapter.ts:20 | Per-process state | An SES client reused by one instance. It holds no rule, and the base had the same as `let sharedClient` | PASS |
| E03 | `const recorder` shared/recorded-account-email.adapter.ts:19 | Per-process state | Moved unchanged. Reached only when `ACCOUNT_EMAIL_SENDER` is unset (accounts/account-email.setup.ts:22), and the stack sets it on every deployed stage (cdk/lib/stack.ts:73) | PASS |
| E04 | `const openHolders = new AsyncLocalStorage` accounts/account-email.setup.ts:18 | Per-process state | One holder per request, `openHolders.run(holder, work)`. Unchanged by the diff | PASS |

## Blocking findings

- D07 — no test covers a refused e-mail on an Archipel password reset request. The recorder's `refuseNextAccountEmails` is already imported in `accounts.controller.test.ts`.
- D09 — no test covers the account e-mail fields in Archipel's wide event.

## Non-blocking findings

None.

## Notes

- The *Files* line of `docs/adr/2026-12-20T1001-archipel-account-email-goes-through-ses.md:99` names `apps/archipel/api/src/accounts/account-email.adapter.ts`, a file that already did not exist at the base. Should it name the shared module now?

## Verdict: FAIL
