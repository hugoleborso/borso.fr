# Technical validation — A deleted edition takes no write, and a runner is told what was refused

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (the brief passes `none`)
- Branch: claude/simultaneous-writes
- Base: 34b16bf69dd347e5081c598f0358cd497d64deca
- Run at: 2026-12-27T14:24:37Z
- Round: 1
- Reviewed: cd7b000aaf112f059102786b2da5bbe013ff9ab7
- Touched workspaces: `@borso-app/last-loop-lepin`

This is round 1 on the revision made since [`technical-validation-2026-12-27-1650.md`](./technical-validation-2026-12-27-1650.md), which passed. The revision holds two commits. `cd7b000aa` changes what a punch says when the server fails. `504419dbb` merges `main`, so only its conflict resolutions and the places where its rules meet the ones of this branch are reviewed. The rest of what `main` brought is not this feature. The spec changed in behaviour 17 and in *Out of scope*, and only these and the merge have rows. The rows for the rest of the spec stand in the earlier reports. No commit message since the previous report dismisses a finding.

0 use cases routed to /visual-validation; out of scope for this report.

Paths are relative to `apps/last-loop-lepin/`. "Red when" means the line was broken in this worktree, the named tests failed, and the file was restored.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 17 | On the live page, a failure of the server without a known reason reads "Punch interrupted. Try again." This was A06 of the previous report | site/src/components/organisms/self-punch.core.ts:149, :163 | `if (reason === undefined) return { type: 'server-failure' };` then `if (event.type !== 'server-business-error') return 'self-punch.interrupted';` | PASS |
| A02 | Behaviour 17 | It reads the same in the dialog | site/src/components/organisms/SelfPunchBodies.tsx:253 | `'server-failure': InterruptedBody,`. A temporary test pressed the punch in the real page and answered 500. The dialog read "Pointage interrompu. Réessaie.", and so did the live page once the dialog was closed | PASS |
| A03 | Behaviour 17 | It never says that the runner is not registered, and a runner who is not registered is still told so | site/src/components/organisms/self-punch.core.ts:148-150 | `BUSINESS_REASONS.find((candidate) => candidate === errorField)`. `runner-not-in-race` is in that list, so only the reason sent by the server gives that sentence | PASS |
| A04 | *Out of scope* | The deletion clears the runners, the passages and the punches | api/src/edition/edition-removal.service.ts:15-17 | `await clearEditionRoster(executor, slug); await clearEditionPassagesWithin(executor, slug); await clearEditionPunchHistoryWithin(executor, slug);` | PASS |
| A05 | Behaviour 1, after the merge | An edition being deleted still refuses a start and a new runner | api/src/edition/edition-removal.service.ts:14; api/src/runner/runner.service.ts:65 | The deletion of the edition row comes first in the transaction, `if (!(await didDeleteEditionInSetup(executor, slug)))`, and `createRunner` still runs in `runInKeptEdition(input.editionSlug, …)` | PASS |
| A06 | Data shapes, after the merge | `createRunner` takes no `slug`, in the tests that came from `main` too | api/src/edition/edition.service.test.ts:264, :309 | `await createRunner({ editionSlug, displayName: 'Runner One' });` and `await createRunner(runnerWithBib);`. The three assertions `main` added between them on passages and punches are kept | PASS |
| A07 | Merge | The conflict in `docs/standards/06-data-fetching.md` keeps what the code does | docs/standards/06-data-fetching.md:154-168 | The paragraph dropped said that the answer of a deletion names the edition that is left. It is replaced by "every write of an edition answers with `currentEdition`, and the page shows that answer", which `edition.controller.ts` does on its four writes | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist, all `reviewer` bullets | `self-punch.core.ts` and `SelfPunchBodies.tsx` read in full, plus the services, the repository, the controller and `INVARIANTS.md` of `api/src/edition` where the merge joined both sides | No finding. The new state has one name in the event, the state and the table, and no text key is added. The passage and removal rules of `INVARIANTS.md` name tests that assert them | PASS |
| B02 | Blueprints | `scripts/blueprint.sh show core-client-state-machine` and `component-lookup-table` | The new event has its own arm in `nextStep`, and the new state its own entry in `BODY_BY_STATE`. Both fail to compile when left out | PASS |
| B03 | Lint, types, unused code, with the lint rule `main` changed | `pnpm exec oxlint --type-aware apps/last-loop-lepin`, `pnpm --filter @borso-app/last-loop-lepin run typecheck`, `pnpm exec knip` | All exit 0 | PASS |
| B04 | No type assertion beyond `as const` and `as unknown`, no `any` | `grep -nwE "any\|as [A-Z][A-Za-z]+"` on the changed files | Only `expect.any(…)` in a test | PASS |

## C. Tests pass

