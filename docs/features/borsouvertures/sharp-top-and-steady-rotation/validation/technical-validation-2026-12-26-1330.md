# Technical validation — A sharp top and a steady screen after a rotation

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1)
- Branch: claude/funny-davinci-zqb4v7
- Base: c04020773ac89c3c340fa56f9f7a131cea2da38b
- Run at: 2026-12-26T13:20:00Z
- Round: 2
- Reviewed: a92c7ba131daf22bbb2da365e6f958438a91ae6e
- Touched workspaces: @borso-app/borsouvertures

This round reads only `bcc124be136ee7acc184e7ace4d2227e41272203..a92c7ba131daf22bbb2da365e6f958438a91ae6e`, one commit. The other rows stand in [`technical-validation-2026-12-26-1300.md`](technical-validation-2026-12-26-1300.md). The commit dismisses no finding and carries no new scope.

The three findings of round 1 are fixed in the app. The blocking finding left is the test of the first one, which passes with the fix removed.

The use cases routed to /visual-validation are those of round 1; out of scope for this report.

The probes ran in headless Chromium with real mouse clicks and key presses, against `scripts/dev-server.sh`. Every file changed for a probe was put back, and `git status` is clean.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 12 | The long list of games still scrolls, with the keys too | apps/borsouvertures/site/src/components/organisms/TrainerShell.tsx:54 | `focusForTheKeyboard(document.querySelector<HTMLElement>('[data-app-scroll]'));`. See R01 | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A10, blocking: the keys scroll nothing after a click on a tab | `a92c7ba13` apps/borsouvertures/site/src/components/organisms/TrainerShell.tsx:54. Same case, 500 games at 1280×800, *Games* clicked: PageDown 700, ArrowDown 740, End 43709, the figures of the base. *Train* at 1280×450: PageDown 127, as the base. PageDown also scrolls after *Back* from a game (700) and after *Settings* closes (700). The test of this fix is D01 | PASS |
| R02 | B04, non-blocking: a hidden word lets code move `#root` | `a92c7ba13` apps/borsouvertures/site/src/styles/tokens.css:983 `overflow: clip;`, and `relative` at DeckLineRow.tsx:23 and GameWaitingBadge.tsx:27. At 390×844 with 13 learned lines, `#root` has a `scrollHeight` of 844 for 844. `scrollIntoView()` on the last mark scrolls the shell to 489 and leaves the tab bar at 788. With a hidden text that has no positioned parent, `scrollIntoView()` and `scrollTop = 300` both leave `#root` at 0. This also holds the commit's claim "nothing can move it" for these two ways | PASS |
| R03 | B05, non-blocking: the check on `fixed` does not read `index.html` | `a92c7ba13` apps/borsouvertures/site/src/styles/tokens.test.ts:114. With `<div class="fixed inset-x-0 bottom-0">` added to `index.html`, the test fails: `expected [ 'lib/motion.setup.ts', 'index.html' ] to deeply equal [ 'lib/motion.setup.ts' ]`. DESIGN.md:48 now names the two exceptions | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <5 changed .ts and .tsx files>` | exit 0, nothing printed | PASS |
| B02 | No type assertion beyond `as const` and `as unknown`, no `any` | `grep -nwE "any\|as"` on the same files | Only `as const`, at GameWaitingBadge.tsx:8 and :21 and TrainerShell.tsx:66 | PASS |
| B03 | Types | `pnpm --filter @borso-app/borsouvertures run typecheck` | exit 0 | PASS |
| B04 | Standards checklist | the fix read against every `reviewer` bullet | No finding besides D01 | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/borsouvertures | `pnpm --filter @borso-app/borsouvertures run test:core --changed bcc124be136ee7acc184e7ace4d2227e41272203 --coverage --reporter=verbose` | 0, 29 files and 147 tests, among them `OpeningTrainerPage.turn.test.tsx`, `tokens.test.ts`, `GameList.test.tsx`, `GamesScreen.test.tsx` | PASS |
| C02 | @borso-app/borsouvertures | e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/borsouvertures | every `*.utils.ts` has its `*.utils.test.ts` | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 12: after a click on a tab, the keys go to what scrolls | `gives the keys of a computer to what scrolls, from the first screen and after each tab` at apps/borsouvertures/site/src/routes/OpeningTrainerPage.turn.test.tsx:98 never sets up the condition. `pressButton` (trainer-page.test-utils.tsx:104) calls `button.click()`, which does not move the focus, so the shell still holds the focus it got when it mounted. **Failing case:** delete TrainerShell.tsx:54, the whole fix of A10, and the 5 tests of the file still pass, while a real click leaves the focus on the tab. With `await userEvent.click(screen.getByRole('button', { name: 'Games' }))` in place of `pressButton('Games')`, the test fails without the fix (`expected <button type="button" …> to be <div tabindex="-1" …>`) and passes with it. Both were run. Introduced: this branch; Fix size: one line | FAIL (blocking) |
| D02 | 10 and 11: the root cannot scroll, and no bar is `fixed` | `never scrolls itself, and holds each bar in its root` at tokens.test.ts:103, `expect(readBaseRule('#root')).toContain('overflow: clip;')` at :107. `fixes nothing to the window but …` at :112, `toEqual(['lib/motion.setup.ts'])` at :120 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep state? | The commit changes no `api/` file, no `*.service.ts`, `*.repository.ts` or `*.controller.ts`, and adds no module-level variable | PASS |

## Blocking findings

- D01 — The test of the keyboard fix passes with the fix removed, because `button.click()` does not move the focus. One line with `userEvent.click` makes it fail as it should.

## Non-blocking findings

- none

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- D01 is typed blocking because category D fails a case no test covers. Nothing is wrong on the screen today.
- Is the new place of the focus wanted for someone who moves with the Tab key? Enter on the *Train* tab now gives the focus to the shell, with no outline, and the next Tab lands on *Settings* at the top instead of the next tab of the bar. No spec line or standard covers it.
- The coverage summary of C01 reads `0/0` again: the run measured no file.

## Verdict: FAIL
