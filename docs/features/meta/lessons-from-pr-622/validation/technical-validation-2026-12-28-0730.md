# Technical validation — Large text is a share of the screen, in the nine applications

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (kaizen, by design)
- Branch: claude/lessons-from-pr-622
- Base: 036657fbf8088ea49d011b1d813ed1ba62ad9cd5
- Run at: 2026-12-28T07:20:41Z
- Round: 1
- Reviewed: be81236dc7d1cd0cacf7ad6ad64d72c640649ed9
- Touched workspaces: @borso-app/last-loop-lepin, @borso-app/borsouvertures (its screen walk), root tooling (`scripts/`)

The previous report was a round 1 that passed, so this is a round 1 on the revision made since, three commits. Only behaviours 6, 7 and 14 and the inventory rows 27 and 28 are judged. The other rows stand in the earlier reports. Two dismissals have their row, A05 of the previous technical report and 06g of the visual one. 1 use case routed to /visual-validation (behaviour 14, a layout); out of scope for this report. The walk of last-loop-lepin is the visual validator's, as the brief says.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 14, inventory row 27 | The line of capitals is set "from the ink of both fonts and the pixel a browser rounds a line by" | apps/last-loop-lepin/site/src/styles/tokens.css:23 | `--leading-capitals: calc(1.2em + 1px);`. Own probe in Chromium, « ÇQÇQ » above « ÉÉÊÉ », in Big Shoulders 900 and 600 and IBM Plex Mono 600, 15 sizes from 11 to 56 px, 5 pixel ratios, 4 positions. No row of pixels free between the lines in 0 of 900 renders. The former 1.16 gives 375 of 900 | PASS |
| A02 | 14 | The new value, a length in `em`, follows the size of each text | each use of `leading-capitals`, by `grep` | Each use sits on the element that sets the size, and none has a child with a size of its own, so no text inherits the line of another size | PASS |
| A03 | 14, visual rows D5 and D6 of 06:40 | The names under the timeline leave room for an accent, on every size | apps/last-loop-lepin/site/src/components/organisms/StationTimeline.tsx:29 | `regular: 'font-mono text-[11px] leading-capitals'`, `long: 'font-display text-[11px] leading-capitals'`. The former `leading-tight` touches in 4 of 300 renders of IBM Plex Mono, all at 11 px, in the same probe | PASS |
| A04 | Inventory row 27 | "`--leading-capitals` holds the line of **every text** in capitals that can wrap" | apps/last-loop-lepin/site/src/components/organisms/RegistrationSettingsForm.tsx:177 | **Failing case:** Configuration at 320 px wide on a short screen, with a refused field. In English, « LICENCE OR PPS REQUIRED » measures 167 px, and its half of the width is 146 px, read from the classes. It wraps, and its line is `leading-none`, 11 px. That text has no accent, and the French one, 142 px, fits. Drawn in a narrower box, the French one wraps with one free row of pixels under it at a ratio of 2. So the sentence is wrong and not the screen. I did not open the page. Behaviour 14 speaks of titles. The ones that keep another line, `BottomSheet.tsx:29` and the regular name of `RunnerFocusCard.tsx:21`, are at 18 px with `leading-tight`, which touches in no render of that size. Introduced: this branch, in the sentence. Fix size: one line | FAIL (non-blocking) |
| A05 | Inventory row 28 | "The same steps in borso.fr, Mois des darons and Borsouvertures" | apps/borsouvertures/test/screens/steps.fixture.ts:111 | `for (let turn = 0; turn < 200 && !findBoard(); turn += 1) await wait(50);`, then `findBoard().onMove(move)`. This answers the question the previous report left in its notes | PASS |
| A06 | 6 | "It reads a size in px, rem or em, written bare, in `calc` alone, or as the floor of `clamp` or `max`" | scripts/check-stylesheet-contents.sh:301 | `large_px`, `large_rem` and `large_em` are the three units of the pattern. The spec now names what the check already did | PASS |
| A07 | 7 | "every application is clean", for the walk this revision changes and this agent may run | `pnpm screens borsouvertures` | `no defect on 181 screens and sheets, 3498 measures`, exit 0 | PASS |

