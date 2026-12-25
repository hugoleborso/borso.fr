# Technical validation — What a member enters in pragma survives the network

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: [`../plan/plan.md`](../plan/plan.md)
- Branch: `claude/pensive-gates-gch1fz`
- Base: f9fd4cd76015aa7ecb20b8b440eb71837e77fa6d
- Run at: 2026-12-24T14:54:00Z
- Round: 2
- Reviewed: a33eb7fbc2fa13879439d0f810933e2341620027
- Touched workspaces: `@borso-app/pragma`, its site only

This round reads `4d943edea95519318c236ba9fe5c72dd3c012a33..HEAD`, which is one commit, `a33eb7fbc`, with no merge. The blocking defect of the previous report (12:20) is fixed. The same commit brings a new one, on the energy bars.

The commit also answers the visual reports of 12:20 of `screens-fit` and `december-quality-pass`, and amends behaviour 33 of `screens-fit`. The *Spec ref* names the spec when it is not this one. The other rows of the specs stand in the earlier reports. The commit message dismisses no finding.

6 claims routed to /visual-validation; out of scope for this report. They are the opaque bar of the stage, the width kept when a refusal is opened, the layout of a low screen with the install banner, the dragged row of a vote drawn above the others, the background of the closing buttons on a computer, and the scroll of the page from the energy bars. Nothing here says they hold.

