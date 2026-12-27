# Technical validation — Archipel looks like its own icon, and every screen says what is happening

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: [`../plan/plan.md`](../plan/plan.md)
- Branch: claude/wonderful-ride-qsvrhg
- Base: 2999ec6e9469036d02f5b631999db4a7717d5aba
- Run at: 2026-12-26T23:33:00Z
- Round: 2
- Reviewed: fd7a6af980e146a4cf3f1cfc4e09b223381797fe
- Touched workspaces: `@borso-app/archipel`

This round reads only `git diff 2e89322f167712013aab94047e72c7916ac54870..HEAD`, the three fix commits after [round 1](./technical-validation-2026-12-26-2250.md). The other rows stand in that report and are left out. The fix commits carry no new scope: every source file they touch was in the round-1 diff.

0 new use cases routed to /visual-validation; the 9 of round 1 stay out of scope for this report. `S` is `apps/archipel/site/src` and `O` is `S/components/organisms`.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 13 | « A refused action always shows its sentence there » (the one behaviour the fix commits add to) | O/GameScreen.tsx:73-75, S/lib/refused-send.hook.ts:43 | `setSheet((open) => (open === 'build' ? null : open))`, called by `onRefused();` on each refusal. Every action of the game goes through this `send`: `play.mutate(` has one caller, refused-send.hook.ts:34. Seen in Chromium at 1280 by 720 on a cities game: the panel closes and « Ce n'est pas le moment. » reads in the log | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A25, blocking: the join screen lost the level of a bot | `56c4289e3` O/JoinScreen.tsx:72-78 draws ``concept={`bot-level.${bot.level}`}`` under each robot face | PASS |
| R02 | D41, blocking: no test held that content | `56c4289e3` O/JoinScreen.test.tsx:163 « shows the level of each robot under its face, and none under a player », which asserts `{ isRobot: true, icons: ['bot-level.expert'] }` and `['bot-level.beginner']`. Red probe: with the icon removed, the test fails | PASS |
| R03 | A24: the rules opened on a flat gradient | `d719b6cba` O/RulesViewer.tsx:30 `bg-transparent backdrop:bg-transparent`, with the screen and the navigation at `opacity-0!`. Seen in Chromium with WebGL at 375 by 540: the waves show behind the rules, and the text of the rules stays drawn | PASS |
| R04 | B04: the core spec said both one row and a 2 x 2 grid | `825b3c559` core-game/spec/spec.md:114 « every seat stands in one row, whatever the number of players and for a spectator too ». `grep '2 x 2'` on that file prints nothing | PASS |
| R05 | B05: two glossary entries wrapped badly | `825b3c559` VOCABULARY.md, « Board mark » and « Row of actions » are wrapped again | PASS |
| R06 | Note: can the build panel cover a refusal? | `825b3c559`. The claim holds: measured at 1280 by 720 on a cities game, the panel starts at 352 px and the sentence at 367 px (its text), so the panel covered it. The commit says about 359 px, which I infer is the top of the pinned box around that text | PASS |
| R07 | Dismissed: « Construire » leaves the row while a refusal shows on the phone. Reason: the own seat still opens the pieces | S/lib/build-access.core.ts:37 `isInOwnSeat: button === null`. Held by build-access.core.test.ts « leaves the row to the sentence of a refusal, even with a plan being placed » and GameSheets.test.tsx:176 | PASS |
| R08 | Dismissed: the panel comes back after a draft or an owed decision. Reason: the player never closed it, and one press closes it | O/GameScreen.tsx: a pressed row, a prepared action and a refusal all call `setSheet` and forget the panel, so only a panel left open comes back. `onToggleBuild={() => setSheet(build.isPanelOpen ? null : 'build')}` closes it in one press | PASS |
| R09 | Dismissed: 32 ms between two frames. Reason: 60 Hz needs the slack under 33.3 ms, and the excess is 1.25 images a second at 125 Hz | Computed: 1000 / 32 = 31.25, and a missed second frame at 60 Hz waits for the third, 50 ms, which is 20 images a second. sea-mode.core.test.ts:50-56 holds 30 frames on its listed screens and the 32 ms limit | PASS |
| R10 | Dismissed: the battery cost is not measured. Reason: the spec accepts it | spec.md, row « How the sea moves »: « Its cost on a phone's battery is not measured. » | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <the 10 changed .ts and .tsx files>` | exit 0, nothing printed | PASS |
| B02 | Type assertions and `any` | `grep -nwE 'any\|as' <changed files>` | Only `as const` (JoinScreen.tsx:29, RulesViewer.tsx:19, wide-table.test.tsx:262), no `any` | PASS |
| B03 | Standards checklist | The 6 changed source files and the 3 changed glossary entries, read against every `reviewer` bullet | No finding on the changed lines. « It closes on a refused action too » is true of the code | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run test:core --changed 2e89322f167712013aab94047e72c7916ac54870 --coverage --reporter=verbose` (16 files, 368 tests, among them JoinScreen, wide-table and refused-send) | 0 | PASS |
| C02 | @borso-app/archipel | e2e: not run: no api/ or domain/ file changed | - | PASS |
| C03 | @borso-app/archipel | `pnpm exec vitest run --config vitest.browser.config.ts short-phone --reporter=verbose` (the one changed browser file, 30 tests). The other browser files were not run | 0 | PASS |
| C04 | @borso-app/archipel | Every `*.utils.ts` of `site/`, `api/` and `domain/` has its sibling test | 0 missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 13. A refusal shows its sentence, with the pieces open on a wide table | O/wide-table.test.tsx:273 « closes the pieces when an action is refused, so its sentence is read in the log they covered », `expect(document.querySelectorAll('[data-build]')).toHaveLength(0)`. Red probe: without the closing, 4 rows stay and it fails | PASS |
| D02 | 16. The rules take the same sea | browser/short-phone.browser.test.ts:87 « lays the rules over the sea alone at $width px, and gives the focus back once they close », `toEqual(['rgba(0, 0, 0, 0)', 'none', 'rgba(0, 0, 0, 0)'])` and `toEqual(['0', '0'])`. Red probe: with `bg-lagoon` back, both widths fail | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None | Does the fix write to a database or keep state on the server? | `git diff --stat 2e89322f167712013aab94047e72c7916ac54870..HEAD -- apps/archipel/api apps/archipel/domain infra packages pnpm-lock.yaml` prints nothing | PASS |

## Blocking findings

None.

## Non-blocking findings

None.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- The coverage table of C01 printed no file (« Unknown% ( 0/0 ) »), so it proves nothing about the changed files. The red probes of R02, D01 and D02 stand in for it.
- The look of the level icons on the invitation was not seen in this round. For /visual-validation, with the refusal on a wide table.

## Verdict: PASS