### Dismissed findings

| # | Dismissed row | Reason claimed | Check | Verdict |
|---|---|---|---|---|
| R01 | A05 of 06:40 | `f4e36c3df`: "no site writes a floor inside a calc or after two calculations", and the check "is a pattern, which cannot read functions nested without end" | `grep` of `max(` and `clamp(` in every size under `apps/*/site`. No floor of 20 px or more sits in a `calc`, after two calculations or after a space. The one `max(` written over several lines, `text-poster-phone` in Mois des darons, has a floor of 0.3rem. The check is a `grep -E`, which reads no unbounded nesting | PASS |
| R02 | 06g of 06:40 (visual) | `be81236dc`: "no site writes a size in pt or a keyword, and the spec now names the units the check reads" | `grep` of `pt`, the other absolute units and the size keywords, in `font-size`, `font` and `text-[…]`, under `apps/*/site` and `packages`: no match. Behaviour 6 now says « px, rem or em » and « in `calc` alone » | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist | `StationTimeline.tsx`, `TeamRoster.tsx` and `tokens.css` read in full, against every `reviewer` bullet and the blueprint `organism-presentational` | Class names and one token only. The sizes of a name stay a lookup record, as `08-styling.md` asks. `TeamRoster.tsx:21` drops a `leading-[1.1]` that competed with the `leading-tight` of the same element. No finding | PASS |
| B02 | No `any`, assertions limited to `as const` and `as unknown` | `grep -nwE` on the four changed `.ts` and `.tsx` files | No match | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin, @borso-app/borsouvertures, core tests | `scripts/pre-push-passed.sh 036657fbf8088ea49d011b1d813ed1ba62ad9cd5` | 0, prints `tests-borsouvertures tests-last-loop-lepin`, so the runs were skipped | PASS |
| C02 | root tooling | the same command | 0, prints `tooling`, and `oxlint`, `knip` and the type check of both applications | PASS |
| C03 | root tooling, in a browser | `pnpm exec vitest run --config vitest.screens.config.ts scripts/screens/walk-screens.browser.test.ts --reporter=verbose` | 0, 1 file and 31 tests passed | PASS |
| C04 | the check on the tree | `scripts/check-stylesheet-contents.sh` | 0 | PASS |
| C05 | both applications | e2e | not run: no api/ or domain/ file changed | PASS |
| C06 | both applications | Each `*.utils.ts` has its `*.utils.test.ts` | None missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Inventory row 28: `press` waits for its element (D06 of 06:40) | `waits for the element of {"press":"#late"}`, scripts/screens/walk-screens.browser.test.ts:110, held by `expect(faults).toEqual([])`. The element comes 900 ms after the page. Red probe: with the three waits taken out of `walk-screens.ts`, it fails | PASS |
| D02 | The same for `select` | the same test, `{"select":"#late","option":"b"}`. The same red probe fails it | PASS |
| D03 | The same for `on` | the same test, `{"on":"#late","run":…}`. The same red probe fails it, `Cannot read properties of null (reading 'click')` | PASS |
| D04 | 14: the accents stay clear of the line above | A layout only a browser shows | routed to `/visual-validation` |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Database and API state | Does this diff write any? | `git log --stat` over the three commits lists no file under an `api/` or a `domain/`, and no service, repository or controller | PASS |

## Blocking findings

None.

## Non-blocking findings

- A04 — The inventory says the token holds every text in capitals that can wrap. The small labels of the forms keep a tighter line. They do not touch.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- The probe of A01 counts a pixel as ink when it is darker than half. It draws the letters in this machine's Chromium, not in Safari. Does the iPhone round its lines the same way? Nothing here measured it.
- `TeamRoster.tsx:93` takes the padding of the count on a short screen from 4 px to 1 px, and no commit message says why. I infer it gives back the height the taller lines take. Does the count still read well there? That is for the visual validation.

## Verdict: PASS
