# Technical validation — Large text is a share of the screen, in the nine applications

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (kaizen, by design)
- Branch: claude/lessons-from-pr-622
- Base: e3a2d1698a8c80028f0fce791cca24af610c0334
- Run at: 2026-12-27T23:18:12Z
- Round: 2
- Reviewed: 4e521e1f84f862642465e78be65c46bf5ad9cff8
- Touched workspaces: `apps/borso-fr`, `apps/borsouvertures`, `apps/pragma` (one test), `apps/archipel` (one browser test helper), root tooling (`scripts/`, `lint-rules/`, `.husky/`)

This round reads `git diff 9b0ca4b51821e509557c66069e7f24f08c2f227c..HEAD` only. The other rows stand in [`technical-validation-2026-12-27-2235.md`](./technical-validation-2026-12-27-2235.md). Commit `91b270486` carries new scope that round 1 never read: `launchChromium` draws no 3D, and the start page of borso.fr opens without WebGL. Its files get rows in A and D. 5 use cases routed to /visual-validation; out of scope for this report. Numbers below were measured on the built sites in Chromium. Every probe was put back, and `git status --short` prints nothing.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 7, 8, and the message of `91b270486`: "Dropped on purpose: no measuring browser sees what WebGL draws, which the measure never read" | Turning 3D off takes nothing from what `pnpm screens` measures | scripts/browser/chromium.setup.ts:11; apps/pragma/site/src/routes/sessions/stage-full-screen.core.ts, `isFullScreenToggleShown` | False for Pragma's gear page (`/sessions/:sessionId/gear`). Without WebGL the stage goes to `failed`, so the page shows « La 3D ne s'affiche pas sur cet appareil. La liste marche. » and hides the « Plein écran » button, which is HTML. On the plain gear page, with usual and longest data, on the six sizes: with the flag, that message and no button; without it, no message and the button. **Failing case:** add `-ml-20` to the button's class in ConcertStage.tsx, then `pnpm screens pragma --only gear`. Without the flag: `cut: button "Plein écran", 0 % of it shows`, exit 1. With the flag, as shipped: `no defect on 8 screens and sheets`, exit 0. The walk measures the error state of this page, and nothing measures the page a phone shows | FAIL (blocking) |
| A02 | not in the spec (inventory row 23) | The start page of borso.fr opens without its stars where WebGL is refused | apps/borso-fr/site/src/main.tsx:29-35 | `const canDrawStars = isWebglOffered();` guards the render. Built page with `--disable-3d-apis`: no canvas, no page error. With WebGL: one canvas | PASS |
| A03 | not in the spec | Archipel's browser tests keep running without 3D | apps/archipel/browser/table-stage.test-utils.ts:28 | The flag moved from this file to the launcher, so the browser starts with the same arguments. Both `archipel-table` jobs of run 52185556248 pass | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | C01, the Pragma stylesheet test | `79588ad8b` apps/pragma/site/src/lib/design-tokens.utils.test.ts:79. The file passes, 22 tests | PASS |
| R02 | A10, D05, a text in a list that scrolls down | `d77e2681f` scripts/screens/layout-scan.ts:301, `block.closest('[data-scrolls-sideways]')`. Replayed with `pnpm screens talos --only 'graph week'`: `w-14` names 7 dates (`58 px in a box of 56 px`), `w-13` 7 (`52 px`), `w-5` 6 (`20 px`), and `w-[7ch]` none. New case in layout-scan.browser.test.ts:210 | PASS |
| R03 | A08, D02, a class outside `className` | `d77e2681f` scripts/check-stylesheet-contents.sh:302-312. Planted in a map named `LOOK_BY_KIND`: `text-[36px]`, `text-[22.5px]` and `lg:text-[2rem]/none` are refused. Tests cover a map, `!text-[40px]`, `text-[length:40px]` and markup. CI runs the check on the whole tree (ci.yml:97), and the pre-commit scope now names `html` | PASS |
| R04 | A02, the five links of borso.fr | `d77e2681f` apps/borso-fr/site/index.html:113, 122, 131, 141, 151. All five are 18.77 px at 320 and 22 px at 375 | PASS |
| R05 | A14, D10, a change at the root of the repository | `d77e2681f` scripts/screens.sh:26, `git status --porcelain -- . ':!docs'`. The test now writes `pnpm-workspace.yaml` and expects a new walk | PASS |
| R06 | A03, dismissed: "those sizes of Mois des darons already follow the height left on the screen, and the spec now names them out of scope" | The claim holds. Each size named in A03 subtracts `var(--shell-shortage)` or `var(--window-shortage)`, which tokens.css:182-183 compute from the height. The spec's *Out of scope* names them | PASS |
| R07 | A04, the training figure at 375 px wide | `d77e2681f` tokens.css:276, `min(2.25rem, 34cqi)`. `10/10` is 36 px at 375x553, 100.9 px wide in 106.3. At 320 it is 83.8 in 88.0, and at 667x375 85.3 in 89.6 | PASS |
| R08 | B05, the advice `type-22.5` | The rule is gone. The new message says `Write type-<whole px> in a class` | PASS |
| R09 | B06, the dantotsu and standard 08 claimed more than the measure did | True since R02: the replay with `w-14` gives the 58 px and 56 px the dantotsu states | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint and types | `pnpm exec oxlint`; `tsc --noEmit` in `apps/borso-fr` | exit 0 for both | PASS |
| B02 | No `any`, assertions limited to `as const` and `as unknown` | `grep` on the changed source files | `as const` at main.tsx:22 only | PASS |
| B03 | Standards checklist, every `reviewer` bullet | `main.tsx`, `webgl-support.adapter.ts`, `TrainingFigure.tsx`, `chromium.setup.ts` and `screens.sh` read in full; changed hunks for the rest | No finding. The WebGL question sits in an `.adapter.ts` file, and the pre-commit scope names each kind of file the check now reads | PASS |
| B04 | Behaviour 6, "in a class wherever it is written" | Other ways to write a fixed size in a class | scripts/check-stylesheet-contents.sh:310. Planted `[font-size:40px]` and `text-[calc(40px)]` in a `.ts` file of a site: the check exits 0. No site writes the first form today. Introduced: this branch; Fix size: one line | FAIL (non-blocking) |

