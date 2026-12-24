# Technical validation — Every Last Loop screen fits the screen it opens on

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (passed as `none`)
- Branch: claude/serene-ptolemy-trx06m
- Base: 77ded5eeaae2b586313ffa01696a7f77d32fd43c
- Run at: 2026-12-23T11:23:03Z
- Round: 1
- Reviewed: b1211e6be3b062c6fcc93ee507cd383bb762d0ea
- Touched workspaces: @borso-app/last-loop-lepin

This report reads `apps/last-loop-lepin/site` and the spec in `git diff 77ded5eeaae2b586313ffa01696a7f77d32fd43c...HEAD`. The brief leaves the api to another review, and the code that the merge of `origin/main` brought was reviewed there. Neither is graded here.

3 use cases routed to /visual-validation; out of scope for this report: the header at 768 to 1279 px without its badge, the tabs without their icon under 1024 px, the organiser's link that fits.

`S/` is `apps/last-loop-lepin/site/src/`, `O/` is `S/components/organisms/`.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 1. Frame | "From 768 to 1279 px the badge leaves the header" | O/NavigationBar.tsx:145 | `md:max-xl:hidden` on the badge | PASS |
| A02 | 1. Frame | "the tab "Live" stands beside it" | O/NavigationBar.tsx:33 | `DESKTOP_TABS: readonly AppTab[] = ['course', 'live', 'archives']`, drawn with no condition | PASS |
| A03 | 1. Frame | "under 1024 px the tabs lose their icons" | O/NavigationBar.tsx:87 | `<span className="hidden lg:block">` around the icon | PASS |
| A04 | Names | "When a word would break [...] only the points around the runner show their name and time" | O/timeline-names.hook.ts:33 | `width: line.clientWidth`. `clientWidth` rounds to the nearest pixel, so a line 558.67 px wide reads 559. Input: a live race on a 1400 px wide desktop, stations Forêt, Lavoir, Saint-Alban, Moulin, Mairie, Chapelle, Fontaine, Passerelle, Croix, Grand Pré. Result: every name is shown and "Passerelle" is broken in two, where the spec asks for only the names around the runner. Measured in Chrome with the real component, the built stylesheet and IBM Plex Mono, in a copy of the frame of the page. See the first note | FAIL (blocking) |
| A05 | Names | "or a name would need more than four lines" | O/station-timeline.core.ts:127, :161 | `const MAXIMUM_NAME_LINES = 4;` and `countWrappedLines(point, narrowest + share) <= MAXIMUM_NAME_LINES` | PASS |
| A06 | Names | "They wrap at a space or a hyphen" | O/station-timeline.core.ts:128 | `/[^ -]*[ -]?/gu`. A non-breaking space is now part of a word, as in the browser | PASS |
| A07 | Names | "The position line measures its names in the page" | S/lib/text-room.adapter.ts:24 | `Math.ceil(width * LAYOUT_UNITS_PER_PIXEL) / LAYOUT_UNITS_PER_PIXEL`. On lines of 323 and 307 px, whole numbers, 9,760 random lines showed no broken word (measured, same set-up as A04) | PASS |

## Findings of technical-validation-2026-12-23-1005.md

