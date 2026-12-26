# Technical validation — A sharp top and a steady screen after a rotation

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1)
- Branch: claude/funny-davinci-zqb4v7
- Base: c04020773ac89c3c340fa56f9f7a131cea2da38b
- Run at: 2026-12-26T13:09:50Z
- Round: 1
- Reviewed: bcc124be136ee7acc184e7ace4d2227e41272203
- Touched workspaces: @borso-app/borsouvertures

The spec says behaviours 1 to 4, 8 and 9 are already in production. This diff changes nothing for 1 to 4, so they have no row. Behaviours 8 and 9 have one, because the new shell carries their layout.

7 use cases routed to /visual-validation; out of scope for this report.

The probes named below ran in headless Chromium against `scripts/dev-server.sh`, on the branch and then on the site sources of the base. No iPhone was available here.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 5 | After a turn there and back, the place and the height are the same | apps/borsouvertures/site/src/styles/tokens.css:980 | `#root { position: relative; height: 100svh; overflow: hidden; }`. Probe 390×844 → 844×390 → 390×844 on a deck scrolled to 200: tab bar `0,788,390,844` before and after, shell `scrollTop` 200 throughout | PASS |
| A02 | 7 | The card, the answer and the line being played stay | apps/borsouvertures/site/src/games/list-window.hook.ts:6 | The only `resize` readers are this hook and `lib/clipped-text.hook.ts:4`. Neither writes to a session store, and nothing reads the orientation of the phone | PASS |
| A03 | 8 | *Coach* fits a phone held sideways with no scroll | apps/borsouvertures/site/src/components/organisms/TrainerShell.tsx:24 | `max-roomy:has-[[data-coach-scene]]:[container:screen/size]`. Probe at 844×390: shell 390 high, content 390 | PASS |
| A04 | 9 | The layout of one-glance-screens does not change | apps/borsouvertures/site/src/components/organisms/TrainerShell.tsx:21 | `flex flex-col h-full overflow-x-hidden overflow-y-auto`. The content height of 22 screens and tabs is the same on the base and on the branch, at 375×667 and at 844×390 | PASS |
| A05 | 10 | The tab bar is held in the root, not to the window | apps/borsouvertures/site/src/components/molecules/TabBar.tsx:29 | `absolute inset-x-0 bottom-0 z-20` | PASS |
| A06 | 10 | Every other bar held to an edge follows | apps/borsouvertures/site/src/components/atoms/ActionBar.tsx:13 | `'absolute inset-x-0 z-10 bottom-[calc(var(--spacing-tab-bar)+env(safe-area-inset-bottom))]` | PASS |
| A07 | 10 | An open sheet follows | apps/borsouvertures/site/src/components/atoms/Modal.tsx:17 | `'absolute mt-auto mb-0 …'` and `'backdrop:absolute backdrop:bg-scrim …'`. Probe: the backdrop covers 390×844, 844×390, then 390×844 | PASS |
| A08 | 10 | The goal screen follows | apps/borsouvertures/site/src/components/molecules/TrainingGoalReached.tsx:44 | `absolute inset-0 z-40 flex flex-col overflow-hidden bg-goal` | PASS |
| A09 | 11 | The app never moves the page after a turn | apps/borsouvertures/site/src/games/game-list-place.store.ts:31 | `if (appScroll !== null) appScroll.scrollTop = scrollTop;` is the only scroll write besides the sign-in field, and it runs when the list mounts, never on a turn | PASS |
| A10 | 12 | The long list of games still scrolls | apps/borsouvertures/site/src/components/molecules/TabBar.tsx:29, TrainerShell.tsx:69 | The wheel scrolls it. The keys do not once a tab was clicked. **Failing case:** 500 games, window 1280×800, fresh load, click the *Games* tab, press PageDown, ArrowDown, then End → `scrollTop` stays 0, 0, 0. The base gives 700, 740, 43709. *Train* at 1280×450 does the same: PageDown gives 0, the base 127. The clicked tab keeps the focus, and its containing block is `#root`, which skips the shell, so the keys find nothing to scroll (cause inferred). `focusForTheKeyboard` runs only when the shell mounts. The spec's list of what the new shape drops does not name this | FAIL (blocking) |
| A11 | 12 | It draws only the rows near the screen | apps/borsouvertures/site/src/games/list-window.hook.ts:5 | `window.addEventListener('scroll', onChange, { capture: true });`. Probe: after a wheel of 3000 px, 32 rows drawn, 21 to 52 | PASS |
| A12 | 12 | It comes back to its place after a game is closed | apps/borsouvertures/site/src/games/game-list-place.store.ts:14 | `scrollTop: document.querySelector(APP_SCROLL)?.scrollTop ?? 0`. Probe: 3000 before opening a game, 3000 after *Back* | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <15 changed .ts and .tsx files>` | exit 0, nothing printed | PASS |
| B02 | No type assertion beyond `as const` and `as unknown`, no `any` | `grep -nwE "any\|as"` on the changed files | Only `as const`, at TrainerShell.tsx:65 and list-window.hook.test.tsx:28 | PASS |
| B03 | Types | `pnpm --filter @borso-app/borsouvertures run typecheck` | exit 0 | PASS |
| B04 | DESIGN.md, changed here: "**The page never scrolls, the shell does.**" | `#root` against the hidden texts of a list | `<span className="sr-only">{t('decks.learned')}</span>` at apps/borsouvertures/site/src/components/molecules/DeckLineRow.tsx:25 is `absolute` with no positioned parent, so it now hangs from `#root` and stays outside the scroll of the shell. **Failing case:** at 390×844, a deck with its 13 lines learned gives `#root` a `scrollHeight` of 1148 for 844. With the same markup added to the last row, `scrollIntoView()` on it moved `#root` by 317 px, and the tab bar went from 788 to 471. The wheel does not bring it back, because `#root` is `overflow: hidden`. Tab, the wheel and `window.find` did not trigger it. Introduced: this branch; Fix size: one line, `relative` on the parent, or `overflow: clip` on `#root` | FAIL (non-blocking) |
| B05 | Standards checklist, 10-testing: "a test name states the behaviour and the condition" | read in full | `fixes nothing to the window but the points in flight` at apps/borsouvertures/site/src/styles/tokens.test.ts:111 reads only `src/**`. **Failing case:** apps/borsouvertures/site/index.html:19 holds a `fixed inset-x-0 top-0` strip, and the test passes. A visible bar added there as `fixed` would pass too. DESIGN.md says "never `fixed`" with no exception for the strip. Introduced: this branch; Fix size: one file | FAIL (non-blocking) |
| B06 | Standards checklist, the other `reviewer` bullets | the 7 changed source files read in full | No other finding. The new height is on `svh`, and `dvh` stays on the sheet only | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/borsouvertures | `pnpm --filter @borso-app/borsouvertures run test:core --changed c04020773ac89c3c340fa56f9f7a131cea2da38b --coverage --reporter=verbose` | 0, 35 files and 180 tests, among them `OpeningTrainerPage.turn.test.tsx`, `OpeningTrainerPage.daily-goal.test.tsx`, `tokens.test.ts`, `list-window.hook.test.tsx`, `GamesScreen.test.tsx`, `TrainingSummary.test.tsx` | PASS |
| C02 | @borso-app/borsouvertures | e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/borsouvertures | every `*.utils.ts` has its `*.utils.test.ts` | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 5: the same position after a turn there and back | `leaves the games where they were, and never moves the page itself` at OpeningTrainerPage.turn.test.tsx:112; `expect(getShell().scrollTop).toBe(500)` at :120. Header, board, panel, height and band: routed to /visual-validation | PASS |
| D02 | 5: after two turns in a row, during a move, or with a sheet open | routed to /visual-validation | PASS |
| D03 | 6: a tap after a rotation reaches what is under the finger | routed to /visual-validation | PASS |
| D04 | 7: the card and the answer stay | `keeps the card and the answer of a session` at OpeningTrainerPage.turn.test.tsx:102; `expect(screen.getByRole('main').innerHTML).toBe(answered)` at :109 | PASS |
| D05 | 7: the line being played stays | **structural:** a turn sends `resize`, and its only readers are list-window.hook.ts:6 and clipped-text.hook.ts:4, which write no state | PASS |
| D06 | 8: *Coach* fits sideways | routed to /visual-validation | PASS |
| D07 | 9: the layout does not change | routed to /visual-validation | PASS |
| D08 | 10: no layout in between, for the tab bar and the action bar | `holds the tab bar, the action bar and the sheet to the root, not to what scrolls` at OpeningTrainerPage.turn.test.tsx:79; `expect(listHoldersBelowTheRoot(tabBar)).toEqual([])` at :83 and the action bar at :95. The first layout itself: routed to /visual-validation | PASS |
| D09 | 10: an open sheet | same test; `toMatch(/^absolute .*backdrop:absolute /)` at :86 | PASS |
| D10 | 10: the goal screen | `makes today unfinished, keeps yesterday lit, and celebrates once past the new goal` in OpeningTrainerPage.daily-goal.test.tsx; `toMatch(/^absolute inset-0 /)` at :135 and `holders).toEqual([])` at :136 | PASS |
| D11 | 11: the app never moves the page after a turn | OpeningTrainerPage.turn.test.tsx:118, `expect(moveThePage).not.toHaveBeenCalled()` | PASS |
| D12 | 12: the list scrolls under the tab bar | routed to /visual-validation. The keys of a computer are A10: `gives the keys of a computer to what scrolls, from the first screen` at OpeningTrainerPage.turn.test.tsx:98 checks the first screen only, never after a tab is clicked | PASS |
| D13 | 12: only the rows near the screen are drawn | `draws other rows on a scroll, until the list leaves` at list-window.hook.test.tsx:28; `toBe('32 to 64')` at :40. `draws the newest ones only` at GamesScreen.test.tsx:195; `toHaveLength(32)` at :199 | PASS |
| D14 | 12: back to its place after a game is closed | `comes back to the place of the list after a game is closed` at OpeningTrainerPage.turn.test.tsx:123; `expect(getShell().scrollTop).toBe(500)` at :129 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep server state? | `git diff --stat <base>...HEAD -- '*.service.ts' '*.repository.ts' '*.controller.ts'` prints nothing, and no api/ file changed. The one module-level record touched, `store` at game-list-place.store.ts:10, lives in one browser tab | PASS |

## Blocking findings

- A10 — After a click on a tab, PageDown, ArrowDown and End no longer scroll the games or *Train*. They did on the base.

## Non-blocking findings

- B04 — The hidden word "learned" of a deck line makes `#root` 304 px taller than the screen, so the page can be moved by code and not moved back.
- B05 — The test that forbids `fixed` does not read `index.html`, where the top strip is `fixed`.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- Can VoiceOver on the iPhone move `#root` when it reads the hidden word of B04? No iPhone was available here.
- *Train* is 577 px high in 390 at 844×390, so it scrolls sideways. The base measures the same, and the spec speaks of *Coach* only.
- The spec's figures from the iPhone simulator (12 turns of 12 on production, 0 of 11 on the branch) were read, not run again.
- The coverage summary of C01 reads `0/0`: the run measured no file.

## Verdict: FAIL
