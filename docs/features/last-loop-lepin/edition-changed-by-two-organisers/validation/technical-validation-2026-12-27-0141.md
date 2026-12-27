# Technical validation — Two organisers change one edition, and neither is told a lost change was saved

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (the brief passes `none`)
- Branch: claude/simultaneous-writes
- Base: 213085cb306897a3c540b603815d17f3c765c573
- Run at: 2026-12-27T01:50:22Z
- Round: 2
- Reviewed: a60d6a942a69a4d9f1198b441e034db95f501885
- Touched workspaces: `@borso-app/last-loop-lepin`

Round 2 reads only `git diff 213085cb306897a3c540b603815d17f3c765c573..HEAD`, which is one commit. The rows it did not touch stand in [`technical-validation-2026-12-27-0114.md`](./technical-validation-2026-12-27-0114.md). The commit message dismisses no round-1 finding.

The fix adds behaviour 6 and two *Decided after the go* rows to the spec. Behaviours 6 and 7 of round 1 are now 7 and 8.

0 use cases routed to /visual-validation. The refusals and the waiting buttons were checked in jsdom.

Paths below are relative to `apps/last-loop-lepin/`. Every probe was reverted, and `git status --short` was empty before this report was written.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 6 | A payment on an edition being deleted is refused as "not found", and no runner is left | api/src/registration/admin-registration.service.ts:137 | `await requireEditionWithin(executor, request.editionSlug);` before `createConfirmedRunner`, in the same transaction. `answerRegistrationError` maps the error to `error: 'edition-not-found'` and 404 | PASS |
| A02 | Behaviour 7 | A refused start or deletion stays readable on the page | site/src/lib/queries/editions.ts:88, :105 | Both hooks have no `onMutate` left, so the form stays mounted and its `onError: … setFailure(…)` runs | PASS |
| A03 | Decided after the go, 1 | A start, a finish, a reopening and a deletion show once the server has answered | site/src/lib/queries/editions.ts:98, :116 | `onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: editionKeys.all }); }`. When the read that follows fails, see B03 | PASS |
| A04 | Decided after the go, 1 | The button waits meanwhile | site/src/components/organisms/EditionEditForm.tsx, StartedEditionCard.tsx, FinishRacePrompt.tsx | `disabled={isBusy}` and `disabled={transition.isPending}`. Probe with a 600 ms answer: the start, delete, finish and reopen buttons each show their waiting label and are disabled, 4 of 4 | PASS |
| A05 | Decided after the go, 2 | A payment on an edition already deleted is refused | api/src/registration/admin-registration.service.ts:137 | Same line as A01. `didLockEditionWithin` returns `locked.length > 0`, false for a gone edition | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A06, a refused start shows no message | `a60d6a942` site/src/lib/queries/editions.ts:105. `says why a start is refused` passes | PASS |
| R02 | A07, a refused deletion shows no message once the list is cached | `a60d6a942` site/src/lib/queries/editions.ts:88. The test caches the list with `queryClient.setQueryData(editionKeys.list(), …)`, and passes for the 404 and the 409 | PASS |
| R03 | D06, no test renders the panel through a refusal | `a60d6a942` site/src/routes/AdminPage.test.tsx:105. With the round-1 `editions.ts` put back, the 5 refusal tests fail | PASS |
| R04 | E05, a payment leaves a runner of a gone edition | `a60d6a942` api/src/registration/admin-registration.service.ts:137. With that line removed, the 3 new payment tests fail | PASS |

Also settled, all non-blocking in round 1:

- B03, the literal typed twice: `EDITION_ALREADY_STARTED_REASON` now lives in `domain/edition-limits.core.ts:11`, and both sides import it.
- B04, the untrue invariant: true now that E05 is fixed.
- The note on `FinishRacePrompt`: `says why the end of the race is refused` covers it.
- The note on the GPX order: the file is parsed after the claim, and `edition.service.test.ts:140` holds it.

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <the 10 changed .ts and .tsx files>` | exit 0, no output | PASS |
| B02 | No type assertion beyond `as const` and `as unknown`, no `any` | `grep -nw any` and `grep -nE "\bas [A-Za-z{]"` on the same files | Only `expect.any(…)`, prose and `as const` | PASS |
| B03 | Standards checklist, 06: "a mutation whose full result the client already holds reconciles from the response rather than refetching" | read in full | `await queryClient.invalidateQueries({ queryKey: editionKeys.all });` at site/src/lib/queries/editions.ts:116, where the response `{ slug, status }` already holds the result. Failing case: the start answers 200, then `GET /api/editions/current` answers 503 → the page still shows the edition in setup, with no message. Same for a deletion (:98). Probed with query retries off. The app retries once, so there it takes two failed reads. Non-blocking: pressing again or reloading corrects the screen, the create and replace hooks of this file already work this way, and the table at docs/standards/06-data-fetching.md:117 prescribes it. Introduced: this branch, since the optimistic version needed no read. Fix size: one file | FAIL (non-blocking) |
| B04 | Standards checklist, 01: "a rule in an `INVARIANTS.md` [is] still true", and its test asserts it | read in full | "A seat marked paid while or after its edition is deleted leaves no runner" at api/src/edition/INVARIANTS.md:22. The named test asserts the 404 and the empty roster | PASS |
| B05 | Standards checklist, other bullets | the 5 changed source files that remain, read in full | No other finding. The payment stays in one transaction owned by the service, and no wide-event field was added | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:core --changed 213085cb306897a3c540b603815d17f3c765c573 --coverage --reporter=verbose` | 0 (31 files, 483 tests, 100 % coverage; ran `AdminPage.test.tsx`, `admin-errors.core.test.ts` and `registration-status.core.test.ts`) | PASS |
| C02 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:e2e --changed 213085cb306897a3c540b603815d17f3c765c573 --reporter=verbose` | 0 (36 files, 420 tests; ran `edition.service.test.ts` and `admin-registration.controller.test.ts`) | PASS |
| C03 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run typecheck` | 0 | PASS |
| C04 | @borso-app/last-loop-lepin | every `*.utils.ts` has a sibling `*.utils.test.ts` | none missing. `optimistic.utils.ts` and its test were deleted together | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Behaviour 6, the payment is refused while the edition is being deleted | `refuses to mark a seat paid while its edition is being deleted, and keeps no runner`, api/src/registration/admin-registration.controller.test.ts:257. `expect(paid.status).toBe(404)` at :268 | PASS |
| D02 | Behaviour 6, no runner is left, whichever of the two comes first | The same test, `expect(await listRunners(REGISTRATION_EDITION)).toEqual([])` at :270, and `keeps no runner when an edition is deleted while a seat of it is being marked paid` at :273, same assertion at :285 | PASS |
| D03 | Behaviour 7, a refused start stays readable | `says why a start is refused`, site/src/routes/AdminPage.test.tsx:105. `expect(await screen.findByText(message)).toBeDefined()` at :122 | PASS |
| D04 | Behaviour 7, a refused deletion stays readable | `says why a deletion is refused` and `says why a deletion of a started edition is refused`, same test and assertion line | PASS |
| D05 | Decided after the go, a finish and a reopening do not show before the answer | `says why the end of the race is refused`, AdminPage.test.tsx:125, assertion at :128. `says why the reopening of a finished edition is refused`, :131, assertion at :135. Both fail on the optimistic version | PASS |
| D06 | Decided after the go, an accepted start and an accepted deletion show | `shows the started edition once the start is accepted`, AdminPage.test.tsx:138, which finds the edition with its live status. `leaves the form of an edition once its deletion is accepted`, :147, which finds the `create-title` text | PASS |
| D07 | Decided after the go, "with the button waiting" | (none found). Failing case: remove `disabled={isBusy}` from `EditionEditForm.tsx`, and no test asserts otherwise. The behaviour is right today, as A04 measured, and a second press would be harmless | FAIL (non-blocking) |
| D08 | Decided after the go, a payment on a deleted edition is refused | `refuses to mark a seat paid once its edition is deleted, and keeps no runner`, admin-registration.controller.test.ts:290. `expect(paid.status).toBe(404)` at :295 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `settlePayment` → `createConfirmedRunner` (api/src/registration/admin-registration.service.ts:136-151) | Check-then-write | `requireEditionWithin` reads the edition with `.for('update')` (edition.repository.ts:128), the row the deletion claims and deletes. Concurrent tests in both orders at admin-registration.controller.test.ts:257 and :273, red without the lock | PASS |
| E02 | The same path on Aurora DSQL | Conflict abort | AWS documents that DSQL adjudicates `SELECT … FOR UPDATE` rows "as if the transaction writes to them", and that whichever of the two commits last fails with `OC000` ([concurrency control](https://docs.aws.amazon.com/aurora-dsql/latest/userguide/working-with-concurrency-control.html)). `retryingConflictAbortsOf` (api/src/database/client.ts) replays it. Read in the documentation, not run on DSQL. See Notes for the Postgres stand-in | PASS |
| E03 | `replaceSetupEdition` (api/src/edition/edition.service.ts:259-267) | Check-then-write | The claim is still the first statement, and only the parsing moved after it. `const existing = await claimSetupEdition(executor, slug);`. The concurrent tests of round 1 pass again in C02 | PASS |
| E04 | Module-level state | Per-process state | `grep -nE '^(let\|const) [a-zA-Z]+ = new (Map\|Set)\|^let '` on the changed API files prints nothing | PASS |

## Blocking findings

None.

## Non-blocking findings

- B03 — After an accepted start or deletion, the screen depends on a second read. If that read fails, the old state stays with no message.
- D07 — No test holds the waiting button that the spec now names.

## Notes

- With plain Postgres set to `repeatable read`, `admin-registration.controller.test.ts:273` fails and keeps the runner. Postgres does not count a row that was only locked as a conflict, and DSQL does (E02), so this is a limit of the stand-in and not a finding. Three older refund races of the same file fail in that mode too.
- docs/standards/06-data-fetching.md:156-160 still says that on last-loop-lepin "both sides apply" the current-edition selection, with `onMutate` keeping the answer current. This branch removed that site code, and only `edition.service.ts` imports `domain/edition-selection.core.ts` now. Should the paragraph go, and the module move to the API?
- Two payments of one edition at the same moment now conflict on the edition row on DSQL. The loser is retried, with 5 attempts in all. Is that enough on the day many payments are confirmed? No failing case was found.

## Verdict: PASS
