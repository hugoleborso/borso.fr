# Technical validation — A vote closes 24 hours after its first points

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1)
- Branch: claude/vote-closes-after-first-points-27b40b
- Base: 2f5a415ba062511307f9ebaff76aff61b557395a
- Run at: 2026-12-24T09:46:23Z
- Round: 1
- Reviewed: fa6357e8ac1e96dbde707975478317edb45062de
- Touched workspaces: @borso-app/mois-des-darons

The spec is in the short form, so rows come from *Behaviours* and *Data*, and files from the diff. 0 use cases routed to /visual-validation by the spec. The layout of a sheet and a row without a time is still a browser check. Paths are relative to `apps/mois-des-darons/`.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | B1, B5 | No points, or a lone refusal: at the vote, no closing time | domain/task-status.core.ts:25 | `if (firstPointsAt === null) return { kind: 'voting', closesAt: null };` | PASS |
| A02 | B2 | The first points start the 24 hours, then the mean | api/src/tasks/first-points.core.ts:22, domain/task-status.core.ts:26 | `return kind === 'points' ? now : null;` and `new Date(firstPointsAt.getTime() + VOTE_DURATION_MILLISECONDS)` | PASS |
| A03 | B3 | The start never moves | api/src/tasks/first-points.core.ts:21 | `if (knownFirstPointsAt !== null) return knownFirstPointsAt;` | PASS |
| A04 | B4 | Points withdrawn: same closing time, then discarded without points | domain/task-status.core.ts:29 | `if (pointsVoted.length === 0) return { kind: 'discarded', reason: 'no-points-vote' };` | PASS |
| A05 | B6 | Two refusals discard at once, started or not | domain/task-status.core.ts:23 | `if (refusalCount >= REFUSALS_THAT_DISCARD) return …`, before the null check | PASS |
| A06 | B7 | Votes stay hidden while open | api/src/tasks/task-view.core.ts:88-95 | an open view holds `status` and `ownVote` only, and `castAt` is in no view | PASS |
| A07 | B8 | No time in the list or the detail, and an admin can vote | site/src/components/molecules/TaskRow.tsx:28, site/src/components/organisms/TaskDetailSheet.tsx:70, site/src/components/organisms/task-detail.core.ts:22 | `if (status.closesAt === null) return <ListRow {...row} />;`, `return null;`, `closesAt === null \|\| …` | PASS |
| A08 | B9 | An assistant reads no `closesAt`, and `propose_task` states the rule | api/src/mcp/tool-result.core.ts (`dropNullFields`), api/src/tasks/tasks-tools.controller.ts:33 | `return value === null ? undefined : value;` and `the vote closes 24 hours after the first points` | PASS |
| A09 | Data 1 | Nullable `task.first_points_at`, written under the row lock | api/src/tasks/tasks.schema.ts:23, api/src/tasks/votes.service.ts:28-43 | `ALTER TABLE "task" ADD COLUMN "first_points_at" timestamp with time zone;`, `lockTask` then `saveFirstPointsAt(executor, …)` in one transaction | PASS |
| A10 | Data 3 | Older points start the vote at `cast_at`, stored at the next vote, no row rewritten | api/src/tasks/first-points.core.ts:9-13, votes.service.ts:42 | `new Date(Math.min(...pointsCastAt))`, `decideFirstPointsAt(selectFirstPointsAt(task, votes), …)`; the migration only adds a column | PASS |
| A11 | Data 4 | `closesAt: Date \| null`, `null` to the site | domain/competition.types.ts:9, api/src/tasks/task-view.core.ts:93 | `closesAt: status.closesAt?.toISOString() ?? null` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <changed .ts/.tsx files>` | exit 0 | PASS |
| B02 | Only `as const` and `as unknown`, no `any` | grep over the changed files | only `as const`; `any` only in test titles | PASS |
| B03 | Standards checklist | changed sources and both `INVARIANTS.md` read in full | each new `Held by` test asserts its rule; the two-table write is one transaction owned by the service (votes.service.ts:27); no finding | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/mois-des-darons | `pnpm --filter @borso-app/mois-des-darons run test:core --changed 2f5a415ba062511307f9ebaff76aff61b557395a --coverage --reporter=verbose` | 0 (15 files, 130 tests, coverage 100%, `first-points.core.test.ts` among them) | PASS |
| C02 | @borso-app/mois-des-darons | `pnpm --filter @borso-app/mois-des-darons run test:e2e --changed 2f5a415ba062511307f9ebaff76aff61b557395a --reporter=verbose` | 0 (23 files, 183 tests, `votes.controller.test.ts` among them) | PASS |
| C03 | @borso-app/mois-des-darons | `scripts/mutate-changed.sh 2f5a415ba062511307f9ebaff76aff61b557395a apps/mois-des-darons` | 1 (98.80, 4 survivors, threshold 100) | FAIL (blocking) |
| C04 | @borso-app/mois-des-darons | `pnpm --filter @borso-app/mois-des-darons run typecheck` | 0 | PASS |
| C05 | @borso-app/mois-des-darons | `pnpm --filter @borso-app/mois-des-darons run test:e2e migrations.audit --reporter=verbose` | 0 (2 tests) | PASS |
| C06 | @borso-app/mois-des-darons | sibling test of every `*.utils.ts` | none missing | PASS |

The four survivors of C03:

1. `api/src/__test/test-seed.core.ts:91`, `vote !== 'refusal'` → `true`. A seeded task with a lone refusal and no withdrawn points would get a start, and no test notices, because the fixture holds no such task.
2. `api/src/__test/test-seed.core.ts:91`, `'refusal'` → `""`. Same gap.
3. `site/src/components/organisms/task-detail.core.ts:22`, `closesAt === null` → `false`. `Date.parse(null)` is `NaN`, so `selectTimeLeft` answers `hours`, never `none`. The mutant behaves the same, so no test can kill it (read from `countdown.core.ts:13-19`). The code needs another shape.
4. `site/src/lib/queries/task-cache.core.ts:20`, `status.closesAt !== null` → `true`. `Math.min(NaN) <= now` is false, so this mutant also behaves the same and the code needs another shape.

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | B1: no points, open however old, no closing time | `keeps the vote open without a closing time until someone gives points`, domain/task-status.core.test.ts:52, `toEqual({ kind: 'voting', closesAt: null })` with no vote, a month later | PASS |
| D02 | B2: first points start the 24 hours | `keeps a task without points open for days, then closes it 24 hours after the first ones`, api/src/tasks/votes.controller.test.ts:127, `closesAt: expect.stringMatching(/^2027-01-06T09:00/u)` | PASS |
| D03 | B2: adopted at the mean | `adopts the task on the mean of the points votes and names each vote to everyone`, votes.controller.test.ts:64, `status: { kind: 'adopted', points: 55 }` | PASS |
| D04 | B3: changed points leave the closing time | `keeps the closing time of the first points when the vote changes, turns into a refusal or gets company`, votes.controller.test.ts:146, `expect(changed.status).toEqual(status)` | PASS |
| D05 | B3: a later vote by another admin leaves it | same test, votes.controller.test.ts:149, `expect(joined.status).toEqual(status)` | PASS |
| D06 | B4: refusing after the first points leaves it | same test, votes.controller.test.ts:147, `castVote(…, REFUSAL)).status).toEqual(status)` | PASS |
| D07 | B4: no points left at the close, discarded | `refuses a vote after the 24 hours, and discards a task whose only points became a refusal`, votes.controller.test.ts:152, `reason: 'no-points-vote'` at :162 | PASS |
| D08 | B5: a lone refusal starts nothing | `keeps a task without points open for days…`, votes.controller.test.ts:131, `toEqual(NOT_STARTED)` after a refusal | PASS |
| D09 | B6: two refusals, not started | `discards the task at the second refusal when nobody gave points`, domain/task-status.core.test.ts:61, `reason: 'refused'` | PASS |
| D10 | B6: two refusals, started | `discards the task at the second refusal, without waiting for the 24 hours`, domain/task-status.core.test.ts:68, `reason: 'refused'` | PASS |
| D11 | B7: neither by whom nor how many | `shows no amount, refusal, count or voter in any answer but the own vote…`, votes.controller.test.ts:178, `expect(text).not.toMatch(/"points"\|refusal\|"votes"\|Mamie Gâteau\|Tonton Bricole/u)` | PASS |
| D12 | B7: every member reads the closing time | `says nothing of the votes to a reader who cast none, while the vote is open`, api/src/tasks/task-view.core.test.ts:48, `closesAt: '2026-12-29T09:30:00.000Z'` | PASS |
| D13 | B8: a started vote shows the time left | `shows the points, the time left and why a task was discarded`, site/src/routes/TasksPage.test.tsx:128, `toMatch(/[56] h$/u)` | PASS |
| D14 | B8: no time in the list or in the detail | `shows no time on a vote nobody gave points to, then the time left once an admin does`, TasksPage.test.tsx:182, `queryByText('Fin du vote dans')).toBeNull()`. Removing the guard of the row, then of the sheet, turned it red each time | PASS |
| D15 | B8: an admin can vote on it | same test, TasksPage.test.tsx:186, `findByText('Fin du vote dans')` after `Voter`; `task-detail.core.test.ts:65`, `canVote: true` | PASS |
| D16 | B9: no `closesAt` for an assistant | `proposes each one as the member, and alerts the admins`, api/src/mcp/mcp.controller.test.ts:117, `toHaveProperty('status', { kind: 'voting' })` | PASS |
| D17 | B9: `propose_task` states the rule | **structural:** a constant text, api/src/tasks/tasks-tools.controller.ts:33 | PASS |
| D18 | Data 3: older points start at `cast_at`, and the next vote stores it | `counts from the points cast before their instant was stored, and keeps it at the next vote`, votes.controller.test.ts:166, `toEqual(open)` at :173 after the refusal overwrote `cast_at` | PASS |
| D19 | Data 4: the API answers `null` | `puts the task of any member to the vote, without a closing time`, api/src/tasks/tasks.controller.test.ts:14, `status: { kind: 'voting', closesAt: null }` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `castVote` → `upsertVote` (api/src/tasks/votes.service.ts:32) | Check-then-write: is the vote still open? | Held by the row lock `.for('update')` at votes.repository.ts:37, with the votes read after it. Concurrent test `lets no vote reopen a task the second refusal has just discarded`, votes.controller.test.ts:208. It went red when I removed the lock | PASS |
| E02 | `castVote` → `saveFirstPointsAt` (votes.service.ts:39, votes.repository.ts:46) | Check-then-write: is there already a start? | Correct on Postgres. The start is read under the same lock. My probe sent two first points at once, at 10:00 and 16:00, and both answers closed on 2026-12-29 at 10:00 Paris. On DSQL, every vote now updates the `task` row, so two votes conflict and `retryingConflictAbortsOf` (api/src/database/client.ts) runs the loser again whole (inferred, no DSQL here) | PASS |
| E03 | Concurrent proof of E02 | Does a test fire two first points at once? | None does. Reading `first_points_at` outside the transaction would keep the suite green (inferred, not run), and in that case the 16:00 vote would move the close from 10:00 to 16:00 the next day. My probe showed that result with the lock removed. The shipped code is right, so nothing breaks today | FAIL (non-blocking) |
| E04 | `insertTask`, `didUpdateTaskLimit` (api/src/tasks/tasks.repository.ts) | Check-then-write | Neither depends on a row read earlier. `didUpdateTaskLimit` sets `limit` only, so it cannot overwrite the start | PASS |
| E05 | Module-level state | Per-process state | the grep for a module-level `Map`, `Set` or `let` over api/src/tasks prints nothing | PASS |

## Blocking findings

- C03 — four mutants survive in `test-seed.core.ts:91` (two), `task-detail.core.ts:22` and `task-cache.core.ts:20`, so the `mutation` job of CI fails.

## Non-blocking findings

- E03 — no test sends two first points at once. `runSecondWhileFirstWaitsOnHold` with two clocks covers it.

## Notes

- The production state in *Consequences* (15 tasks, all at the vote) was not checked, because it is no claim about the code.
- Should `competition/plan/plan.md:21-22` still say `decideTaskStatus(votes, submittedAt, now)`? The branch updated the competition spec and not its plan.

## Verdict: FAIL