| # | Former row | Fixed by | Verdict |
|---|---|---|---|
| R01 | C04, no test of the hook in the mutation gate | `8b7ec352c` O/timeline-names.hook.test.tsx. `scripts/mutate-changed.sh` on the hook: 16 killed, 0 survived, score 100 | PASS |
| R02 | A03, the limit of four lines was not in the spec | `8b7ec352c` spec, *Names*: "or a name would need more than four lines" | PASS |
| R03 | D05, the time under a name counts in the room | `8b7ec352c` `'counts the time drawn under a name'` at O/timeline-names.hook.test.tsx:72, `expect(readAnswer()).toBe('false')` | PASS |
| R04 | D06, the line measures again when a time changes | `8b7ec352c` `'measures again when a point gets its time'` at O/timeline-names.hook.test.tsx:84, `'true'` then `'false'` after the new time. `attachLine` is a new function at each render, so React attaches it again | PASS |
| R05 | D07, the title of the new password form | `8b7ec352c` S/routes/AccountPage.test.tsx:166, `screen.getByRole('heading', { name: 'Nouveau mot de passe' })` and `expect(title.className).toBe('sr-only')` | PASS |
| R06 | Note on a name typed with a non-breaking space | `8b7ec352c` O/station-timeline.core.ts:128, held by `['a hard space, which never wraps', [point('Poste\u00A01')], 60, false]` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 10 changed `.ts` and `.tsx` files of the site | exit 0 | PASS |
| B02 | No `any`, no type assertion | `grep -nP` on the changed files | no match | PASS |
| B03 | Types | `pnpm --filter @borso-app/last-loop-lepin run typecheck` | exit 0 | PASS |
| B04 | Standards checklist | Each changed source file of the site read in full | No finding. The English sentence of a reset request is 80 characters, the limit | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:core --changed 77ded5eeaae2b586313ffa01696a7f77d32fd43c --coverage --reporter=verbose --maxWorkers=1` | 0. 23 files, 328 tests, coverage 100 %. Ran, among others: timeline-names.hook, StationTimeline, station-timeline.core, text-room.adapter, AccountPage, App, screens-fit, i18n-parity.core | PASS |
| C02 | @borso-app/last-loop-lepin | `test:e2e` | not run: the only `api/` files changed are left to the other review by the brief | PASS |
| C03 | @borso-app/last-loop-lepin | `scripts/mutate-changed.sh 77ded5eeaae2b586313ffa01696a7f77d32fd43c` on timeline-names.hook.ts, station-timeline.core.ts and text-room.adapter.ts | 0. 143 mutants killed, 0 survived, score 100 on each file | PASS |
| C04 | @borso-app/last-loop-lepin | Each `*.utils.ts` has a sibling test | none missing (`find`) | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 1. Frame. The badge, the icons and the organiser's link by width | routed to /visual-validation | routed to /visual-validation |
| D02 | Names. Every name shows while no word would break | `'names every point while no word would break'` at O/StationTimeline.test.tsx:55; `expect(listShownNames()).toEqual(['Départ', 'Le Pont', 'La Plage', 'Arrivée'])` | PASS |
| D03 | Names. Only the points around the runner show their name when a word would break | `'names only the points around the runner when a word would break'` at O/StationTimeline.test.tsx:60; `expect(listShownNames()).toEqual(['Le Pont', 'La Plage'])` | PASS |
| D04 | Names. The same on a line whose width is not a whole number | None. Every test stubs `clientWidth` with a whole number, so A04 passes them all | FAIL (blocking) |
| D05 | Names. A name never needs more than four lines | `describe('hasRoomForEveryName')` in O/station-timeline.core.test.ts; every mutant of `MAXIMUM_NAME_LINES` and of its comparison is killed (C03) | PASS |
| D06 | Names. They wrap at a space or a hyphen | The same table; `['a name that wraps after its hyphens', ..., 50, true]`, `['a hyphen that has no room', ..., 49, false]`, and the hard space of R06 | PASS |
| D07 | Names. The line measures again when it changes, and stops with it | `'measures again when the line changes, and stops with it'` at O/timeline-names.hook.test.tsx:105; `expect(readAnswer()).toBe('false')` and `expect(room.listeners.size).toBe(0)` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | The site part of the diff | Any write path or per-process state | None. The changed site files hold no mutation and no module-level `let`, `Map` or `Set` outside a test. The api part is reviewed apart | PASS |

## Blocking findings

- A04 — On a desktop line whose width is not a whole number, `clientWidth` rounds up and names are shown with a broken word.
- D04 — No test holds a line of fractional width. The same fix closes it.

## Non-blocking findings

None.

## Notes

- A04, where it happens. From 1024 px the course card sits in a grid column of 1.6 parts out of 3.6, so its line is rarely a whole number of pixels: 558.67 at 1400, 550.67 at 1382, 447.55 at 1150 (measured with the classes of `Screen`, `LiveTabs`, `CourseCard` and `RunnerFocusCard`). A search over the widths from 1024 to 1920 px found a breaking set of names at 24 of them. It covers only sets built on two lengths of name, repeats included, so 24 is a floor. The sets quoted for 1400, 1382, 1373 and 1150 hold distinct names. It needs the names to end within half a pixel of the width: 19,520 random lines, half of them at 391.56 and 543.56 px, met it zero times. No break was found on a whole width, so the phone at 375 px is not touched.
- A04, why now. The former rounding of each name up to a whole pixel hid the error of `clientWidth` most of the time (inferred). Measuring to 1/64 px removed that margin. The width to compare is the one the browser lays out, such as `line.getBoundingClientRect().width`, or `clientWidth` minus one.
- The badge "Live" is no longer shown from 768 to 1279 px, which removes something a user sees. The spec states it with its reason. Did the operator see that line?
- In *Frame*, "This gives back 62 px on every screen" now follows the sentence on the tabs, while it speaks of the footer. Should it move back beside the footer?
- The first run of C01 wrote to `scratchpad/core.log`, which the archipel validator was writing at the same time. That file holds a mix of both runs. C01 above is a second run, logged in a folder of its own.

## Verdict: FAIL
