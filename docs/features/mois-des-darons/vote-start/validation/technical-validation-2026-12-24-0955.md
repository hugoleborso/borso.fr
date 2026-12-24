# Technical validation — A vote closes 24 hours after its first points

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1)
- Branch: claude/vote-closes-after-first-points-27b40b
- Base: 2f5a415ba062511307f9ebaff76aff61b557395a
- Run at: 2026-12-24T09:57:40Z
- Round: 2
- Reviewed: a89046572ac986a3437215dc69a0bef3b131b6f1
- Touched workspaces: @borso-app/mois-des-darons

This round reads only `fa6357e8ac1e96dbde707975478317edb45062de..a89046572ac986a3437215dc69a0bef3b131b6f1`, one fix commit without new scope. The rows on the rest of the spec stand in [`technical-validation-2026-12-24-0942.md`](technical-validation-2026-12-24-0942.md) and are not repeated. The spec routes 0 use cases to /visual-validation. The right-edge fix of `ListRow.tsx` answers finding D1 of the visual report, and its measure in a browser is routed to /visual-validation. Paths are relative to `apps/mois-des-darons/` unless they start at the repository root.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | B8 | A vote that has not started shows no time, in the list and in its detail | site/src/lib/countdown.core.ts:14, site/src/components/molecules/TaskRow.tsx:29, site/src/components/organisms/TaskDetailSheet.tsx:71 | `if (closesAt === null) return null;`, then `if (timeLeft === null) return <ListRow {...row} />;` and `if (timeLeft === null) return null;` | PASS |
| A02 | B8 | An admin can vote on it | site/src/components/organisms/task-detail.core.ts:21 | `const isVoteOpen = selectTimeLeft(task.status.closesAt, now)?.unit !== 'none';`, true when the countdown answers `null` | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | C03, survivors 1 and 2, `test-seed.core.ts:91` | `a89046572` api/src/__test/test-seed.core.test.ts:67, `have a first points instant only when an admin gave points`. The file scores 100, 114 killed, 0 survived | PASS |
| R02 | C03, survivor 3, `task-detail.core.ts:22` | `a89046572` site/src/lib/countdown.core.ts:14 takes the null case, and site/src/lib/countdown.core.test.ts:21 tests it. Both files score 100, 61 and 26 killed, 0 survived | PASS |
| R03 | C03, survivor 4, `task-cache.core.ts:20` | `a89046572` site/src/lib/queries/task-cache.core.test.ts:49, `reads them again for an overdue vote beside one without points`. The file scores 100, 41 killed, 0 survived | PASS |
| R04 | E03, no test sends two first points at once | `a89046572` api/src/tasks/votes.controller.test.ts:225, `starts the 24 hours at the points that came first`. It went red when I removed `.for('update')`, and again when I read the start before the transaction. Both times the vote closed at `2026-12-29T15:00` UTC in place of `09:00` | PASS |
| R05 | Note on `competition/plan/plan.md:21-22`, dismissed: "it records what that pull request planned, and its spec carries the new rule" | The claim holds. The plan opens with `Early quality check. Pair with ../spec/spec.md`, and docs/features/mois-des-darons/competition/spec/spec.md:64 reads `24 hours after the first points the task moves to`, with `decideTaskStatus(votes, firstPointsAt, now)` at :177 | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <the 9 changed .ts/.tsx files>` | exit 0 | PASS |
| B02 | Only `as const` and `as unknown`, no `any` | `grep -nE '\bany\b\|\bas [A-Za-z]'` over the same files | only `as const`; `any` only in test titles | PASS |
| B03 | Standards checklist | the fix read against the `reviewer` bullets | no finding. `end === undefined ? 'pr-5' : null` (site/src/components/atoms/ListRow.tsx:37) is one condition of two cases, which 08-styling allows | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/mois-des-darons | `pnpm --filter @borso-app/mois-des-darons run test:core --changed fa6357e8ac1e96dbde707975478317edb45062de --coverage --reporter=verbose` | 0 (13 files, 112 tests, coverage 100%, `countdown.core.test.ts`, `task-cache.core.test.ts`, `test-seed.core.test.ts` and `TasksPage.test.tsx` among them) | PASS |
| C02 | @borso-app/mois-des-darons | `pnpm --filter @borso-app/mois-des-darons run test:e2e --changed fa6357e8ac1e96dbde707975478317edb45062de --reporter=verbose` | 0 (1 file, 17 tests, `votes.controller.test.ts`) | PASS |
| C03 | @borso-app/mois-des-darons | `scripts/mutate-changed.sh 2f5a415ba062511307f9ebaff76aff61b557395a apps/mois-des-darons`, from the base of the branch so that it grades every gated file CI grades | 0 (9 files, 356 killed, 0 survived, score 100) | PASS |
| C04 | @borso-app/mois-des-darons | `pnpm --filter @borso-app/mois-des-darons run typecheck` | 0 | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | B8: no time on a vote that has not started, through the new countdown | `counts nothing down`, site/src/lib/countdown.core.test.ts:22, `expect(selectTimeLeft(null, new Date(CLOSES_AT))).toBeNull()` at :23. `shows no time on a vote nobody gave points to, then the time left once an admin does` in site/src/routes/TasksPage.test.tsx still passes on the screen | PASS |
| D02 | B2 and B3: of two first points sent at once, the earlier one starts the 24 hours | `starts the 24 hours at the points that came first`, api/src/tasks/votes.controller.test.ts:225, `toEqual({ kind: 'voting', closesAt: CLOSES_AT })` on both answers and on the list read afterwards | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None added or changed | Write path or per-process state | `git diff --name-only fa6357e8ac1e96dbde707975478317edb45062de..HEAD` lists two files under `api/`, both tests. The site files add no module-level state | PASS |

## Blocking findings

None.

## Non-blocking findings

None.

## Notes

- `ListRow` is shared, so every row without an `end` gains the right space, such as `Se déconnecter` (site/src/components/organisms/MeSettings.tsx:37) and a member an admin cannot manage (site/src/components/organisms/TeamPanel.tsx:45). No layout was measured here.

## Verdict: PASS
