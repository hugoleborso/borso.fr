# Technical validation — Friction inventory of PR #595, the change since 966392ec0

- Spec: [`../inventory.md`](../inventory.md), rows 43 to 49, with the two dantotsus the diff writes
- Plan: none, a kaizen sweep has none
- Branch: claude/lessons-from-pr-595
- Base: 966392ec0ba4f03d70e3ddb8f1710d629e3b6b24
- Run at: 2026-12-26T20:31:07Z
- Round: 1
- Reviewed: 897d17a834a38dc006d01a1627a82566f483d848
- Touched workspaces: @borso-app/pragma, and the root for `scripts/`

The last review passed, so this is a round 1 on the revision made since. The other rows of the inventory stand in the earlier reports and are left out. Rows 45, 47, 48 and 49 are `no-op` and change no code. 1 use case routed to /visual-validation, the real tap on the arrow; out of scope for category D, although this review ran it once for A01.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Row 46, *Countermeasure* | "The row lets taps through, and its buttons take theirs" | apps/pragma/site/src/components/organisms/ConcertStage.tsx:136 | `className="pointer-events-none relative z-30 flex flex-wrap justify-end gap-1.5 px-2 pt-2 *:pointer-events-auto"`. At 667x375 a touch on the arrow led to `/sessions/<id>?view=details`, and each of the four buttons of the row is hit at its centre | PASS |
| A02 | Row 46, *Proof it can fail* | The check is silent on the fixed gear page and names the arrow with the old class | scripts/hooks/checks/screenshot-page-health.core.ts:13-24 | Run on the gear page: `[]`, then, with `pointer-events-none` removed, `nobody can tap "Concert · Sat, Jan 2, 2027 · Le Petit Ba", under an invisible div` | PASS |
| A03 | Row 46, *Eradication* | The check reports a control "covered by a box with nothing painted", and leaves out what covers on purpose | scripts/hooks/checks/screenshot-page-health.core.ts:18-22 | `const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);` never asks whether a scrolling list has clipped the control. **Failing case**: Pragma, `/setlists/<id>/order` with 25 songs at 375x553, not scrolled. The list shows from y 219 to 425. The drag button of song 6 has its centre at y 466, clipped by the list, and the point hits the transparent spacer `div.h-16.shrink-0` below. The hook prints `nobody can tap "Drag to reorder", under an invisible div` under "The page in that screenshot is broken [...] A validation row this screenshot evidences FAILs". Nothing covers that button, and it is hit normally once scrolled into view. Same at 390x650, 412x720 and 1280x720, and at each of three scroll positions. Every sound screen with a list of buttons that scrolls alone can fail this way. Introduced: this branch; Fix size: one file | FAIL (blocking) |
| A04 | Row 46, *Similar instances* | "the same check over 88 states of Pragma and Archipel [...] reports no other" | docs/dantotsus/the-way-back-under-an-empty-row.md | The sentence does not hold for Pragma once a setlist is longer than the screen, as A03 shows. The 88 states were not rerun, so the count itself is not contested. It needs a rerun with a long list after the fix of A03. Introduced: this branch; Fix size: one line | FAIL (non-blocking) |
| A05 | Row 46, *Limit* | "A cover that paints something is not reported" | scripts/hooks/checks/screenshot-page-health.core.ts:15-16 | Only `backgroundColor` and `backgroundImage` are read. **Failing case**: a button under an `<svg>` whose `<rect fill="red">` hides it answers `nobody can tap "Under a drawing", under an invisible rect`. The button is indeed out of reach, and the word "invisible" and the *Limit* are wrong. An `img`, a `canvas` or a text is read the same way, inferred from the same line. Introduced: this branch; Fix size: one line | FAIL (non-blocking) |
| A06 | Round 1950, A02, and the dantotsu of the scan | `[]` now speaks of the height only, and the *Limit* names the cut on the right of a page locked in width | docs/dantotsus/the-scan-that-answered-nothing-when-it-had-not-looked.md:68 and :84 | "For the height of a page, `[]` now means only that the scan looked and found nothing" | PASS |
| A07 | Row 46, *Causal chain* | PR #558 made the row as wide as the stage, on 24 December | git history | `git log -S"flex flex-wrap justify-end gap-1.5 px-2 pt-2"` gives `001fb2786 2026-12-24 [...] (#558)` alone | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the five changed source and test files | exit 0, nothing printed | PASS |
| B02 | Type assertions limited, no `any` | `grep -nw any` and `grep -nE ' as [A-Za-z]'` on the same files | No `any` in code. Assertions are `as const` at ConcertStage.tsx:48 and :56, both older than this diff | PASS |
| B03 | Standards checklist | `ConcertStage.tsx` and `screenshot-page-health.core.ts` read in full against every `reviewer` bullet, and the blueprint `organism-imperative-bridge` | No finding | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed 966392ec0ba4f03d70e3ddb8f1710d629e3b6b24 --coverage --reporter=verbose`, 11 files and 418 tests, `ConcertStage.test.tsx` among them | 0 | PASS |
| C02 | root | `pnpm exec vitest run scripts/hooks/checks/screenshot-page-health.core.test.ts scripts/hooks/checks/screen-fits.core.test.ts --reporter=verbose`, 2 files and 42 tests | 0 | PASS |
| C03 | @borso-app/pragma | e2e not run: no api/ or domain/ file changed | none | PASS |
| C04 | @borso-app/pragma | Each `*.utils.ts` has a sibling `*.utils.test.ts` | none missing | PASS |

## D. Test coverage of spec

Each line cited was broken on purpose, one at a time, and the file restored after.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | The empty part of the row lets a tap through, and its buttons take theirs | `'lets a tap through the empty part of its top row, which lies over the way back'` at ConcertStage.test.tsx:63, `contains('pointer-events-none')).toBe(true)` at :66 and `contains('*:pointer-events-auto')).toBe(true)` at :67. It fails with `pointer-events-none` removed | PASS |
| D02 | A control under a box with nothing painted is named | `'names a button under an invisible box'` at screenshot-page-health.core.test.ts:156, `toEqual(findings)` at :172 | PASS |
| D03 | A painted panel is left out | `'accepts a button under a painted box'` at :160, `'… under a picture'` at :161, `'… under a clear row of a painted panel'` at :162, `toEqual(findings)` at :172. Without the test of the paint, or without the walk to the parent, one fails | PASS |
| D04 | A bar pinned to the window is left out | `'accepts a button scrolled under a fixed bar'` at :163 and `'… a sticky bar'` at :164, same assertion. Fails without the test of the position | PASS |
| D05 | The backdrop of a menu is left out | `'accepts a button under the backdrop of a menu'` at :165, same assertion. Fails without the test of the height | PASS |
| D06 | Another control on top is left out | `'accepts a button under another control'` at :166, same assertion. Fails without `closest` | PASS |
| D07 | Only a control "in sight" is asked about | `'accepts a hidden button'` at :169 and `'accepts a button outside the window'` at :170 cover two ways to be out of sight. No test clips the control by a list that scrolls, the condition of A03, and the code answers it wrongly | FAIL (blocking) |
| D08 | The control is named by its `aria-label` when it has one | The button of the tests always answers `getAttribute: () => null`. **Failing case**: `control.getAttribute('aria-label') \|\|` removed keeps every test green, and a button holding only an icon is then reported as `nobody can tap ""`. Introduced: this branch; Fix size: one line | FAIL (non-blocking) |
| D09 | Round 1950, D04: the hook stays silent on a "not judged" answer | `'says nothing for a page a menu locks'` at screen-fits.core.test.ts:53. It fails with `FINDINGS` widened to `not judged` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep state on a server? | The diff holds no `*.service.ts`, `*.repository.ts` or `*.controller.ts`, and no file under an `api/` or `infra/`: its only application files are `ConcertStage.tsx` and its test | PASS |

## Blocking findings

- A03 — The page check calls a sound screen broken when a list that scrolls alone has clipped a button and what lies beyond the list is transparent. Pragma's order page does it at every size tried.
- D07 — No test clips a control by a scrolling list. The fix of A03 needs that case.

## Non-blocking findings

- A04 — "reports no other" does not hold for Pragma with a long setlist.
- A05 — A cover painted by an SVG shape is reported as invisible, against the dantotsu's *Limit*.
- D08 — No test names a control by its `aria-label`.

## Notes

- The 88 states, the three sizes of the arrow and the ten earlier visual runs named in the dantotsu were not replayed.
- Should `IMAGE_SCAN`, `NO_BROKEN_IMAGE` and `isScanBroken` keep their names, now that the scan also reads taps?

## Verdict: FAIL
