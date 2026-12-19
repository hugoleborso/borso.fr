# Technical validation — Runners register, pay and follow the 2027 edition on one site

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: [`../plan/plan.md`](../plan/plan.md)
- Branch: claude/festive-feynman-ga6014
- Base: a73d0b11646dd1d6eb03a4888bbb5a8d11cbf08d
- Run at: 2026-12-11T23:57:37Z
- Round: 2
- Reviewed: c503d7019450cbe41549e106ab3c97bccf0e695e
- Touched workspaces: @borso-app/last-loop-lepin

Round 2 reads `git diff 494acac508cc72c9f90c5c4d99c80f52aba3f76e..HEAD`, six commits. `git rev-list --merges` over that range prints nothing. Two of the commits carry new scope that round 1 never read: the spec amends Q15 so a relay team pays a separate team price the organisers set per edition (`1a27cb336`, `5c5e9d531`). Categories A and D are walked for that amendment and its files. The fix commits also add a behaviour no spec line names: a withdrawal or refund of a runner who has a punch, a passage or a did-not-finish is refused with 409 `runner-has-raced`. It is checked under category E as a write path and raised in Notes as a spec gap. No new assertion is routed to `/visual-validation` beyond the 9 of round 1; 1 use case of the amendment (the relay team price line on the Accueil shotgun card) is routed to /visual-validation; out of scope for this report.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Q15 (amended) | spec amended after the plan; files taken from the diff | plan/plan.md:299 | The plan records the answer (`Answered by the operator: a separate relay team price, set in Admin config per edition (edition_settings.relay_price_cents, a null reads as the bib price)`) but no slice lists files for it | PASS |
| A02 | Q15 | A separate team price, stored per edition | api/src/database/migrations/0009_relay_price.sql:3; api/src/edition/edition-settings.schema.ts:26, 69 | `ALTER TABLE "edition_settings" ADD COLUMN IF NOT EXISTS "relay_price_cents" integer;` `relayPriceCents: integer('relay_price_cents'),` `relayPriceCents: priceCentsSchema,` | PASS |
| A03 | Q15 | Set by the organisers in Admin config | site/src/components/organisms/RegistrationSettingsForm.tsx:137-147; registration-settings-form.core.ts:144 | `id="config-relay-price" label={t('admin.config.relay-price')}`; `relayPriceCents: parseEuroAmount(values.relayPrice),` | PASS |
| A04 | Q15 | The team pays it once, with the team's reference | api/src/registration/registration.core.ts:251-266; domain/amount-due.core.ts:6-10 | `const amountCents = buildAmountDueCents(request.kind, { solo: settings.priceCents, relay: selectRelayPriceCents(settings) });` `reference: request.paymentReference,`; `return priceCentsByKind[kind];` | PASS |
| A05 | Q15 (plan) | An edition saved before the change charges the bib price | api/src/edition/edition-settings.core.ts:80-84 | `return settings.relayPriceCents ?? settings.priceCents;` | PASS |
| A06 | Q15 | The public shotgun card shows the team price for a relay | api/src/edition/edition-settings.core.ts:74; site/src/components/organisms/ShotgunCard.tsx:96-102 | `relayPriceCents: selectRelayPriceCents(settings),`; `listOfferedKinds(settings).flatMap((kind) => listPresent(selectPriceCents(settings, kind)).map(…t(selectPriceLabelKey(kind), …)` | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A21: the `shotgun`, `payment` and `auth` Sentry tags are not set | `6aa23d699` api/src/auth/auth.service.ts:47 `reportTaggedFailure({ name: SIGN_IN_DENIED, tags: { [AUTH_TAG]: reason } });`; registration.service.ts:203-206 `selectShotgunFailure(readRefusalReason(error), isConflictAbort(error))`; admin-registration.service.ts:115 `reportTaggedFailure(buildPaymentRefusal(reason));`. Asserted at auth.controller.test.ts:113 (`{ name: 'GoogleSignInDenied', tags: { auth: 'invalid-token' } }`), registration.controller.test.ts:144-145 (`ShotgunRequestRefused` and `ShotgunCommitConflict`), admin-registration.controller.test.ts:389 (`{ name: 'PaymentMarkRefused', tags: { payment: 'request-withdrawn' } }`) | PASS |
| R02 | B08: mark-paid, withdraw and refund write three tables in separate transactions | `6aa23d699` registration-facts.service.ts:164-174 `return runInOneTransaction(async (executor) => { const before = await findShotgunRequestForUpdate(executor, requestId); … await updateShotgunRequest(executor, before.id, change);`. `createConfirmedRunner(executor, …)` (admin-registration.service.ts:131) and `removeConfirmedRunner(executor, …)` (registration-facts.service.ts:196) now take the caller's executor, so the runner, the bib claim and the request row commit together | PASS |
| R03 | C07: 68 surviving mutants in 25 gated files | `6f4f487c0` C03 below: 27 gated files, 1901 mutants, 0 survived, score 100.00. The run includes every file round 1 named, `live-feed.core.ts`, `google-identity.adapter.ts`, `registration-settings-form.core.ts`, `runner-list.core.ts` and `seat-allocation.core.ts`. New tests pin rank by time before id at seat-allocation.core.test.ts | PASS |
| R04 | E02: two simultaneous "Payé" taps create two runners | `6aa23d699` the request row is read `FOR UPDATE` (registration.repository.ts:252-264), and `request.runnerSlug ?? (await createConfirmedRunner(…)).slug` (admin-registration.service.ts:119-139) reuses the runner the first tap wrote. Test `gives two simultaneous "Payé" taps on one request exactly one runner` (admin-registration.controller.test.ts:172) holds both writes on `shotgun_requests` and asserts `expect(await listRunners(REGISTRATION_EDITION)).toEqual([expect.objectContaining({ slug: 'camille', bib: 1 })]);`, green in this run | PASS |
| R05 | E03: a withdrawal racing a "Payé" tap leaves a withdrawn runner on the roster | `6aa23d699` withdraw and mark-paid both go through `settleRequestInOneTransaction`, and the paid path refuses a withdrawn request at admin-registration.service.ts:126 `const refusal = selectUnpayableRequestRefusal(request);`. Test at admin-registration.controller.test.ts:191 asserts `status: 'withdrawn'` and `expect(await listRunners(REGISTRATION_EDITION)).toEqual([]);`, green in this run | PASS |
| R06 | E06 note, dismissed by `6aa23d699`: "the click sends no seat-won push and rank is recomputed on every read" | Checked. `rg "seat-won" api/src --glob '!*.test.ts'` finds the only send at registration-sweep.service.ts:50, never in the click path (`startHoldingWhenInsideSeats`, registration.service.ts:167-176, writes `holding_since` and a wide-event field only). `getMyRegistration` rebuilds the allocation on each read through `readEditionAllocation` | PASS |
| R07 | Note on `cdk/lib/stack.ts:28-30`, dismissed by `6aa23d699`: "synth refuses without it, because migration 0002 still creates admin_credentials" | Checked. `listUndecidedCredentialTables` (infra/cdk/src/internal/migration-runner/clone-from-schema.utils.ts:82-87) returns a credential table that any migration's SQL creates and that neither list names, and `assertCredentialTablesDecided` (infra/cdk/src/constructs/dsql-schema.ts:103) throws on it. `0002_admin_auth_tables.sql` still creates `admin_credentials`. The kaizen log line of `fix-round1-correctness` records the same throw | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <86 changed .ts/.tsx files>` | exit 0, no output | PASS |
| B02 | knip | `pnpm exec knip --workspace apps/last-loop-lepin` | exit 0; one configuration hint (`cdk/bin/cdk.ts` redundant entry), no unused file or export | PASS |
| B03 | No abbreviations / one-letter locals; names say the result | read the changed source in full | `findShotgunRequestForUpdate`, `findRunnerLockedWithin` return `null` when absent; `hasRunnerAPassage`, `didClaimDeliveryFirst`, `settleRequestInOneTransaction` read as their result; no single-letter local found | PASS |
| B04 | Magic numbers and strings are named | read | Tag names are constants (`SHOTGUN_TAG`, `PAYMENT_REFUSED`, `AUTH_TAG`, `SIGN_IN_DENIED`) at registration.core.ts:150-170 and auth.service.ts:42-43 | PASS |
| B05 | Type assertions only `as const` / `as unknown`; no `any` | `grep -nP '\bany\b'` and `grep -nE ' as [A-Z{]'` on changed source | one `any` in prose of a comment (punch.controller.ts:26); no assertion | PASS |
| B06 | `noUncheckedIndexedAccess` honoured | read | `const row = rows[0]; return row === undefined ? null : toShotgunRequest(row);` (registration.repository.ts:262-263); `return rows[0] ?? null;` (runner.repository.ts:68) | PASS |
| B07 | `useEffect` is a smell | `grep -nE '\buseEffect\('` on changed files | none found | PASS |
| B08 | Standards 04 and 11: a multi-table write is one transaction owned by the service | read registration-facts.service.ts, admin-registration.service.ts, punch.service.ts, passage.service.ts in full | `settleRequestInOneTransaction` (registration-facts.service.ts:164), `recordDidNotFinishOfRunnerInRace` (punch.service.ts:204-214), `recordAdminPassage` (passage.service.ts:56-63) each lock the runner or request and write in one `runInOneTransaction` | PASS |
| B09 | Standard 12: a disable comment states a checkable claim about its line | read the three new `Stryker disable` comments | archive.core.ts:35, station-passage.core.ts:85, runner-list.core.ts:22 each name the mutator and why the mutant is equivalent for that line | PASS |
| B10 | Standard 03: "a derived type is derived … rather than being written out by hand beside the thing it mirrors" | read registration.core.ts in full | `export interface TaggedRefusal { readonly name: string; readonly tags: Readonly<Record<string, string>>; }` at registration.core.ts:145-148 restates `TaggedFailure` (helpers/observability/error-reporting.adapter.ts:66-69) field for field, and `selectShotgunFailure` returns it for a commit conflict, which is not a refusal. Introduced: this branch. Fix size: one file | FAIL (non-blocking) |
| B11 | Standard 01: a definition in `VOCABULARY.md` and a rule in `INVARIANTS.md` are still true; each named test asserts its rule | read `VOCABULARY.md` (Relay team price), `edition/INVARIANTS.md`, `passage/INVARIANTS.md`, `registration/INVARIANTS.md` against the cited tests | "A relay team pays the relay team price, and the bib price while the edition has none" is held by edition-settings.core.test.ts:51 `expect(selectRelayPriceCents(settings)).toBe(4_000);`; each new registration rule cites a test that asserts it (for example :212 `expect(refusalSchema.parse(await withdrawn.json()).error).toBe('runner-has-raced');`) | PASS |
| B12 | Standard 09: an i18n key names the screen and the element | read en.json and fr.json diffs | `admin.config.relay-price`, `shotgun.price.solo`, `shotgun.price.relay`, `registration.errors.runner-has-raced` in both locales | PASS |
| B13 | Standard 10: a test name states the behaviour and the condition | read new test titles | e.g. `keeps the runner and his punch when a refund races a punch of that runner`; `reads no relay team price on a row saved without one` | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin exec vitest run --project core --changed 494acac508cc72c9f90c5c4d99c80f52aba3f76e --coverage --reporter=verbose` | 0. 36 test files, 482 tests passed, including `api/src/registration/registration.core.test.ts`, `api/src/edition/edition-settings.core.test.ts`, `domain/amount-due.core.test.ts`, `site/src/components/organisms/registration-settings-form.core.test.ts`. Coverage 100 % statements, branches (362/362), functions and lines | PASS |
| C02 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:e2e --changed 494acac508cc72c9f90c5c4d99c80f52aba3f76e --reporter=verbose` | 0. 29 test files, 242 tests passed, including `api/src/registration/admin-registration.controller.test.ts`, `api/src/passage/passage.controller.test.ts`, `api/src/edition/edition-settings.repository.test.ts` | PASS |
| C03 | @borso-app/last-loop-lepin | `scripts/mutate-changed.sh 494acac508cc72c9f90c5c4d99c80f52aba3f76e apps/last-loop-lepin` | 0. "Final mutation score of 100.00 is greater than or equal to break threshold 100": 27 files, 1898 killed, 3 timed out (detected), 0 survived, 0 without coverage | PASS |
| C04 | @borso-app/last-loop-lepin | every `*.utils.ts` has a sibling test | the one changed `*.utils.ts`, site/src/lib/device-id.utils.ts, has `device-id.utils.test.ts`, run by C01's core project | PASS |