## C. Tests pass

`scripts/pre-push-passed.sh 9b0ca4b5…` printed nothing and exited 1, so the runs below are this review's. `<sha>` is `9b0ca4b51821e509557c66069e7f24f08c2f227c`.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/borso-fr | `pnpm --filter @borso-app/borso-fr run test:core --changed <sha> --coverage --reporter=verbose` | 0, 3 files, 16 tests | PASS |
| C02 | @borso-app/borsouvertures | the same command | 0, 31 files, 157 tests | PASS |
| C03 | @borso-app/pragma | the same | 0, 1 file, 22 tests | PASS |
| C04 | @borso-app/archipel | the same selects no test, because the one changed file belongs to the browser suite. Evidence taken from CI on this commit: `archipel-table (1/2)` and `(2/2)` | success | PASS |
| C05 | root tooling | `pnpm exec vitest run scripts/screens.test.ts scripts/check-stylesheet-contents.test.ts --reporter=verbose` | 0, 22 tests | PASS |
| C06 | root, browser measure | `pnpm exec vitest run --config vitest.screens.config.ts layout-scan --reporter=verbose` | 0, 67 tests | PASS |
| C07 | the nine applications, new measure | The `screens` jobs of CI run 52185556248 on this commit. Here: borso.fr, 47 screens and sheets, and `borsouvertures --only summary`, both `no defect` | success | PASS, except what A01 shows is not measured |
| C08 | e2e | not run: no api/ or domain/ file changed | none | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 6: a large fixed text is refused in a map, with `!`, with `length:` and in markup | `refuses a large fixed text in %s`, scripts/check-stylesheet-contents.test.ts:74-77: `expect(stdout).toContain('keeps its size on every screen')` | PASS |
| D02 | 7: a text past its box inside a list that scrolls down | `names wider than its box for a date past its box in a list that scrolls down`, scripts/screens/layout-scan.browser.test.ts:210 | PASS |
| D03 | 10: an uncommitted file at the root walks again | `walks again over files nobody committed, and when nothing was waited for`, scripts/screens.test.ts:86-88: `expect(countWalks(root)).toBe(4)` | PASS |
| D04 | The start page opens without its galaxy where the browser draws no 3D | `opens without its galaxy in a browser that draws no 3D`, apps/borso-fr/site/src/main.test.tsx:51-53: `expect(mountedGalaxy.pausedFlags).toEqual([])` | PASS |
| D05 | The browser is asked whether it draws 3D | `is false where the browser draws no 3D`, apps/borso-fr/site/src/warp/webgl-support.adapter.test.ts:13: `expect(isWebglOffered()).toBe(false)` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Database and API state | Does this diff write any? | `git diff --name-status <sha>..HEAD` lists no file under an `api/` or a `domain/`, and no service, repository or controller | PASS |

## Blocking findings

- A01 — With 3D off in `launchChromium`, `pnpm screens` measures Pragma's gear page in its error state, so a cut « Plein écran » button answers `no defect`.

## Non-blocking findings

- B04 — The check accepts `[font-size:40px]` and `text-[calc(40px)]` in a class.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- A01, what a fix has to keep: the time borso.fr won comes from its galaxy alone. `pnpm screens pragma --only gear` took 35 s with 3D and 19 s without, one run each. Could the flag be passed by the callers that need it, as Archipel's did before, or could the walk refuse the text of `gear.stage.unavailable` as a wrong screen? The second alone would only turn the walk red.
- Standard 10 now says the launcher "draws no 3D" and does not say that a page with a fallback is then measured in that fallback.
- CI run 52185556248 is red on `history-and-types`, at `check-feature-records.ts` alone. It asks for a visual-validation report and for a passing technical report, which are the steps still to come. This is not a finding about the code.

## Verdict: FAIL
