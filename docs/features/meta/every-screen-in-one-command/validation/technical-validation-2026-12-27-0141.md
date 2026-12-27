# Technical validation — Every screen of an application checked by one command

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1, by design)
- Branch: claude/check-every-screen-fits
- Base: 3ab955a835e5fdebc70883d6492a1dd71b6b609f
- Run at: 2026-12-27T02:44:57Z
- Round: 1
- Reviewed: 098a33ef3c142a67938f30cf0fa51d3f46143857
- Touched workspaces: root tooling (`scripts/screens`, `scripts/browser`, `scripts/hooks`), @borso-app/archipel, @borso-app/banana-rush, @borso-app/borso-fr, @borso-app/borsouvertures, @borso-app/last-loop-lepin, @borso-app/mois-des-darons, @borso-app/pragma, @borso-app/skull-king, @borso-app/talos

0 use cases routed to /visual-validation; out of scope for this report. The command is itself the tool that measures layout, so its behaviours are judged here by running it. How the changed application screens look is left to the visual validator.

The spec is in the short form. Rows A01 to A15 follow its fifteen behaviours, A16 and A17 its data shape. The files come from the diff. Probes edited a file, ran, and were restored; `git status` was clean before this report was written.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01a | Behaviour 1 | Builds the site, opens every screen and sheet on the six sizes, prints the defects | scripts/screens/check-screens.ts:225 | `const queue = visits.flatMap((visit) => groups.map((sizes) => ({ visit, sizes })));` The two groups split `SCREENS`. borso-fr: `47 screens and sheets, 282 measures`, which is 47 × 6. | PASS |
| A01b | Behaviour 1 | "with each data and each condition" | scripts/screens/screen-walk.core.ts:78 | `shown === 'none' ? conditions.filter((condition) => condition === 'plain') : conditions`. Failing case: a screen whose empty state is pushed under the install banner, or cut only when offline, is never measured with `none` + `banner` or `none` + `offline`, and the run prints "no defect". I ran the skipped pairs on pragma, borsouvertures, mois-des-darons, talos and last-loop-lepin. They hold no defect today, so measuring them keeps every walk clean. | FAIL (blocking) |
| A02a | Behaviour 2 | Kind, element, measure, screen, size; the same defect elsewhere is counted; a clean run prints one line | scripts/screens/defect-report.core.ts:47 | ``return `${kind}: ${element}${more}, ${measure}${cause}\n    ${screen} at ${size}, …` ``. Clean run: `[screens] borso-fr: no defect on 47 screens and sheets, 282 measures, 48 s` | PASS |
| A02b | Behaviour 2 | "A defect is one line" | scripts/screens/defect-report.core.ts:47 | Each defect prints on two or three lines, because the string holds `\n    `. `10-testing.md` says "one entry". Nothing breaks; the spec's word is off. | FAIL (non-blocking) |
| A03 | Behaviour 3 | Scrolls outside the one list, by `SCROLL_SCAN`, on the four sizes marked *fits* | scripts/screens/check-screens.ts:55 | ``const scrolls = shouldFit ? ${SCROLL_SCAN} : '[]';`` Probe: one marker removed gave `scrolls: dialog "Transition vers …", scrolls down: 3295 px in 515 px` | PASS |
| A04a | Behaviour 4 | A text cut by its frame is named; one shortened with "…" is not | scripts/screens/layout-scan.ts:253 | `report('cut', name, …)` after `if (isShortened(element, frame)) return;`. Probe: `57 of 77 px wide lost` | PASS |
| A04b | Behaviour 4 | The same, when the frame hides the whole text sideways | scripts/screens/layout-scan.ts:243 | `if (isCutAcross && (box.right <= left \|\| box.left >= right)) return;` Failing case, run at 375 x 553: `<div style="width:100px;height:40px;overflow:hidden"><p style="margin-left:120px;width:80px">Lost</p></div>` returns `[]`. A 200 px row holding a 200 px name then a `Delete` button also returns `[]`, so a button pushed wholly out of a clipped row passes the gate. The same loss downwards is named (`13 of 13 px high lost`). | FAIL (blocking) |
| A05a | Behaviour 5 | A covered text or control is named; content that scrolls out from under a bar is not | scripts/screens/layout-scan.ts:552 | `if (covered === undefined \|\| covered === null \|\| covers.includes(null)) continue;` | PASS |
| A05b | Behaviour 5 | The same, when either side takes no pointer events | scripts/screens/layout-scan.ts:353 and :403 | `document.elementsFromPoint(x, y)` skips what has `pointer-events: none`, and `if (styleOf(target.element).pointerEvents === 'none') return null;` skips the target. Failing cases, both run, both `[]`: `<p>Text</p>` under an opaque red fixed bar with `pointer-events:none`; a button with `pointer-events:none` under an opaque fixed banner. | FAIL (blocking) |
| A06 | Behaviour 6 | A scrolling list that shows no whole row, on the four *fits* sizes | scripts/screens/layout-scan.ts:483 | `if (shouldFit) {` … `if (boxes.length === 0 \|\| boxes.some(isWhole)) continue;` | PASS |
| A07 | Behaviour 7 | A field too narrow or too low for its text | scripts/screens/layout-scan.ts:451 | `if (height + ROUNDING_PX < fontPx) report('squeezed field', …)`, then `wanted > room + ROUNDING_PX` | PASS |
| A08 | Behaviour 8 | Leaves the side of the screen; a list scrolled sideways is not concerned | scripts/screens/layout-scan.ts:268 | `if (!free.X && beyond > (isText ? ROUNDING_PX : EDGE_PX)) { report('off the side', …)` | PASS |
| A09a | Behaviour 9 | Another address, a missing awaited element, a request with no answer | scripts/screens/check-screens.ts:180-196 | Probe walk: `opened /family/mom.html instead of /elsewhere`, `does not show #nothing`, `finds no locator('#nothing')`, `asks GET /api/unknown, which has no answer` | PASS |
| A09b | Behaviour 9 | "a script error" | scripts/screens/check-screens.ts:160 | `await page.clock.setFixedTime(new Date(visit.now));` replaces the page's timers, and an error thrown inside a timer no longer reaches `page.on('pageerror')`. Failing case: a screen that runs `setTimeout(() => { throw new Error('boom'); }, 50)` gives no defect, in two runs out of two. Isolated: with `setFixedTime`, `pageerror []`; without, `pageerror ['boom']`. Errors thrown by a script, a click handler or a rejected promise are named. | FAIL (blocking) |
| A09c | Behaviour 9 | "a request the answers do not know", once the banner is up or the phone is offline | scripts/screens/check-screens.ts:196 | `server.unanswered` is read once, before the loop over the conditions. Failing case: a banner step that runs `fetch('/api/late-unknown')`, with no such answer, gives no defect. | FAIL (blocking) |
| A10a | Behaviour 10 | A declared route the walk does not name, or one left out without a reason, is a defect | scripts/screens/screen-walk.core.ts:49-57 | `` .map((route) => `the site declares the route ${route} and the walk does not name it`) `` for banana-rush, pragma, skull-king and talos | PASS |
| A10b | Behaviour 10 | The same, for every application | scripts/screens/screen-walk.core.ts:28 | `DECLARED_ROUTE = /<Route\b…/` reads only React Router tags. `listDeclaredRoutes` returns `[]` for archipel, borso-fr, borsouvertures, last-loop-lepin and mois-des-darons. Three of those keep a table marked `@Blueprint` or `@FollowsBlueprint route-table`, and borso-fr lists its pages in `vite.config.ts`. Failing case, run: `'/nouvelle-page': 'privacy'` added to `ROUTE_BY_PATH` in last-loop-lepin gives `declared [] faults []`, where the behaviour asks for a defect. | FAIL (blocking) |
| A11a | Behaviour 11 | `--only <pattern>` keeps the matching screens | scripts/screens/check-screens.ts:275 | `.filter(({ name }) => named.test(name))` | PASS |
| A11b | Behaviour 11 | "`--shots <folder>` saves a picture of each defect" | scripts/screens/check-screens.ts:133 | `if (shots !== null && defects.length > 0)` counts layout defects only. Failing case, run: four `did not open` defects with `--shots` left an empty folder. In CI the `screens-<app>` artifact is then empty for a screen that did not open. | FAIL (blocking) |
| A12 | Behaviour 12 | `scripts/browser/screens.ts` prints the same measures | scripts/browser/screens.ts:42 | ``browse('eval', `(${LAYOUT_SCAN})(${String(fits)})`)``. Run on a live page: `cut: text "Anticonstitutionnellement", 118 of 178 px wide lost` and `squeezed field: input "Name"` on the six sizes | PASS |
| A13a | Behaviour 13 | CI runs it for each application a pull request changes, and a defect fails the job | .github/workflows/ci.yml:304-332 | `run: pnpm screens "$APP" --shard "$SHARD" --shots defects`; `if (lines.length > 0) process.exitCode = 1;` at check-screens.ts:296 | PASS |
| A13b | Behaviour 13 | "Each run ends inside the ten minutes of a CI job" | .github/workflows/ci.yml:309 | `timeout-minutes: 10` stops a longer run. `gh run list` shows no CI run of this branch. Here, on 4 shared cores, the longest walk took 279 s after its build and each Pragma shard at most 94 s. | UNVERIFIABLE |
| A14a | Behaviour 14 | Every application has a walk, and every walk is clean | apps/*/test/screens/screen-walk.ts | `pnpm screens` exit 0 and "no defect" on the nine applications, Pragma as three shards | PASS |
| A14b | Behaviour 14 | "A defect the command finds on `main` is fixed here" | apps/pragma/site/src/components/organisms/SceneTransitionStrip.tsx:30 | The branch adds `data-text-viewer` to the transition dialog, which hides its scroll from the measure instead of fixing it. That dialog holds the next title, its key, the risk mark, the line-up changes and the note. `05-frontend-architecture.md` says a viewer "holds the text, the controls that act on it and the way out, nothing else". Failing case, run without the line: `scrolls: dialog "Transition vers …", scrolls down: 3295 px in 515 px, 25 px of it one list`, `/setlists/:setlistId/scene > transition at 375x553, extreme data`, also 390x650, 412x720, 1280x720. | FAIL (blocking) |
| A15 | Behaviour 15 | Defects of PR #595, put back, are named | docs/features/meta/every-screen-in-one-command/spec/proof.md | I redid one of the three kinds: `main` pulled up 40 px under the banner in Pragma gives `covered: text "Installe pragma pour les" and 8 more, 3 of 3 points, by header …`, `/app at 375x553, usual data, banner`. The other two are quoted in proof.md and were not redone. | PASS |
| A16 | Data shape | `ScreenWalk`, `ScreenData`, `Condition`, `Defect` | scripts/screens/screen-walk.types.ts:1-2 | `export type ScreenData = 'usual' \| 'extreme' \| 'none';` `export type Condition = 'plain' \| 'banner' \| 'offline';` | PASS |
| A17 | Data shape | `Answers` typed by the application's API types; `extreme` alternates words and one word | apps/pragma/test/screens/reads.fixture.ts:161 | `satisfies Answer<Api['sessions']['$get']>`; `stretchTexts(item, longest, index % 2 === 1, length)` at screen-walk.core.ts:127. `pnpm -r run typecheck` exits 0 and covers `test/**` in the nine applications. | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on every changed `.ts` and `.tsx` | exit 0, no output | PASS |
| B02 | No type assertion beyond `as const` and `as unknown`, no `any` | `grep -nw any` and `grep -nE '\bas [A-Z]…'` on the changed files | only the words "at any height" and "on any phone" in two test titles | PASS |
| B03 | Types | `pnpm -r run typecheck` and `pnpm exec tsc -p tsconfig.json` | both exit 0 | PASS |
| B04 | Standards checklist: "a limit or a rule … does not restate one the API enforces under another name", and the new line of `10-testing.md`, "the limit the application enforces, imported from it" | read in full | `const STATION_NAME_LENGTH = 80;` and `const WERO_HANDLE_LENGTH = 80;` at apps/last-loop-lepin/test/screens/screen-walk.ts:57-58 restate `MAXIMUM_STATION_NAME_LENGTH` and `MAXIMUM_WERO_HANDLE_LENGTH` of api/src/edition/edition-settings.schema.ts:40 and :43. A raised limit would leave the walk measuring 80. Introduced: this branch; Fix size: one file | FAIL (non-blocking) |
| B05 | Standards checklist, every other `reviewer` bullet | application components read as diff hunks, `scripts/screens` in full | no finding. The components were not each reread whole, so a pre-existing breach outside a hunk is not covered. | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | root | `pnpm exec vitest run --changed 3ab955a835e5fdebc70883d6492a1dd71b6b609f --coverage --reporter=verbose` | 0, 180 files, 3354 tests, among them `scripts/screens/screen-walk.core.test.ts` and `scripts/screens/defect-report.core.test.ts` | PASS |
| C02 | root, browser measure | `pnpm exec vitest run --config vitest.screens.config.ts --reporter=verbose` | 0, `layout-scan.browser.test.ts`, 38 tests | PASS |
| C03 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run test:core --changed <base> --coverage --reporter=verbose` | 0, 370 tests | PASS |
| C04 | @borso-app/banana-rush | same command | 0, 10 tests | PASS |
| C05 | @borso-app/borso-fr | same command | 0, 31 tests | PASS |
| C06 | @borso-app/borsouvertures | same command | 0, 237 tests | PASS |
| C07 | @borso-app/last-loop-lepin | same command | 0, 132 tests | PASS |
| C08 | @borso-app/mois-des-darons | same command | 0, 128 tests | PASS |
| C09 | @borso-app/pragma | same command | 0, 1283 tests | PASS |
| C10 | @borso-app/skull-king | same command | 0, 32 tests | PASS |
| C11 | @borso-app/talos | same command | 0, 249 tests | PASS |
| C12 | every application | e2e | not run: no api/ or domain/ file changed | PASS |
| C13 | every workspace | each `*.utils.ts` has a sibling test | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 1: each data and each condition is planned | `it('opens a screen with each data, and in each condition when it has data')` at scripts/screens/screen-walk.core.test.ts:60, `['none', ['plain']]` at :65. It pins the gap of A01b. | FAIL (blocking) |
| D02 | 2: what a defect names | `it('names the defect, the screen, the size, the element and the measure')` at defect-report.core.test.ts:20, `toEqual(['cut: text "Setlist", 4 of 20 px high lost\n    /setlists at 375x553, usual data'])` | PASS |
| D03 | 2: the same defect elsewhere is counted once | `it('counts the same defect once, with everywhere else it shows')` at defect-report.core.test.ts:39, `also 320x568, 390x650 \| extreme \| banner \| 1 more screen` | PASS |
| D04 | 3: the scroll measure | scripts/hooks/checks/screen-fits.core.test.ts:228 `it('reports a scroll on the lowest phone that must hold a screen whole')` and :172 to :244 | PASS |
| D05 | 4: cut by its frame | `names cut for a second line under its frame`, `… a word wider than its frame` at layout-scan.browser.test.ts:36-45, `toContain(kind)` at :112. No case hides the whole text sideways (A04b). | PASS |
| D06 | 4: "…" is not cut | `says nothing for a text shortened with an ellipsis` at layout-scan.browser.test.ts:125, `toEqual([])` at :205 | PASS |
| D07 | 5: covered | `names covered for a button under a banner` at layout-scan.browser.test.ts:67, `toContain(kind)` at :112. No case without pointer events (A05b). | PASS |
| D08 | 5: scrolls out from under a bar | `says nothing for a list that scrolls out from under a fixed bar` at layout-scan.browser.test.ts:117, `toEqual([])` at :205 | PASS |
| D09 | 6: no whole row, and only where the screen must fit | `names no whole row for a list lower than its rows` at :77; `it('asks for no whole row on a screen that may scroll')` at :208, `not.toContain('no whole row')` | PASS |
| D10 | 7: squeezed field, both ways | `names squeezed field for a field too narrow to type in` and `… lower than its text` at :87-95, `toContain(kind)` at :112 | PASS |
| D11 | 8: off the side, and a sideways list left alone | `names off the side for a text past the side` at :102; `says nothing for a list scrolled sideways` at :145 | PASS |
| D12 | 9: a screen that did not open | (none found) No test names `check-screens` or `answer-server`. Deleting the line that reports unanswered requests, the address check or the `pageerror` listener keeps every test and every clean walk green, so the gate would go silent unseen. A09b and A09c are two such silences already. | FAIL (blocking) |
| D13 | 10: a route not walked, gone, or left out without a reason | `it('names the routes nobody walks, the ones gone and the ones left out without a reason')` at screen-walk.core.test.ts:41. No case for a route table (A10b). | PASS |
| D14 | 11: `--only` and `--shots` | (none found) A test on "a picture of each defect" would have caught A11b. | FAIL (blocking) |
| D15 | 12: the live page gets the same measures | structural: `import { LAYOUT_SCAN } from '../screens/layout-scan-script';` at scripts/browser/screens.ts:5, the constant the command uses | PASS |
| D16 | 13: CI runs it and a defect fails the job | structural: ci.yml:304-332 and `process.exitCode = 1` at check-screens.ts:296 | PASS |
| D17 | 14: every walk is clean | structural: the `screens` job walks every application when `scripts/screens/**` changes, as here | PASS |
| D18 | 15: the defects of PR #595 are named | `names cut for an accent over the top of the window`, `names covered for a button under a banner`, `names no whole row for a list lower than its rows` at layout-scan.browser.test.ts:46, :67, :76 hold the three kinds | PASS |
| D19 | Data shape: `extreme` and `none` | `it('stretches the named fields to their longest, one item in words, the next in one word')` at screen-walk.core.test.ts:135; `it('empties every list and keeps the rest')` at :186 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep server state? | `git diff --name-only 3ab955a83...HEAD` lists no file under an application's `api/` or `domain/`, and no `*.service.ts`, `*.repository.ts` or `*.controller.ts`. The answer server keeps its state per visit: `const server = await startAnswerServer(…)` inside the loop at check-screens.ts:229. | PASS |

## Blocking findings

- A01b, D01 — a screen without data is never measured under the banner or offline, though the spec asks for each data with each condition, and a test pins the gap
- A04b — a text or a button a frame hides wholly sideways is not named
- A05b — a cover or a target with `pointer-events: none` is not named
- A09b — an error thrown inside a timer is swallowed by the fixed clock, so the screen counts as opened
- A09c — a request without an answer, sent once the banner is up or the phone is offline, is not named
- A10b — in five applications of nine no declared route is read, so a new page nobody walks passes
- A11b — `--shots` saves no picture of a screen that did not open
- A14b — Pragma's transition dialog scrolls 3295 px in 515 px and was marked as a text viewer instead of fixed
- D12 — no test holds "a screen that did not open is a defect"
- D14 — no test holds `--only` and `--shots`

## Non-blocking findings

- A02b — a defect prints on two or three lines, where the spec says one
- B04 — two limits of last-loop-lepin are restated in its walk instead of imported

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- A13b: only a CI run shows whether each job ends inside ten minutes. The branch has none yet.
- "A defect blocks it" holds as a red job. The ruleset `main` requires no check, which `docs/operator-backlog/main-ruleset-requires-ci-and-an-up-to-date-branch.md` already tracks.
- The spec is incomplete on what the measure forgives. It names none of the four attributes (`data-text-viewer`, `data-opens-text`, `data-scrolls-sideways`, `data-floats-over`), nor `--shard`, `--skip-build` and the failure on a banner that shows nowhere. `10-testing.md` does. The sideways timeline itself was decided in Pragma's `screens-fit` spec, point 18.
- A04b: a panel parked beside a carousel is hidden the same way. Would the measure need a mark for it, as it has for the other design choices?
- Talos, `GraphListRow`: the links of the week view pass no `detail`, so `title={detail ?? ''}` opens a viewer with an empty heading and an empty `aria-label`. No checklist bullet covers it.
- Talos, `DayHeader` and `TodoTopics`: the text viewer now renders a `<dialog>` with blocks inside the `<p>` of `PageTitle` and the `<h2>` of `ListGroup`. The nesting is invalid HTML. Does React warn about it in development?
- Talos, `TodoRow`: a task over 110 characters with short notes now shows three lines and no control that opens the whole text on the row. Does the sheet its tap opens show it whole?
- `answer-server.ts` calls `void answerRequest(…)`. Does an answer function that throws stop the whole run instead of naming its screen?
- `visual-validation/SKILL.md` now has two steps numbered 0.

## Verdict: FAIL