## D. Test coverage of spec

Rows cover the amendment's claims only. Round 1's rows stand for the rest.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Q15: a relay team is asked its team price, not the bib price | `asks a holding relay team its team price, even before the bib price is set` at api/src/registration/registration.core.test.ts:282: `projectRegistrationView({ ...facts, settings: SETTINGS }).paymentInstructions?.amountCents` `.toBe(10_000);` with `priceCents: 4_000` in `SETTINGS` | PASS |
| D02 | Q15: the team pays once, with the team's reference | registration.controller.test.ts:287-288, back-e2e, a relay click: `expect(code).toBe(created.registration.paymentReference);` `expect(created.registration.paymentInstructions?.amountCents).toBe(10_000);` | PASS |
| D03 | Q15: whatever the team size | `charges a relay team its team price once, whatever its size` at domain/amount-due.core.test.ts:12: `expect(buildAmountDueCents('relay', PRICES)).toBe(10_000);`. **structural:** `buildAmountDueCents` takes no team size (amount-due.core.ts:6-9) | PASS |
| D04 | Q15: set per edition by the organisers, and stored | edition-settings.controller.test.ts:92 `expect(body).toContain('"relayPriceCents":10000');`; edition-settings.repository.test.ts:61 round-trips `relayPriceCents: 10_000`; edition-settings.schema.test.ts:97-99 refuses `undefined, -1, 100_001, 40.5` | PASS |
| D05 | Q15 (plan): an edition saved before has no team price and charges the bib price | `reads no relay team price on a row saved without one` at edition-settings.repository.test.ts:70: `expect((await findEditionSettings('lepin-2027'))?.relayPriceCents).toBeNull();`; `charges a relay team its own price, and the bib price while none is set` at edition-settings.core.test.ts:51: `expect(selectRelayPriceCents(settings)).toBe(4_000);` | PASS |
| D06 | Q15: the admin form reads and validates the team price | registration-settings-form.core.test.ts:93 `expect(buildSettingsFormDefaults(buildSettings({ priceCents: 4_000 })).relayPrice).toBe('40');` and `expect(listInvalidSettingsFields({ ...VALUES, relayPrice: '1001' })).toEqual(['relayPrice']);` | PASS |
| D07 | Q15: the shotgun card reads the team price for a relay | `reads the bib price for a solo runner and the team price for a relay` at shotgun-card.core.test.ts:80: `expect(selectPriceCents(buildSettings(), 'relay')).toBe(10_000);` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `markRegistrationPaid` → `settleRequestInOneTransaction` → `createConfirmedRunner`, `updateShotgunRequest` (admin-registration.service.ts:119-139) | Check-then-write | The decision "no runner yet" is read from the request row taken `FOR UPDATE` (registration.repository.ts:252-261 `.limit(1).for('update');`). On Postgres the second tap waits and re-reads `runnerSlug`; on DSQL the second commit aborts on the same row, the pattern of `docs/knowledge/a-new-delete-turns-every-existence-check-into-a-race.md`. Concurrent test at admin-registration.controller.test.ts:172 | PASS |
| E02 | `withdrawRequest` and `refundRequest` → `releaseRunnerWithin` → `removeConfirmedRunner` (registration-facts.service.ts:187-223) | Check-then-write against a punch, a passage or a did-not-finish | Both the refund and each writer lock the runner row: `await findRunnerLockedWithin(executor, request.editionSlug, request.runnerSlug);` (:192) against punch.service.ts:84, passage.service.ts:57 and punch.service.ts:206-210. Concurrent tests at admin-registration.controller.test.ts:266, :288 and :340 each hold the writer's insert and assert `refunded.status` 409 and the runner kept | PASS |
| E03 | `recordAdminPassage` → `didInsertPassage` (passage.service.ts:56-63) | One passage per runner, loop and station | Held by the `station_passages` primary key through `onConflictDoNothing()` (passage.repository.ts:46-50). Concurrent test `keeps one passage when two organisers record the same passage at once` at passage.controller.test.ts:126 asserts `[201, 409]` and `toHaveLength(1)` (round-1 E09) | PASS |
| E04 | `requestSeat` → `didClaimParticipation` (registration.service.ts) | One place per person per edition | Held by the `edition_participant_claims` primary key (registration.repository.ts:41-51). Concurrent test `refuses the second of two clicks one person sends at once` at registration.controller.test.ts:200 asserts one row (round-1 E10) | PASS |
| E05 | `createConfirmedRunner` → `claimLowestFreeBib` (runner.service.ts:173-206) | Check-then-write on the lowest free bib | Held by the `runner_bib_claims` primary key through `didClaimBib`; a lost claim moves the runner to the next free bib inside the same transaction (`setRunnerBib`, runner.service.ts:186). Bib uniqueness is the key's, not the read's | PASS |
| E06 | `upsertEditionSettings` with `relayPriceCents` (edition-settings.repository.ts:70-80) | Check-then-write | One upsert on the `edition_slug` primary key; no rule depends on a read | PASS |
| E07 | Per-process state | `grep -nE '^(let|const) [a-zA-Z]+ = new (Map|Set)|^let '` on changed api files | none found | PASS |

## Blocking findings

- None.

## Non-blocking findings

- B10: `TaggedRefusal` in registration.core.ts restates `TaggedFailure` from the error-reporting adapter, and calls a commit conflict a refusal.

## Notes

- The refusal `runner-has-raced` (409) is a behaviour no spec line names. An organiser who refunds the money to a runner who was punched once, or recorded as did-not-finish, now sees "This bib already has a punch or a station passage. An organiser must first fix the race in the Corrections tab." and cannot record the refund until the race is corrected. It follows from keeping punches off deleted runners. Should the spec say what a refund of a runner who has raced does?
- On Aurora DSQL, a refund racing a punch, or two "Payé" taps at once, ends with one transaction aborted at commit (`40001`). No retry wraps `settleRequestInOneTransaction` or `recordPunchUnlessLoopTaken`, so the loser answers 500 rather than 409. Data stays right. Does the organiser screen retry a 500 on "Payé", or should these paths retry the conflict as the shotgun click does?
- A did-not-finish on a runner also blocks a refund, and `seedManualDidNotFinish` now requires the runner to exist (punch.service.ts:293-295). Is any seed or archive import that records a did-not-finish before its runner affected?

## Verdict: PASS