`S` is `apps/pragma/site/src`. "Red probe" means the code was changed, the test run, and the file restored. No probe is left in the tree.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 33 of `screens-fit` | "the page scrolls [...] from a finger that starts anywhere", now from the energy bars too. A scroll must not change what it starts on | S/components/atoms/EnergyMeter.tsx:111, with 73 to 84 and 126 | `'flex cursor-ew-resize touch-pan-y select-none items-center'` gives the vertical swipe to the page, while `continueGesture` still calls `onChange(next)` on any `pointermove` 16 px sideways, without comparing it to the vertical travel, and `onPointerCancel={closeGesture}` does not undo it. **Failing case:** `/setlists/<id>/order` at 375 x 553, a finger on the bars of the first song, first move 20 px right and 50 px up. Chromium with real touch events reports `pointerdown, touchstart, touchmove, pointercancel, touchend`, so the browser took the gesture as a scroll. The energy goes from 3 to 4, and still reads 4 after a reload. The page of a song does the same, 4 to 5. See B04 for the limits of the case | FAIL (blocking) |
| A02 | 8 | "The refused change stays until the member drops it", and a refusal is said in one place | S/components/molecules/RefusedChanges.tsx:27 and 47 | `const isWholeAbove = isAlone && !hasTypedWords(first);` then `<RefusedChangeActions change={first} {...controls} />`. A lone refusal with nothing typed shows its cross, and "Send again" when it was set aside, without "Show" | PASS |
| A03 | 8 | "the sentence shows what was typed behind "Show"", for every word and number | S/components/molecules/refused-change.core.ts:93 | `return typedTexts.length + typedNumbers.length > 0;`, the same two lists `RefusedChangeNotice.tsx` prints, so "Show" goes only when it had nothing to print | PASS |
| A04 | 33 of `screens-fit`, amended by this commit | "Under 608 px high, or under 704 px with the install banner, a screen is low" | S/styles/tokens.css:34, S/components/molecules/InstallBanner.tsx:18 | `@media (height < 44rem) { html:has([data-install-banner]) & {`, and 44rem is 704 px. The rule is in the style sheet the browser loaded. Its effect on the layout is routed | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A01, the page of a refused new song says it is no longer in the catalog | `a33eb7fbc` S/i18n/en.json:209, `"This song cannot be found."`, and fr.json:209, `"Ce morceau est introuvable."`. `SongDetailPage.tsx:72`, `SongScenePage.tsx:65` and `SongEditPage.tsx:131` read this one key | PASS |
| R02 | D01, no test renders that page | `a33eb7fbc` S/lib/kept-writes.test.tsx:416, "opens the page of a refused new song without saying that the song was deleted", `expect(page.container.textContent).toContain('This song cannot be found.');` (439). Red probe with the old sentence: it fails | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 14 changed `.ts` and `.tsx` files | exit 0, nothing printed | PASS |
| B02 | Assertions limited to `as const` and `as unknown`, no `any` | grep on the same files | only `as const`, and English words in test titles | PASS |
| B03 | Types | `pnpm --filter @borso-app/pragma run typecheck` | exit 0 | PASS |
| B04 | Standards checklist, `05-frontend-architecture.md`: "a control taking a drag or a slide writes nothing on `pointerdown`. [...] The write belongs [...] on the first `pointermove` that has travelled further along the control's own axis than across it for a slide." | `EnergyMeter.tsx` read in full | `if (next === null \|\| next === value) return;` then `onChange(next);` at EnergyMeter.tsx:82 and 83. Same defect as A01. It is the one of `docs/dantotsus/a-control-that-wrote-before-the-gesture-was-decided.md`, which counts on `touch-none` for this file. Limits: the first move must go 16 px sideways or more. Slower swipes, whose first move was 3 to 13 px sideways, wrote nothing. Introduced: the missing comparison is pre-existing, the scroll it now meets is this branch's. Fix size: one file, and its test | FAIL (blocking) |
| B05 | Standards checklist, the other files | `BottomActions`, `InstallBanner`, `RefusedChangeActions`, `RefusedChangeNotice`, `RefusedChanges`, `refused-change.core` and `VoteProposalRow` read in full. `SetlistScenePage`, whose change is one class name, read through its diff. No `VOCABULARY.md` or `INVARIANTS.md` changed | no finding | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed 4d943edea95519318c236ba9fe5c72dd3c012a33 --coverage --reporter=verbose` | 0, 122 files, 1094 tests, coverage 100%. It ran `kept-writes.test.tsx`, `RefusedChangeNotice.test.tsx` and `refused-change.core.test.ts` | PASS |
| C02 | @borso-app/pragma | `test:e2e` | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/pragma | every `*.utils.ts` has a sibling test | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 33 of `screens-fit`: a scroll that starts on the energy bars leaves the energy as it was | (none found). The only test that renders `EnergyMeter` by name is S/screens-fit.test.tsx:109, on the width of its number. A probe with `pointerDown` at (100, 400), `pointerMove` to (118, 350), then `pointerCancel`, on a level of 5, got `onChange(6)` where it expected no call. Same defect as A01 | FAIL (blocking) |
| D02 | 8: a lone refusal with nothing typed is dropped in one tap, and opens no empty line | "offers to drop a lone refusal with nothing typed, never to show an empty line", S/components/molecules/RefusedChangeNotice.test.tsx:76, `expect(screen.queryByRole('button', { name: 'Show' })).toBeNull();` (86) and `expect(onDismiss).toHaveBeenCalledExactlyOnceWith('key-1');` (88). Red probe with `isWholeAbove = false`: it fails | PASS |
| D03 | 8: a text or a number typed keeps "Show" | "judges %s", S/components/molecules/refused-change.core.test.ts, `expect(hasTypedWords({ typedTexts, typedNumbers })).toBe(expected);`, for nothing, a text and a number | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None in this revision | Does it write to a database or keep server state? | `git diff --stat 4d943edea95519318c236ba9fe5c72dd3c012a33..HEAD` lists only `apps/pragma/site/src` files and documents. No `.service.ts`, `.repository.ts`, `.controller.ts`, `api/` or `domain/` file | PASS |

## Blocking findings

- A01, B04 and D01 — One defect. The energy bars now let the page scroll, but a quick swipe that drifts 16 px sideways on its first move still changes the energy of the song, and saves it. No test replays that swipe.

## Non-blocking findings

- None.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- At `4d943edea` the bars had `touch-none`. Read in the code and not run: the same swipe changed the energy there too, but the page did not scroll, so the finger was the bars' own. The commit is what makes it a scroll.
- The swipe was sent as touch events over CDP to headless Chromium, on the local seeded database. No phone and no Safari were tried.
- The button of an open refusal now reads "Show" while the list is open, and only its arrow and `aria-expanded` say that it closes it. Is that clear enough to a member?

## Verdict: FAIL
