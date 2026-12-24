# Technical validation — Every Talos screen fits, with no unnecessary text

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none
- Branch: claude/serene-ptolemy-trx06m
- Base: 84be9767e96fa0e45718d65b4151732fa182f978
- Run at: 2026-12-23T19:51:15Z
- Round: 2
- Reviewed: a76d553d4fa5d8ff6dc3bc907a2012717014390b
- Touched workspaces: @borso-app/talos, and @borso-app/pragma through the test setup file both load

This round reads `git diff 84be9767e..a76d553d4` for `apps/talos` and `scripts/vitest-jsdom-missing-apis.js`. The rest of the range (archipel, `packages/shared`) has its own review. No commit message of the range dismisses a round-1 finding.

3 use cases routed to /visual-validation; out of scope for this report. They are the line left in a card on a real screen, the scroll by the keyboard on a real screen, and the room a long todo fills. Category A still measured them, because the diff had to be checked against the spec.

Paths are under `apps/talos/site/src/` unless they start at the root. "Probe" means this checkout's dev site opened in Chrome by a Playwright script, with texts put into the API answers at the network, at pixel ratio 1. The probe wrote nothing to the database.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | B19 | "a draft shows fewer recipients" when a shorter title is not enough | components/organisms/draft-board.core.ts:128 | `const nextCount = cardHeight < leastHeight ? droppedCount + 1 : droppedCount;`. Probe at 375 x 550, three long linked names, subject of 117 characters: two names and « +1 », one line of message. No name is dropped for one, two or three short names at 550, 568 and 667. Once settled, no DOM change in 2 s | PASS |
| A02 | B19 | "« +n » opens them all" | components/organisms/DraftRecipients.tsx:64 | `{recipients.map((recipient) => (` reads the full list. Probe: « +1 » opens a sheet of 3, which stays open when the screen grows | PASS |
| A03 | B19 | "A long todo without a commitment takes the free room of the screen" | components/organisms/TodoDetail.tsx:41 | `none: 'max-h-[max(3rem,calc(var(--screen-frame-height)-12.5rem))]'`. Probe with 9 sentences: the card ends 13 px above the end of the frame at 375 x 550 and 375 x 667, and nothing goes past the page | PASS |
| A04 | B19 | The same, with a source under the todo | components/organisms/TodoDetail.tsx:40 | `source: 'max-h-[max(3rem,calc(var(--screen-frame-height)-17rem))]'` leaves about 60 px to the source. Failing case, probe: a todo of 351 characters or more due tomorrow, whose source is a web address of 133 characters, at 375 x 667. The source needs 88 px and gets 61, so its third line is cut through the middle and the one source has to be scrolled. A source on one line fits. Introduced: this branch, inferred from the former 9rem cap on the title, which left the room. Fix size: one file | FAIL (non-blocking) |
| A05 | B19 | "A cut text never scrolls, with the keyboard either" | components/molecules/LongText.tsx:53, :63 | `overflow-clip` on both boxes. Probe: 30 presses of Tab on a memory page with 13 links, at 375 x 550, 375 x 667 and 1280 x 720. No element of the page has a scroll position | PASS |
| A06 | B19 | "A link the cut hides takes no focus" | lib/clipped-text.adapter.ts:41-47 | `link.toggleAttribute('inert', isHidden)`. Same probe: only the links above the cut take the focus | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A03, a draft to three people with long names shows an empty card | `a76d553d4` components/organisms/message-room.hook.ts:12 and DraftView.tsx:75. Probe with the same three names, linked, a link button and a subject of 117 characters: one line of message at 375 x 550, two at 568 and three at 667 | PASS |
| R02 | A11, the subject opens in the viewer in bold on lines of 24 px | `a76d553d4` components/organisms/DraftView.tsx:79 `in-data-text-viewer:text-reading`. Probe: 17 px, 28 px, weight 400 | PASS |
| R03 | A12, the first code block is cut 1 px into its last line | `a76d553d4` lib/clipped-text.adapter.ts:77 `document.fonts.addEventListener('loadingdone', onChange)`. Probe in a fresh context, with the fonts at once and held for 1.5 s: the cut is at 518 and crosses no line | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the changed Talos files and the setup file | exit 0, nothing printed | PASS |
| B02 | Type assertions and `any` | `grep -nP` on the changed modules, and the diff read | only `as const` | PASS |
| B03 | Standards checklist | the 7 changed source files read against the `reviewer` bullets; no `VOCABULARY.md` or `INVARIANTS.md` changed | No finding. The two pixel constants of `draft-board.core.ts` are an accepted limit | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/talos | `pnpm --filter @borso-app/talos run test:core --changed 84be9767e96fa0e45718d65b4151732fa182f978 --coverage --reporter=verbose` | 0. 22 files and 223 tests passed, coverage 100 %. It names `message-room.hook.test.tsx`, `DraftView.test.tsx`, `DraftRecipients.test.tsx`, `TodoDetail.test.tsx`, `LongText.test.tsx`, `draft-board.core.test.ts`, `todo-list.core.test.ts` and `clipped-text.adapter.test.ts` | PASS |
| C02 | @borso-app/talos | e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/talos | `scripts/mutate-changed.sh 84be9767e96fa0e45718d65b4151732fa182f978 apps/talos` | 0. 222 mutants killed, 1 timed out, 0 survived | PASS |
| C04 | @borso-app/pragma | in `apps/pragma`, `pnpm exec vitest related --run --project core site/src/components/atoms/AutoGrowTextarea.tsx` | 1. 22 tests failed in 10 files, 195 passed. `TypeError: Cannot read properties of undefined (reading 'then')` at `apps/pragma/site/src/components/atoms/AutoGrowTextarea.tsx:36`. Cause: `scripts/vitest-jsdom-missing-apis.js:19` now sets `Document.prototype.fonts = new EventTarget()`, which has no `ready`. `apps/pragma/vitest.config.ts:75` loads that file, and the text field reads `fonts.ready.then` once `'fonts' in document` is true. With only that block removed, the same command exits 0 with 217 tests passed. Introduced: this branch. Fix size: one line | FAIL (blocking) |
| C05 | @borso-app/talos | each `*.utils.ts` has a sibling test | a search of `apps/talos` found none without one | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | A draft shows fewer recipients when the message has no room | `it('drops names until the message shows a line, and takes them back with the room')` at components/organisms/DraftView.test.tsx:162; `not.toContain('Bruno')` at :193, `toContain('AliceBrunoCarole')` at :198 | PASS |
| D02 | « +n » counts the names left out | `it('drops names on a low screen and counts them, down to the count alone')` at components/organisms/draft-board.core.test.ts:129; `toEqual({ shown: ['a', 'b'], hiddenCount: 1 })` at :130 | PASS |
| D03 | « +n » opens them all | components/organisms/DraftRecipients.test.tsx:33 clicks « +2 »; `expect(chips).toHaveLength(6)` counts the 2 on the draft and the 4 in the sheet. The sheet reads the same full list whatever was dropped | PASS |
| D04 | A long todo without a commitment takes the free room | `it('gives a long title the free room of the screen when no commitment is under it')` at components/organisms/TodoDetail.test.tsx:139; the class at :146. The room itself is routed to /visual-validation | PASS |
| D05 | A cut text never scrolls | `it('cannot scroll a cut text, so the focus on a link leaves its first line in place')` at components/molecules/LongText.test.tsx:76; `toContain('overflow-clip')` at :85 | PASS |
| D06 | A link the cut hides takes no focus | `it('takes the focus away from the links the cut hides, and gives it back with the room')` at lib/clipped-text.adapter.test.ts:170; `toEqual([false, true, false])` on `inert` at :188 | PASS |
| D07 | The cut is measured again once the fonts are in | `it('measures again once the fonts have loaded, until it is detached')` at lib/clipped-text.adapter.test.ts:156; `toBe(true)` at :163 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None | Does the diff write to a database or keep state? | The `--stat` of the range names no file under `apps/talos/api` or `apps/talos/domain`. The changed site modules hold no module-level `let`, `Map` or `Set` | PASS |

## Blocking findings

- C04: the `fonts` stand-in added to the shared test setup has no `ready`, so 22 Pragma tests that passed now fail.

## Non-blocking findings

- A04: under a long todo, a source of three lines is cut through its last line at 375 x 667 and has to be scrolled.

## Notes

- Only the Pragma tests related to `AutoGrowTextarea.tsx` were run, not the whole Pragma suite. Talos and Pragma are the only two apps whose `vitest.config.ts` loads the setup file.

## Verdict: FAIL