`scripts/pre-push-passed.sh` printed nothing and exited 1, so the runs were made here. The range holds a merge, so `--changed` also ran what `main` brought.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:core --changed 34b16bf69dd347e5081c598f0358cd497d64deca --coverage --reporter=verbose` | 0 (21 files, 460 tests, coverage thresholds met; `self-punch.core.test.ts` is among them) | PASS |
| C02 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:e2e --changed 34b16bf69dd347e5081c598f0358cd497d64deca --reporter=verbose` | 0 (36 files, 456 tests; `edition.service.test.ts`, `deleted-edition.controller.test.ts` and `admin-registration.controller.test.ts`, the three the merge resolved, are among them) | PASS |
| C03 | @borso-app/last-loop-lepin | every `*.utils.ts` has a sibling `*.utils.test.ts` | none missing | PASS |

The range changes neither `pnpm-lock.yaml` nor `pnpm-workspace.yaml`.

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 17: on the live page, a failure without a known reason reads as interrupted | `names the punch that %s refused as %s`, site/src/components/organisms/self-punch.core.test.ts:260, with the row `[new ApiError(500, { error: 'internal' }), 'self-punch.interrupted']`. `expect(selectPunchFailureKey(error)).toBe(key);`. Red when the old fallback is put back | PASS |
| D02 | 17: such a failure never becomes "not registered" | `blames the server, and never the runner, for a failure without a known reason`, self-punch.core.test.ts:219. `expect(selectRejectionEvent(null)).toEqual({ type: 'server-failure' });`. Red when the old fallback is put back | PASS |
| D03 | 17: a runner who is not registered is still told so | Same test as D01, with the row `[new ApiError(400, { error: 'runner-not-in-race' }), 'self-punch.rejected.runner-not-in-race']` | PASS |
| D04 | 17: the dialog reads the same | (none found). `server-failure → server-failure`, self-punch.core.test.ts:153, stops at the state and draws no dialog. Failing case: with `'server-failure': RejectedBody` at SelfPunchBodies.tsx:253, a 500 makes the dialog say "Tu n'es pas inscrit comme coureur dans cette édition.", and all 1414 core tests of the site stay green. The code is right today, as A02 measured. Case to add in `offline-writes.test.tsx`: confirm a punch, answer 500, and read the dialog | FAIL (non-blocking) |
| D05 | *Out of scope*: the deletion takes the passages and the punches too | `removeSetupEdition takes the runners, bibs, punches and passages with it`, api/src/edition/edition.service.test.ts:289. `expect(await listPassagesForEdition('lepin-svc-cascade')).toEqual([]);` and the same on `listEditionPunches` | PASS |
| D06 | 1, after the merge | `refuses %s that reaches an edition being deleted, and keeps nothing`, edition.service.test.ts:351. `expect(await listRunners(slug)).toEqual([]);`, green for a start and for a new runner | PASS |
| D07 | 2, 2b and 3, after the merge | `refuses $write and writes nothing` and `records a refund and touches no other entry, whatever the handover would do` in deleted-edition.controller.test.ts, and `keeps no runner when an edition is deleted while a seat of it is being marked paid` at admin-registration.controller.test.ts:272. All green against the `removeSetupEdition` that `main` moved | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `removeSetupEdition` (api/src/edition/edition-removal.service.ts:9) | Check-then-write: the status read before the transaction | Held by one conditional delete, `.where(matchEditionStillInSetup(slug)).returning(…)`, whose result decides. Concurrent test: `never lets a write that %s an edition land on one started meanwhile`, edition.service.test.ts:319 | PASS |
| E02 | `createRunner` → `insertUnderFirstFreeSlug` (api/src/runner/runner.service.ts:65) | A runner added during the deletion `main` moved | Held by `.for('key share')` at edition.repository.ts:167 against the delete of the same row. Concurrent test: D06 | PASS |
| E03 | `recordAdminPassage` → `didInsertPassage` (api/src/passage/passage.service.ts:58) | A passage recorded during a deletion | Held by the lock on the runner, `findRunnerLockedWithin`, which the deletion waits for before it clears the passages. Concurrent test: `removes a passage recorded while the edition is being deleted`, edition.service.test.ts:261 | PASS |
| E04 | Per-process state | Does the revision add any? | `grep -nE '^(let\|const) [a-zA-Z]+ = new (Map\|Set)\|^let '` on `api/src/edition`, `passage`, `punch` and `__test` prints nothing | PASS |

## Blocking findings

- None.

## Non-blocking findings

- D04 — No test reads the punch dialog after a failure of the server. Pointing that state at the wrong body would say again that the runner is not registered, and every test would stay green.

## Notes

- `SelfPunchBodies.tsx:214` still reads `state.businessReason ?? 'runner-not-in-race'`. `nextStep` always sets a reason on that state, so no input reaches the fallback today. Should the type carry the reason, so that the fallback can go?
- The test list of behaviour 17 names no test for the sentence added to it. D01 and D02 hold it.
- Mutation testing was not run here, as the session and CI own it.

## Verdict: PASS
