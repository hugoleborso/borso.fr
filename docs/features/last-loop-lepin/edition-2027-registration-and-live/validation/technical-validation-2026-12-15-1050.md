# Technical validation — Runners register, pay and follow the 2027 edition on one site

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: [`../plan/plan.md`](../plan/plan.md)
- Branch: claude/festive-feynman-ga6014
- Base: d2a68f571a60c60ea27624c722c2f4466b76e5f8 (the `Reviewed:` SHA of the previous report)
- Run at: 2026-12-15T10:59:53Z
- Round: 2
- Reviewed: 62d02d08a021b6c78ad8834b24190ab938eef5c9
- Touched workspaces: @borso-app/last-loop-lepin

Scope: `git diff d2a68f571..62d02d08a`, with the validation reports and the kaizen log skipped. No merge commit is in the range (`git rev-list --merges` printed nothing). The previous report reads `Round: 2` itself, so this is the third review of the branch. It is still graded as round 2.

The fix commits carry new scope that no earlier round read, so categories A and D were walked for it:

- Spec row 28 and its new Edge case, "a runner whose place ended may click again, signed in or not", with `former-place.service.ts` and `payment-reference.service.ts`.
- The amended plan's site items. These are the click panel's kind, expired status and countdown, the refusal under "Virement envoyé", and the admin confirmation for an unclaimed click.
- The sweep losing withdrawn unclaimed clicks.
- The Google client id in `cdk.json`, with no behaviour to check.
- The PNG icons, which are routed to /visual-validation.

The plan was amended in the same commit as the code (`plan.md` steps 3 and 4, "Clicking again", "Sweep", "Site"), so the plan rows below quote it.

0 use cases in this round's scope are routed to /visual-validation, apart from the icons; out of scope for this report. The site half of row 28 (the click form shown again once a place ended) is held by a core test (D06).

