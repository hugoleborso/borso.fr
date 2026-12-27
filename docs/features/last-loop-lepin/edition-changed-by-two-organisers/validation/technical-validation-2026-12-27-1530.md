# Technical validation — A deleted edition takes no write, and a runner is told what was refused

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (the brief passes `none`)
- Branch: claude/simultaneous-writes
- Base: 9036848c03cf9f5953b0b444ccd8a75f16f89af0
- Run at: 2026-12-27T13:26:39Z
- Round: 1
- Reviewed: 7563016ffae1eab09621d1f796a054e212d20d83
- Touched workspaces: `@borso-app/last-loop-lepin`

This is round 1 on the revision made since [`technical-validation-2026-12-27-1430.md`](./technical-validation-2026-12-27-1430.md), which passed. One commit of the range changes code, `7563016ff`. It moves the choice of the failure said on the live page to a file of its own, inlines one constant in `SpectatorPage.tsx`, and extends the test of behaviour 19b. The spec did not change. The rows for the rest of the spec stand in the earlier reports. No commit message since the previous report dismisses a finding.

1 use case routed to /visual-validation; out of scope for this report. It is the pixel part of behaviour 19b, already routed by the previous report.

Paths are relative to `apps/last-loop-lepin/`. "Red when" means the line was broken in this worktree, three test files were run and at least one test failed, and the file was restored. 6 such probes were run, and all 6 turned a test red. The files are `ShotgunPage.test.tsx`, `offline-writes.test.tsx` and `live-failure.core.test.ts`.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 17 | Only the refusal of the last action tried shows on the live page, unchanged by the move | site/src/components/organisms/live-failure.core.ts:16-18 | `if (latestAction === 'follow' && hasFollowFailed) return 'follow.failed';` then `if (latestAction !== 'sheet-alert' \|\| isSheetOpen) return null;`. The types and the body are those removed from `live-feed.core.ts`, and only the blueprint mark is new | PASS |
| A02 | Behaviour 17 | The page, the sheet, the feed and the punch dialog still share one record of the last action | site/src/routes/SpectatorPage.tsx:85-87 | `const liveAction = { latestAction, onAttempt: setLatestAction, sheetBell };`, still spread on the four. The components change by their import only | PASS |
| A03 | Behaviour 17 | The account that decides who may punch reads the same after the inlining | site/src/routes/SpectatorPage.tsx:88 | `const account = useSignedInAccount().data?.account ?? null;`. `signedIn` had no other use | PASS |
| A04 | Behaviour 19b | The list gives its room for a changed detail that is on screen, and no longer than that | site/src/components/organisms/RunnerProfileForm.tsx:79; ShotgunForm.tsx:243 | `data-refusal={shownFailure}`, where `const shownFailure = isLatestAction ? failure : null;`. The code is unchanged, and a test now holds it (D03) | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist, 01: "a file name says what the file holds" (B01 of the previous report) | The new file and the one it leaves, read in full | `live-failure.core.ts` holds `LiveAction`, `LiveFailureKey`, `LiveFailures` and `selectLiveFailureKey`. `live-feed.core.ts` holds the feed alone. No import of the moved names from the old file is left | PASS |
| B02 | Blueprint of the new file | `scripts/blueprint.sh show core-view-projection` | `// @FollowsBlueprint core-view-projection` at live-failure.core.ts:11. The function is pure and returns the key the component draws, as the blueprint asks | PASS |
| B03 | Standards checklist, other bullets | The seven changed source files, read in full | No finding. No text key, route, effect, library or style is added | PASS |
| B04 | Lint, types, unused code | `pnpm exec oxlint --type-aware apps/last-loop-lepin`, `pnpm --filter @borso-app/last-loop-lepin run typecheck`, `pnpm exec knip` | All exit 0 | PASS |
| B05 | No type assertion beyond `as const` and `as unknown`, no `any` | `grep -nwE "any\|as [A-Z]\w+"` on the changed files | No match | PASS |

## C. Tests pass

`scripts/pre-push-passed.sh` printed nothing and exited 1, so the run was made here.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:core --changed 9036848c03cf9f5953b0b444ccd8a75f16f89af0 --coverage --reporter=verbose` | 0 (7 files, 218 tests, 100 % of statements, branches, functions and lines on the two core files; `live-failure.core.test.ts`, `live-feed.core.test.ts`, `ShotgunPage.test.tsx` and `offline-writes.test.tsx` are among them) | PASS |
| C02 | @borso-app/last-loop-lepin | e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/last-loop-lepin | every `*.utils.ts` has a sibling `*.utils.test.ts` | none missing | PASS |

The range changes no lockfile and holds no merge.

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 17: only the refusal of the last action tried shows on the live page | `says the failure of the latest action alone`, site/src/components/organisms/live-failure.core.test.ts:9. `expect(selectLiveFailureKey('feed-alert', everything)).toBeNull();`. The three tests moved with the function, unchanged. Red when a failed follow, or failed alerts, show whatever the last action is | PASS |
| D02 | 17: alerts refused in the sheet are said once on the live page after it closes | `says the latest failure alone on the live page once the follow sheet is closed`, site/src/offline-writes.test.tsx:936. `expect(listAlerts()).toEqual([french.push.failed]);`. Red when `isSheetOpen` is ignored | PASS |
| D03 | 19b: the list takes its room back once another action is pressed, in the details and in the bib | `takes the room of a detail changed meanwhile in $form from the list of the clicks, and from it alone`, site/src/routes/ShotgunPage.test.tsx:213. After `nextAction` is pressed and `nextRefusal` is on screen, `expect(isRoomGiven()).toBe(false);`. Red in each form with `data-refusal={failure}`, the probe that stayed green in the previous report | PASS |
| D04 | 19b: a changed detail takes the room, and another refusal does not | Same test, `expect(isRoomGiven()).toBe(true);` after the changed detail and `toBe(false)` after `request-withdrawn`. `isRoomGiven` now searches the document rather than the ancestors of the list. The two are equal, since `html` is an ancestor of the list | PASS |
| D05 | 17: a punch drops the refusal of a follow once it is confirmed | `drops the refusal of a follow once a runner punches, and not when the question opens`, site/src/offline-writes.test.tsx:984. `expect(listAlerts()).toEqual([]);`. Red when `account` reads null, so it also holds A03 | PASS |
| D06 | 19b: the two lines, the 48 px list that scrolls, the button above the bar | none here | routed to /visual-validation |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None | Does the revision write to a database or keep state on the server? | `git diff 9036848c0..HEAD --name-status` lists no `*.service.ts`, `*.repository.ts` or `*.controller.ts`, and no file of `api/` or `domain/`. No module-level variable is added | PASS |

## Blocking findings

- None.

## Non-blocking findings

- None.

## Notes

- This revision changes no style and no drawn output, by reading the diff. It gives `/visual-validation` nothing new to look at. D06 stands as the previous report routed it.
- The previous report asked two questions this revision does not touch. They are the button of the bib under the bar after a refused claim whose click expired or after refused alerts, and refused alerts that stay when the follow sheet opens again. The commits answer neither.
- Mutation testing was not run here, as the session and CI own it.

## Verdict: PASS
