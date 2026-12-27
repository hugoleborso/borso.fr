# Technical validation — Every screen of an application checked by one command

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1, by design)
- Branch: claude/check-every-screen-fits
- Base: 3ab955a835e5fdebc70883d6492a1dd71b6b609f
- Run at: 2026-12-27T06:55:02Z
- Round: 2
- Reviewed: 9842c12aba05f2a034efa210ca43cc6c01763360
- Touched workspaces: root tooling (`scripts/screens`, `scripts/check-vocabulary-paths.test.ts`), @borso-app/archipel, @borso-app/borso-fr, @borso-app/borsouvertures, @borso-app/last-loop-lepin, @borso-app/mois-des-darons, @borso-app/pragma, @borso-app/skull-king, @borso-app/talos

This round reads `098a33ef3c142a67938f30cf0fa51d3f46143857..9842c12ab`, the revision made since [round 1](technical-validation-2026-12-27-0141.md). Four merges of `main` sit in that range, so the files come from `git log --first-parent --no-merges`. What the merges brought was not reviewed. The other rows stand in the round 1 report.

The fix also rewrote sentences of the spec (behaviours 2, 9, 10 and 11) and added behaviours 16 and 17. Those claims get rows in A and D. No commit message dismisses a round 1 finding.

0 use cases routed to /visual-validation; out of scope for this report. Probes that edited a tracked file were reverted, and `git status` was clean before this report was written.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 9, new sentence | "So is a screen that … shows a failure nobody asked for" | apps/talos/test/screens/screen-walk.ts:627, apps/mois-des-darons/test/screens/screen-walk.ts:966 | Only `wrongScreens` names a failure. Talos lists `['[data-testid=opening]']`, which is its opening screen. Mois des Darons, Archipel, Borsouvertures and borso-fr list `[]`. **Failing case 1, run:** Talos `todos` and `proposals` with `GET /api/todos`, `/api/work-todos` and `/api/proposals` refused with 500. The page shows "Chargement impossible" and "Réessayer", and the walk finds nothing on 12 measures. **Failing case 2, run:** Mois des Darons `standings running` with `GET /api/standings` refused. The page shows "Impossible de charger", the menu satisfies `shows: 'role=list >> nth=0'`, and the walk finds nothing. Talos already marks this state, `data-load-failed` at QueryState.tsx:32. With that selector added, only the screens walked for their failure are named, so no walk hides a failure today. | FAIL (blocking) |
| A02 | Behaviour 9, new sentence | "So is a screen that still loads" | scripts/screens/walk-screens.ts:66 | `const LOADING = '[aria-busy=true], :text-matches("^(Chargement\|Loading)(?! impossible)")';` **Failing cases, run with `walkScreens` on a page that never changes:** `<p>Chargement…</p>` gives `still loads`, and each of these gives nothing: "Lecture du compte…" (Archipel, `AccountScreen.tsx:64`), "La scène arrive…", "Lecture des agendas…" and "On s'accorde…" (Pragma), "Je range tes parties..." (Borsouvertures), "Ça charge…" (Banana Rush), and `<span role="status" aria-label="Chargement">`, the markup of Talos's `Spinner`, which shows on every Talos page that loads. | FAIL (blocking) |
| A03 | Behaviour 9, new sentence | "So is a screen … that shows nothing" | scripts/screens/walk-screens.ts:67 | ``const BLANK_TEST = `document.body.innerText.trim() === '' && document.querySelector('img,svg,canvas,video,input') === null` `` | PASS |
| A04 | Behaviours 13 and 14 | "Each run ends inside the ten minutes of a CI job" | scripts/screens/walk-screens.ts:28-36 | `await frame();` waits for `requestAnimationFrame` with no limit. `limitMs` is read only between two frames, and `page.evaluate` takes no timeout. **Failing case, seen:** the first `pnpm screens last-loop-lepin` printed nothing for 27 minutes, until I stopped it. The load of the machine was 0, and 3742 of 3744 measures were done. The one page left was `live, map > basemap`, usual data, at 320x568. Asked through the inspector, it answered `1+1`, a timer and `document.fonts.ready`, and no `requestAnimationFrame` callback ran in 4 s. Two more full runs and eight runs of the map screens ended normally, in at most 110 s, so it is rare. **Repeatable case, run:** a page with `window.requestAnimationFrame = () => 0` never ends the walk, stopped at 60 s. In CI the job is killed at ten minutes and names no screen. The fix replaced `page.clock.setFixedTime`, which also replaced the page's timers (round 1, A09b). That this is why round 1 saw no stall is inferred. | FAIL (blocking) |
| A05 | Behaviour 11, new sentence | "A pattern that matches no screen fails" | scripts/screens/check-screens.ts:55 | `pnpm screens banana-rush --skip-build --only zzz` prints `no screen of banana-rush matches zzz`, exit 1 | PASS |
| A06 | Behaviour 11, new sentence | `--shard` walks one part, `--skip-build` measures the last build | scripts/screens/screen-walk.core.ts, `selectVisits` | `.filter((_visit, index) => index % count === own - 1)`. `--shard 1/60 --skip-build` on Borsouvertures walked 4 screens in 5 s | PASS |
| A07 | Behaviour 16 | A banner the walk raises and no screen shows is a defect | scripts/screens/check-screens.ts:67-71 | Run with `shows: '#never'` in the walk of Borsouvertures: `the banner of the walk shows on no screen`, `1 defect`, exit 1 | PASS |
| A08 | Behaviour 17 | "Four attributes state a choice of design" | scripts/screens/layout-scan.ts:35, :210, :232, :497 | `data-floats-over`, `data-opens-text`, `data-text-viewer` and `data-scrolls-sideways` are each read | PASS |
| A09 | Behaviour 17 | "and nothing else is forgiven" | scripts/screens/layout-scan.ts:34-35 and :351-357 | `'[role=menu],[role=listbox],[role=tooltip],[role=dialog],[popover],[data-trigger],[data-floats-over]'` and the drawer of an `aria-expanded` button are forgiven as covers too. Case, run: `<p>Text</p>` under a fixed red `<div role="menu">` returns `[]`, and so does `<div data-trigger>`. Two tests ask for it (a menu, a drawer), so the sentence is what is wrong, not the scan. | FAIL (non-blocking) |
| A10 | Behaviour 14 | Every walk is clean | apps/*/test/screens/screen-walk.ts | `pnpm screens` on the nine applications: "no defect" and exit 0 on eight in one run. last-loop-lepin stalled once (A04), then gave "no defect on 146 screens and sheets, 3744 measures" twice | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A01b, `none` is measured in `plain` alone | `196bb1567` scripts/screens/screen-walk.core.ts:83: every data gets the same `conditions` | PASS |
| R02 | A04b, a frame hides the whole text sideways | `196bb1567` scripts/screens/layout-scan.ts:250. Both round 1 cases rerun: `30 of 30 px wide lost`, and `button "Delete"`, `0 % of it shows` | PASS |
| R03 | A05b, a cover or a target without pointer events | `196bb1567` scripts/screens/layout-scan.ts:432-434 `* { pointer-events: auto !important }`. Both round 1 cases rerun: `covered`, `3 of 3 points` | PASS |
| R04 | A09b, an error in a timer | `196bb1567` scripts/screens/walk-screens.ts:58 `FIX_DATE` replaces the clock. Test `a timer that throws` at walk-screens.browser.test.ts:62 | PASS |
| R05 | A09c, a request with no answer once the banner is up | `196bb1567` scripts/screens/walk-screens.ts:234 reads `describeUnanswered(server)` after the last condition | PASS |
| R06 | A10b, no declared route in five applications | `196bb1567` `routes` in the five walks. Run: `/nouvelle-page` added to the table of last-loop-lepin, then of Archipel, gives `the route /nouvelle-page is opened by /nouvelle-page, which no screen is`. A new `nouvelle.html` in borso-fr is named too. Borsouvertures and Mois des Darons use `satisfies Record<AppScreenKind, string>` and `satisfies Record<ScreenName, string>` | PASS |
| R07 | A11b, no picture of a screen that did not open | `196bb1567` scripts/screens/walk-screens.ts:246. Seen in my probes: `todos-usual-did-not-open-375x553.png` | PASS |
| R08 | A14b, the transition dialog of Pragma marked as a viewer | `196bb1567` apps/pragma/site/src/components/organisms/SceneTransitionStrip.tsx:50: the mark is on the note alone, opened by its own control. The Pragma walk opens `transition` and `transition note` with no defect | PASS |
| R09 | D01, the test that pinned `['none', ['plain']]` | `196bb1567` screen-walk.core.test.ts:108 now expects `['none', ['plain', 'banner', 'offline']]` | PASS |
| R10 | D12, no test on a screen that did not open | `196bb1567` walk-screens.browser.test.ts:77 `says a screen did not open for %s, and shoots it`, `expect(faults).toEqual([…])` at :79 | PASS |
| R11 | D14, no test on `--only` and `--shots` | `196bb1567` screen-walk.core.test.ts:94 and :100, walk-screens.browser.test.ts:135 | PASS |

The two non-blocking findings of round 1 are fixed as well. The spec now says "one entry of two or three lines", and last-loop-lepin imports `MAXIMUM_STATION_NAME_LENGTH` and `MAXIMUM_WERO_HANDLE_LENGTH`.

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | `05-frontend-architecture.md`: "Never shrink a tap target or hide the overflow" | read in the diff, then measured | `minmax(min(2.75rem, calc((100vw - 1.5rem) / …)), 1fr)` at apps/skull-king/site/src/components/molecules/ScoreGrid.tsx:100. With eight players each score button is 37.3 px wide at 320 px, where the line it replaces kept 44 px. The spec of the score keeper says "Touch targets are at least 44 px". At 375 px it measures 44.1 px, and each is 56 px high. Introduced: this branch; Fix size: one line | FAIL (non-blocking) |
| B02 | Standards checklist: "a test name states the behaviour and the condition" | read in full | `says so when a screen never shows what it must, or a step finds nothing` at scripts/screens/walk-screens.browser.test.ts:86 only tests the first half. No test reads `finds no …`, the message of `describeFailure`. Introduced: this branch; Fix size: one file | FAIL (non-blocking) |
| B03 | Standards checklist, every other `reviewer` bullet | `scripts/screens` read in full, the application components as diff hunks | no finding. The components were not reread whole | PASS |
| B04 | Lint, and no type assertion beyond `as const` and `as unknown`, no `any` | `oxlint --type-aware` on `scripts/screens`, the walks and the changed components; `grep -nw any`; `grep -nE '\bas [A-Z]'` | no output | PASS |
| B05 | Types | `pnpm -r run typecheck`, `pnpm exec tsc -p tsconfig.json` | both exit 0 | PASS |

## C. Tests pass

`scripts/pre-push-passed.sh 098a33ef3c142a67938f30cf0fa51d3f46143857` printed nothing, so everything below was run here. `<reviewed>` is that SHA.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | root | `pnpm exec vitest run --changed <reviewed> --coverage --reporter=verbose` | 0, 50 files, 987 tests, among them `scripts/screens/screen-walk.core.test.ts` and `scripts/check-vocabulary-paths.test.ts` | PASS |
| C02 | root, browser measure | `pnpm exec vitest run --config vitest.screens.config.ts --reporter=verbose` | 0, 2 files, 58 tests | PASS |
| C03 | @borso-app/archipel | `pnpm --filter <pkg> run test:core --changed <reviewed> --coverage --reporter=verbose` | 0, 474 tests | PASS |
| C04 | @borso-app/borso-fr | same command | 0, 24 tests | PASS |
| C05 | @borso-app/borsouvertures | same command | 0, 212 tests | PASS |
| C06 | @borso-app/last-loop-lepin | same command | 0, 161 tests | PASS |
| C07 | @borso-app/mois-des-darons | same command | 0, 273 tests | PASS |
| C08 | @borso-app/pragma | same command | 0, 2736 tests | PASS |
| C09 | @borso-app/skull-king | same command | 0, 34 tests | PASS |
| C10 | @borso-app/talos | same command | 0, 286 tests | PASS |
| C11 | @borso-app/banana-rush | not run: no file of it changed since `<reviewed>` | n/a | PASS |
| C12 | @borso-app/last-loop-lepin, e2e | `pnpm --filter <pkg> run test:e2e --changed <reviewed> --reporter=verbose`, because two constants of its `api/` are now exported | 0, 36 files, 410 tests | PASS |
| C13 | the other applications, e2e | not run: this feature changed no `api/` or `domain/` file of theirs. The changes under `api/` in Pragma and Archipel came with `main` | n/a | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 9: a failure nobody asked for | `the screen of a failure` at walk-screens.browser.test.ts:76, expects `shows #not-found`; `accepts the failure of a screen walked for it` at :100. They hold the mechanism. Nothing checks that a walk names its failure screen (A01). | PASS |
| D02 | 9: a screen that still loads | `says that %s did not open` at walk-screens.browser.test.ts:96, with `Chargement…` and `aria-busy`; `waits for a screen that loads, and accepts one walked for its loading` at :106. No case for the other loading states (A02). | PASS |
| D03 | 9: a screen that shows nothing | `['', 'shows nothing']` at walk-screens.browser.test.ts:93, `toEqual` at :97 | PASS |
| D04 | 10: an application without `<Route>` lists its routes, each opened by a screen | `asks for the routes of the walk, and is content once each names a screen` at screen-walk.core.test.ts:66; `names a route whose screen nobody walks` at :74 | PASS |
| D05 | 11: `--shard` | `gives each shard its part, and loses none` at screen-walk.core.test.ts:100 | PASS |
| D06 | 11: a pattern that matches no screen fails | (none found) No test imports or spawns `check-screens.ts`. Without the check at check-screens.ts:55, `--only zzz` would print "no defect on 0 screens" with every test green. | FAIL (blocking) |
| D07 | 13: a run ends | (none found) No test holds a page that draws no frame (A04) | FAIL (blocking) |
| D08 | 16: a banner that shows on no screen is a defect | (none found) walk-screens.browser.test.ts:119 only tests a banner that shows, `expect([...bannersSeen]).toEqual(['home'])`. Deleting `isBannerLost` at check-screens.ts:67-71 keeps every test and every clean walk green. | FAIL (blocking) |
| D09 | 17: `data-text-viewer`, `data-opens-text`, `data-floats-over` | layout-scan.browser.test.ts:206, :158 and :186, `toEqual([])` at :230 | PASS |
| D10 | 17: `data-scrolls-sideways` | (none found) No test under `scripts/` names the attribute. The Pragma walk holds a timeline that carries it, so removing the rule should turn that walk red. I did not run that. | FAIL (non-blocking) |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the revision write to a database or keep server state? | The only file of this feature under an `api/` is `apps/last-loop-lepin/api/src/edition/edition-settings.schema.ts`, where two constants gain `export`. No `*.service.ts`, `*.repository.ts` or `*.controller.ts` is in the first-parent list. | PASS |

## Blocking findings

- A01 — a screen that shows its load failure passes the walk in Talos and in Mois des Darons
- A02 — seven of the loading states of the applications are not seen as loading, Talos's spinner among them
- A04, D07 — a page that stops drawing hangs the whole run with no output, seen once on last-loop-lepin, and no test holds it
- D06 — no test holds "a pattern that matches no screen fails"
- D08 — no test holds "a banner no screen shows is a defect"

## Non-blocking findings

- A09 — the spec says nothing but four attributes is forgiven, and menus, tooltips, popovers and opened drawers are too
- B01 — the score buttons of Skull King fall to 37 px at 320 px with eight players
- B02 — a test title promises a step that finds nothing, and does not test it
- D10 — no test names `data-scrolls-sideways`

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- Round 1's A13b, the ten minutes on a CI runner, still has no CI run to read: GitHub returns none for the branch. Here the walks that ended took 23 to 333 s, build included, and Pragma took 333 s in one piece.
- A cover with an inline `pointer-events: none !important` still escapes the measure. Does any site write one? I found the case with a probe and did not look for a real one.
- The stall of A04 was seen while a probe of mine drove a second browser on the machine. Does it need a loaded machine to appear?

## Verdict: FAIL