Probes: seven red probes were run on the back-e2e Postgres. Each one was restored with `git checkout HEAD -- <path>`, and the probe test file was deleted. `git status --short` prints nothing. Their results are quoted where used.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Row 28; Edge "may click again" | A place that expired, was withdrawn or was refunded has ended, and gives way to a new click | apps/last-loop-lepin/api/src/registration/shotgun-claim.core.ts:105, 113 | `new Set(['expired', 'withdrawn', 'refunded'])` / `if (isPlaceEnded(held.status)) return true;` | PASS |
| A02 | Row 28, signed in | A signed-in click of an account whose place ended takes a new place, and a live place or a bib still answers `already-registered` | apps/last-loop-lepin/api/src/registration/former-place.service.ts:75-78; shotgun-request.service.ts:136 | `if (!isPlaceEnded(getAllocation(allocation, held.request.id).status)) { throw refuseRegistration('already-registered');` / `refuseOnRace(await didMoveParticipantClaim(executor, claim, held.request.id));` | PASS |
| A03 | Row 28 | The new click ranks from its own time | shotgun-request.service.ts:143-144 | `const request = buildShotgunRequest(requestId, owner, input, claim.teamId, reference, now);` is a new row with `requestedAt = now`, never the old row reused | PASS |
| A04 | Row 28 | The new click keeps the account's payment reference | payment-reference.service.ts:66-77; shotgun-claim.core.ts:130-131 | `if (former === null \|\| isFormerShared \|\| former.accountId !== accountId) return null; return former.paymentReference;` / `await movePaymentReferenceWithin(executor, kept, choice.requestId);`. **Measured** (probe): a paid then refunded place, clicked again, gives the new place `3L-S5P5`, the refunded row's own reference | PASS |
| A05 | Plan step 3, "A paid or refunded place stays for its money history" | A dropped ended place is deleted only when it was never paid and never refunded | apps/last-loop-lepin/api/src/registration/shotgun-claim.repository.ts:100-106 | `eq(shotgunRequestsTable.accountId, accountId), isNull(shotgunRequestsTable.paidAt), or(isNotNull(shotgunRequestsTable.withdrawnAt), isNotNull(shotgunRequestsTable.expiredAt)),`. No `isNull(refundedAt)`. **Measured** (probe). Camille clicks signed in. The 72 h deadline passes and the sweep expires the seat. The organiser posts `/api/admin/registrations/:id/refunded`, which answers `200`; this is the flow `admin-registration.controller.test.ts:216` names "lets the organiser refund it", for a late transfer. Camille signs in again and clicks: `201`. `shotgun_requests` then holds only the new row. The refunded row, with `refunded_at = 2027-01-20T12:00:01Z`, is deleted, so the organiser list no longer shows that the transfer was refunded. Introduced: this branch; Fix size: one line (`isNull(shotgunRequestsTable.refundedAt)`) | FAIL (blocking) |
| A06 | Plan step 3 | A dropped live place keeps no team and no reference, unless another runner's claim points at it | former-place.service.ts:49-57 | `if (await hasParticipantClaimOn(executor, former.request.id)) return;` / `teamId: null, paymentReference: null,` / `await dropTeamOfWithin(executor, former.request);`. See E04 for a join that commits between the check and the delete | PASS |
| A07 | Plan "Sweep" | The sweep also loses a withdrawn unclaimed click, and the delete is conditional on no account only | apps/last-loop-lepin/domain/seat-allocation.core.ts:193; shotgun-claim.repository.ts:64 | `new Set(['holding', 'waitlisted', 'withdrawn'])` / `.where(and(eq(shotgunRequestsTable.id, id), isNull(shotgunRequestsTable.accountId)))` | PASS |
| A08 | Plan "Site" | A lookup forgets only the clicks it sent that the server left out, and keeps a click another tab stored meanwhile | apps/last-loop-lepin/site/src/lib/unclaimed-request.utils.ts:66-72; site/src/lib/queries/unclaimed-request.queries.ts:20-38 | `readEveryUnclaimedRequest(storage).flatMap((stored) => { if (!sent.has(stored.requestId)) return [stored]; return listPresent(answered.get(stored.requestId));` reads the storage again at write time / `.slice(0, MAXIMUM_CLICKS_PER_LOOKUP)` | PASS |
| A09 | Plan "Site" | Signed in with a place that ended, the page shows the click again; a live place or a bib hides it | apps/last-loop-lepin/site/src/components/organisms/shotgun-card.core.ts:219-227 | `return registrationStatus === null \|\| selectRegistrationStep(registrationStatus) === 'closed';`, where `expired`, `withdrawn` and `refunded` map to `'closed'` (registration-status.core.ts:22-24) | PASS |
| A10 | Plan "Site" | Each click panel names its kind. A withdrawn click shows no countdown and no sign-in, and a click past its deadline shows "Expiré". Only claimable clicks are claimed | apps/last-loop-lepin/site/src/components/organisms/UnclaimedRequestPanel.tsx:42-73; site/src/lib/unclaimed-request.utils.ts:97-112; routes/ShotgunPage.tsx:57, 119 | `value={t(selectKindLabelKey(unclaimedRequest.kind))}` / `<Show when={isClaimable(unclaimedRequest, nowMs)}>` / `return unclaimedRequest.status !== 'withdrawn' && isClaimOpen(unclaimedRequest, nowMs);` / `claim.mutate({ editionSlug, unclaimedRequests: claimableRequests });` | PASS |
| A11 | Plan "Site" | A refused "Virement envoyé" shows its refusal under the button, with "Mes infos coureur" when the runner details are the cause | apps/last-loop-lepin/site/src/routes/PaymentPage.tsx:105-124; registration-status.core.ts:156-163 | `setDeclareFailure(selectRegistrationErrorKey(error));` / `<Show when={isRunnerProfileRefusal(key)}>` / `'registration.error.profile-incomplete', 'registration.error.licence-required',` | PASS |
| A12 | Plan "Site" | The admin confirmation for an unclaimed click reads "Retirer ce clic sans compte ?" | site/src/components/organisms/registrations-panel.core.ts:96-103; site/src/i18n/fr.json:347 | `return row.displayName === '' ? 'admin.registrations.confirm-unclaimed' : 'admin.registrations.confirm';` / `"confirm-unclaimed": "{{action}} ce clic sans compte ?"` | PASS |
| A13 | Plan "Site" | The panel counts down to the claim deadline the server holds | shotgun-claim.core.ts:207 | `claimDeadline: facts.request.claimDeadline?.toISOString() ?? null,` | PASS |

## Round-1 findings

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | E06, an account whose place ended drew a new reference and kept a new row at each claim loop | `62d02d08a` payment-reference.service.ts:66-77 (the account's reference moves to the new request) and former-place.service.ts:59-64 (the dropped unpaid ended row is deleted). Held by `it('lets a runner whose place ended click and claim again, under one reference and one stored request'` at apps/last-loop-lepin/api/src/registration/shotgun-claim.service.test.ts:583. It asserts `expect(stored.requests).toHaveLength(1);` at :596 after each of three click, claim and withdraw loops, and `expect(references.size).toBe(1);` at :601. The loop no longer spends references or grows rows. The operator's answer to A09 (spec row 28, "yes") replaced the refusal the previous report suggested | PASS |
| R02 | E07, a tab's in-flight lookup dropped a click another tab stored meanwhile | `62d02d08a` unclaimed-request.utils.ts:66-72 reads the storage again at write time and rewrites only the ids it sent. Held by `it('keeps a click another tab stored between the read of a lookup and its answer'` at apps/last-loop-lepin/site/src/lib/unclaimed-request.utils.test.ts:97. That test writes `OTHER_TAB_CLICK` between the read and `replaceLookedUpRequests`, and asserts at :106-109 that both clicks are kept | PASS |

The four non-blocking findings of the previous report were also fixed. B14 was fixed by rewriting INVARIANTS.md:41 and :50 and VOCABULARY.md:188. E02 is now held by shotgun-claim.service.test.ts:638: **probe**, with the condition at shotgun-claim.repository.ts:54 removed, `× keeps one live place for an account whose place ended when it claims two clicks at once`. E03 is now held by :696: **probe**, with `isNull(accountId)` at :64 removed, `× never deletes a click claimed between the read and the delete of the sweep`. E05 is now held by :712, `expect(tooMany.status).toBe(400);`.

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <28 changed .ts/.tsx files>` | exit 0, no output | PASS |
| B02 | Workspace lint | `pnpm --filter @borso-app/last-loop-lepin run lint` | exit 0, `[lint] clean: apps/last-loop-lepin` | PASS |
| B03 | Typecheck | `pnpm --filter @borso-app/last-loop-lepin run typecheck` | exit 0 | PASS |
| B04 | knip | `pnpm exec knip --workspace apps/last-loop-lepin` | exit 0; one configuration hint on `cdk/bin/cdk.ts`, which predates this round | PASS |
| B05 | Vocabulary paths and Held-by titles | `bash scripts/check-vocabulary-paths.sh` | exit 0 | PASS |
| B06 | No abbreviations or one-letter locals | read in full | none found | PASS |
| B07 | Magic numbers named | read in full | `MAXIMUM_CLICKS_PER_LOOKUP = 10` moved to domain/registration-limits.core.ts:8, `ENDED_STATUSES`, `LOSABLE_STATUSES`, `RUNNER_PROFILE_REFUSAL_KEYS`, `SERIALIZATION_FAILURE_CODE` | PASS |
| B08 | No `any`; assertions limited to `as const` | `grep -nP '\bany\b'` and `grep -nE ' as [A-Za-z{(]' \| grep -v 'as const'` on the changed files | `any` only in test titles; no assertion | PASS |
| B09 | `noUncheckedIndexedAccess` | read in full | `answered.get(stored.requestId)` goes through `listPresent` (unclaimed-request.utils.ts:70); `sweeps[0]?.lost` in the test | PASS |
| B10 | `useEffect` | `grep -nE '\buseEffect\('` on the changed files | none | PASS |
| B11 | Standards checklist (01): verbs return what they say | read in full | `findHeldPlaceWithin` returns `null`; `selectKeptReference` selects; `didDeleteUnpaidEndedRequestWithin` and `didMoveParticipantClaim` return the boolean of `RETURNING`; `claimAccountPlaceWithin` returns the ended place it took or `null` | PASS |
| B12 | Standards checklist (04, 11): a multi-table write in one service-owned transaction, with the cascade written out | read in full | `return runInOneTransaction(async (executor) => { const endedPlace = await claimAccountPlaceWithin(…)` (shotgun-request.service.ts:135-136) wraps the participant claim, team, reference and request writes. `deleteTeamWithin` deletes `team_members` before `teams` (shotgun-claim.repository.ts:112-115). The reference claim moves before its row is deleted (shotgun-claim.service.ts:115-116) | PASS |
| B13 | Standards checklist (01): "a definition in a `VOCABULARY.md` and a rule in an `INVARIANTS.md` are still true" | read in full | `- A place an account drops at a claim keeps no relay team and no payment reference.` (api/src/registration/INVARIANTS.md:56) is false for a captain whose dropped relay request another runner's claim still points at. `releaseFormerPlaceWithin` returns early there (former-place.service.ts:49), and the plan states that exception. `- An account keeps one reference and one stored request through any number of clicks, claims and withdrawals.` (:210) is false for a refunded paid place, which stays (measured, two rows carry `3L-S5P5`). `drawn the first time a request of an account keeps a place` (apps/last-loop-lepin/VOCABULARY.md:188) is false for a captain whose ended team still holds members, who gets a second reference (payment-reference.service.ts:66, `isFormerShared`). Introduced: this branch; Fix size: one line each | FAIL (non-blocking) |
| B14 | Standards checklist (05): "a prop set has not grown a family of booleans where one variant string belongs" | read in full | `readonly isSignedIn: boolean; readonly canClaim: boolean; readonly isClaiming: boolean;` (UnclaimedRequestPanel.tsx:19-21). `canClaim` and `isSignedIn` together pick one of three footers (none, sign-in panel, claim button) through `canClaim && !isSignedIn` and `canClaim && isSignedIn` (:70, :73). Introduced: this branch; Fix size: one file and its call site | FAIL (non-blocking) |
| B15 | Standards checklist (09): a key names the screen and the element | read in full | `shotgun.claim.kind`, `payment.runner-details`, `admin.registrations.confirm-unclaimed`, in both fr.json and en.json; parity test passes in C01 | PASS |
| B16 | Standards checklist (10): a test name states the behaviour and the condition; a service test asserts on what the database holds | read in full | `it('keeps no team and no reference on a relay click an account drops for a held solo seat'` asserts `stored.teams` and the relay row's `teamId: null, paymentReference: null` (shotgun-claim.service.test.ts:681-689) | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin exec vitest run --project core --changed d2a68f571a60c60ea27624c722c2f4466b76e5f8 --coverage --reporter=verbose` | 0. 26 files, 474 tests, including `shotgun-claim.core.test.ts` (23), `seat-allocation.core.test.ts` (29), `unclaimed-request.utils.test.ts` (13), `shotgun-card.core.test.ts` (32), `registration-status.core.test.ts` (27), `registrations-panel.core.test.ts` (13), `i18n-parity.core.test.ts` (9). Coverage 100 / 100 / 100 / 100 | PASS |
| C02 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:e2e --changed d2a68f571a60c60ea27624c722c2f4466b76e5f8 --reporter=verbose` | 0. 30 files, 285 tests, including all 30 of `shotgun-claim.service.test.ts`, `registration.controller.test.ts` (15), `admin-registration.controller.test.ts` (23), `registration-sweep.service.test.ts` (12) and `test/race-scenarios/shotgun-2027.test.ts` | PASS |
| C03 | @borso-app/last-loop-lepin | `scripts/mutate-changed.sh d2a68f571a60c60ea27624c722c2f4466b76e5f8 apps/last-loop-lepin` | 0. 746 mutants tested over 7 files, 746 killed, 0 survived, score 100.00 | PASS |
| C04 | @borso-app/last-loop-lepin | every changed `*.utils.ts` has a sibling test | `unclaimed-request.utils.ts` beside `unclaimed-request.utils.test.ts`, run in C01 and mutated in C03 | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Edge row 28: a runner whose place was withdrawn may click again, signed out and claimed | `it('lets a runner whose place ended click and claim again, under one reference and one stored request'` at apps/last-loop-lepin/api/src/registration/shotgun-claim.service.test.ts:583; `expect(claimed).toMatchObject({ requestId: click.requestId, status: 'holding' });` after `withdrawMine` | PASS |
| D02 | Edge row 28: … signed in | same test, `expect(again.status).toBe(201);` and `expect(mine).toMatchObject({ status: 'holding', paymentReference: [...references][0] });` | PASS |
| D03 | Edge row 28: a runner whose payment deadline passed may click again | Core `it('lets a runner click again once the place ended, never while it is live or a bib'` at shotgun-claim.core.test.ts:201, `expect(isPlaceEnded(ended)).toBe(true);` for `'expired'`. The service path is the one D01 runs, and the delete condition `isNotNull(expiredAt)` is the one an expired row meets | PASS |
| D04 | Edge row 28: a runner whose place was refunded may click again, and keeps the reference | Only the core classification at shotgun-claim.core.test.ts:201 sets up `'refunded'`. No test clicks again after a refund, and a refunded place is the case where the dropped row's fate differs. Failing case: the expired, unpaid and refunded place of A05 is deleted with no test going red | FAIL (blocking) |
| D05 | Edge row 28: the new click ranks from its own time | `it('ranks the click of a runner whose place ended from its own time, and refuses a runner with a bib'` at shotgun-claim.service.test.ts:617; `expect(await readMine(camille)).toMatchObject({ status: 'waitlisted', rank: 2 });` at :624, behind Louis who clicked between her two clicks | PASS |
| D06 | Edge row 28: a runner with a bib still cannot register again | same test; `expect(bib.status).toBe(409);` at :634 and `'already-registered'`. Site: `it('hides the click from a runner with a live place or a bib, and shows it again once the place ended'` at site/src/components/organisms/shotgun-card.core.test.ts:282 | PASS |
| D07 | Edge row 28: the new click keeps the account's payment reference | shotgun-claim.service.test.ts:601, `expect(references.size).toBe(1);`; at once, :638, `paymentReference: ended.paymentReference,` | PASS |
| D08 | Edge "one account keeps one click": a dropped place keeps no team and no reference | `it('keeps no team and no reference on a relay click an account drops for a held solo seat'` at shotgun-claim.service.test.ts:668; `expect(stored.teams.map((team) => team.name)).toEqual(['Les Rapides']);` | PASS |
| D09 | Edge "lost after 10 minutes": a withdrawn unclaimed click is lost too | `it('loses an unclaimed click at its claim deadline, holding, waitlisted or withdrawn, and hands its seat on'` at domain/seat-allocation.core.test.ts:196; `expect(atDeadline.lose).toEqual(['a', 'b', 'd']);` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Signed-in click of an account whose place ended: `insertAccountRequestUnderReference` → `claimAccountPlaceWithin` → `didMoveParticipantClaim` (shotgun-request.service.ts:135-150; former-place.service.ts:70-80) | Check-then-write | Held by the participant-claim primary key and the conditional move `eq(editionParticipantClaimsTable.shotgunRequestId, fromRequestId)` (shotgun-claim.repository.ts:54), retried on `40001`. **Measured** (probe). Camille withdraws, then sends two signed-in clicks at once under `runWithWritesToTableHeld('edition_participant_claims', 2, …)`. The answers are `[201, 409]`, with 1 live place, 1 stored request and 1 reference. No committed test fires two signed-in clicks at once for an account whose place ended. The claim-path test at :638 goes red when the same condition is removed (probe), so the guard is held, but not on this entry point | FAIL (non-blocking) |
| E02 | Claim of an account whose place ended: `moveHeldPlaceToClaimedRequest` (shotgun-claim.service.ts:92-121) | Check-then-write | Same conditional move. Concurrent test `it('keeps one live place for an account whose place ended when it claims two clicks at once'` at shotgun-claim.service.test.ts:638, `expect(live.map((row) => row.requestId)).toEqual([older.requestId]);`. **Probe:** with :54 removed, that test fails | PASS |
| E03 | `movePaymentReferenceWithin` (shotgun-claim.repository.ts:69-78), keyed by the reference alone | Check-then-write | It runs only after the conditional participant-claim move in the same transaction, so a second writer has already been refused or retried. Held by the test of E02, which asserts `expect((await readStoredRows()).references).toHaveLength(1);` | PASS |
| E04 | `releaseFormerPlaceWithin` → `deleteTeamWithin` (former-place.service.ts:45-57), against `joinTeam` (team.service.ts:75-93) | Check-then-write across two requests | The release decides from `hasParticipantClaimOn`, a read with no lock, then strips the dropped relay request and deletes its team. Nothing locks the row that both writers meet. **Measured** (probe, `runSecondWhileFirstWaitsOnHold(holdWritesToTable('teams'), …)`). Louis holds the only relay seat. Ursula claims a relay click, so "Les Ours" is waitlisted under code `3L-CVR6`. She then claims a held solo click, while Martin posts `POST /api/teams/3L-CVR6/members`. Both answer: the claim `200`, and the join `201` with `{"name":"Les Ours", … "displayName":"martin"}`. Afterwards `teams` holds only "Les Rapides", and `team_members` holds Martin's row for the deleted team. Martin's participant claim points at the relay request, which now has `team: null, ref: null`. Martin's `GET /api/me/registration` answers **500** (`RegistrationRefusedError: request-unclaimed` from `getClaimedRequestAmong`, registration-facts.service.ts:183), every time from then on. Ursula's solo place now carries `3L-CVR6`, the code Martin was told is his team's. Before this round the team and its reference were kept, so Martin saw a withdrawn team. Introduced: this branch. Fix shape: have the join and the release meet on one lock, such as `FOR UPDATE` on the team's request in `takeLowestFreeSlot` and in the release. Then add an e2e test of this race | FAIL (blocking) |
| E05 | `didDeleteLostClick` against a claim (shotgun-claim.repository.ts:61-67) | Check-then-write | `isNull(shotgunRequestsTable.accountId)` refuses the delete of a claimed click. Concurrent test `it('never deletes a click claimed between the read and the delete of the sweep'` at shotgun-claim.service.test.ts:696, `expect(sweeps[0]?.lost).toEqual([]);`. **Probe:** with the condition removed, that test fails | PASS |
| E06 | `didDeleteUnpaidEndedRequestWithin` (shotgun-claim.repository.ts:91-110) | Check-then-write | Conditional on account, no payment and an end, in the claim's transaction after the participant claim moved. A concurrent mark-paid would be refused, because the allocation reads the place as ended. The missing refund condition is A05 | PASS |
| E07 | Browser storage shared by the tabs of one browser (unclaimed-request.utils.ts:57-73) | Read-then-write across tabs | Each write reads the storage again synchronously before writing, and a lookup rewrites only the ids it sent. Held by unclaimed-request.utils.test.ts:97 (R02) | PASS |
| E08 | Per-process state | Module-level variables | `grep -nE '^(let\|const) [a-zA-Z]+ = new (Map\|Set)\|^let '` on the changed api files prints nothing (exit 1). The new module constants (`ENDED_STATUSES`, `SERIALIZATION_FAILURE_CODE`, `PAYMENT_REFERENCE_ATTEMPTS`) are immutable | PASS |

## Blocking findings

- A05: A runner whose expired seat was refunded, and who clicks again, has the refunded row deleted. The organiser's refund record disappears from the list, against the plan's "a paid or refunded place stays for its money history". The delete checks `paidAt` and not `refundedAt`.
- D04: No test clicks again after a refund, so A05 ships with every test green.
- E04: A runner who joins a relay team while its captain's claim drops that team is told he joined. His `GET /api/me/registration` then answers 500 for good, with an orphan `team_members` row, and the team's code now names the captain's solo place (measured).

## Non-blocking findings

- B13: INVARIANTS.md:56 and :210 and VOCABULARY.md:188 leave out the shared-team and refunded-place exceptions the code makes.
- B14: `UnclaimedRequestPanel` takes `isSignedIn` and `canClaim` where one footer variant belongs.
- E01: No committed test fires two signed-in clicks at once for an account whose place ended. They behave (measured `[201, 409]`), and the shared guard is held by the claim-path test.

## Notes

- A refunded paid place and the new place of the same account now carry the same reference (measured, `3L-S5P5` on both rows). `findShotgunRequestByReference` reads `payment_reference_claims`, so it resolves to the new place. An organiser matching a bank line by reference sees two rows, one refunded. Is that the intended reading of row 28's "keeps the account's payment reference"?
- A signed-in click after the payment deadline but before the sweep writes `expired_at` answers `409 already-registered` (measured), because the allocation still reads the seat as holding. The page agrees, since it hides the click form until the status reads expired. Is the gap of one sweep interval acceptable?
- The lookup sends at most the first 10 stored clicks (`.slice(0, MAXIMUM_CLICKS_PER_LOOKUP)`). A browser holding 11 clicks never looks up the 11th until one of the first 10 is forgotten. That click stays shown with its status from the click. Is a cap per browser wanted instead?

## Verdict: FAIL
