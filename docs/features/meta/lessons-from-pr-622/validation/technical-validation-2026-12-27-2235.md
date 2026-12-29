# Technical validation — Large text is a share of the screen, in the nine applications

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (kaizen, by design)
- Branch: claude/lessons-from-pr-622
- Base: e3a2d1698a8c80028f0fce791cca24af610c0334
- Run at: 2026-12-27T22:51:18Z
- Round: 1
- Reviewed: 9b0ca4b51821e509557c66069e7f24f08c2f227c
- Touched workspaces: the nine applications, `packages/shared`, root tooling (`scripts/`, `lint-rules/`)

The spec is in the short form, so categories A and D follow its *Behaviours*. 5 use cases routed to /visual-validation; out of scope for this report: sizes at 320 px and at 375 px (1 and 2), the look of the ticket (3), the figures in their columns (4), the dates of Talos (5). The walk of every screen of the nine applications ("every application is clean", 7) was not run here. CI and the visual validator own it. Where a routed claim could be read from the built CSS or from one narrow walk, category A gives what was measured.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 1 | The scale and `type-<px>` are `min(size, px / 375 of the width)` | packages/shared/styles/type-scale.css:5, :14 | `--text-4xl: min(2.25rem, 9.6vw);` and `font-size: min(calc(--value(integer) / 16 * 1rem), calc(--value(integer) / 375 * 100vw));`. Measured on the built CSS: `type-40` is 34.13 px at 320 and 40 px at 375. The nine `tokens.css` import it and the nine sites build | PASS |
| A02 | 1, 2 | "In each application", a text of 20 px or more is 85.3 % of its size at 320 px | apps/borso-fr/site/index.html:113, 122, 131, 141, 151 | The five links of the home page of borso.fr keep `text-[22px]`. Built site opened in Chromium: `22px Maman`, `22px Les sœurs`, `22px Art`, `22px Demande de date`, `22px Les 12 travaux de Bo` at 320x568 and at 375x667. Expected at 320: 18.77 px. The lint reads no `.html` file, so nothing names them | FAIL (blocking) |
| A03 | 1, 2 | The same, for the sizes of Mois des darons written as `calc(<rem> - var(--…-shortage) * k)` | apps/mois-des-darons/site/src/components/molecules/PageHeader.tsx:12, EmptyState.tsx:21, organisms/CountdownPanel.tsx:45, DayCalendar.tsx:118, WonPointsPanel.tsx:16, atoms/TextField.tsx:7, routes/GoalInvitationPage.tsx:16 | They follow the height and ignore the width. Built CSS at 320x667 and at 375x667: the page title is 50 px on both, the countdown 160 px on both. At 320x568 the title is 44.9 px, larger than the 43.4 px of 375x553. *Out of scope* keeps "the code by which […] Mois des darons […] fit a text in its room", which may cover them, but its reason (names of any length) does not fit a page title. Fix: name them in *Out of scope*, or cap them with a `vw` | FAIL (non-blocking) |
| A04 | 1 | "At 375 px wide and above, no text changes size" | apps/borsouvertures/site/src/styles/tokens.css:276 | `--text-figure: min(2.25rem, 33cqi);`. The walk measures the column at 106 px at 375 wide, and the built CSS gives 35.09 px in 106.33 px, where it was 36 px. At 667x375 a column of 90 px gives 29.7 px. Behaviour 4 needs the second, not the first: `10/10` is 101 px at 36 px and fits 106. Under 1 px, so nobody loses anything. The spec should state the exception | FAIL (non-blocking) |
| A05 | 3 | The concert ticket of Pragma keeps every size | apps/pragma/site/src/styles/tokens.css:213-241; ConcertTicket.tsx:94-120, 241 | No `--text-ticket-*` line is in the diff. The built CSS holds `.text-ticket-day => 52px`, `.text-ticket-venue-hero => 32px`. The ticket uses no other size of 20 px or more | PASS |
| A06 | 4 | The three figures stay inside their columns on the six sizes | apps/borsouvertures/site/src/components/atoms/TrainingFigure.tsx:16-18 | `<div className="@container …">`, `<dd className="text-figure …">`. `pnpm screens borsouvertures --only summary`: `no defect on 18 screens and sheets, 324 measures`. With `text-[80px]` planted the same walk names `10/10`, `+70` and `×10` as wider than their box, so this screen is measured | PASS |
| A07 | 5 | The dates of Talos hold in their box and stay aligned | apps/talos/site/src/components/organisms/WeekView.tsx:21 | `w-[7ch] shrink-0`. Measured with the shipped font: `mer. 30` is 57.516 px in a box of 57.5, where `w-14` gives 56. The box is a constant width, so the rows align | PASS |
| A08 | 6 | oxlint refuses `text-[<20 px or more>]` in a site | lint-rules/no-fixed-large-text.js:29; lint-rules/class-strings.js:5 | The rule reads `className` and the constants whose name matches `/(?:(?:CLASS\|CLASSES\|CLASS_NAME)(?:_BY_[A-Z_]+)?\|ClassName)$/`. Planted `text-[1.375rem]` (22 px) back in `FACE_BY_PLACE` of apps/archipel/site/src/components/molecules/TurnClock.tsx, a line this branch itself converted: `oxlint` exits 0. `LOOK_BY_KIND` of Mois des darons' NavigationBar.tsx, also converted here, has the same kind of name. `!text-[40px]` and `text-[length:40px]` in a `className` pass too, and both compile to a fixed 40 px | FAIL (blocking) |
| A09 | 6 | `check-stylesheet-contents` refuses a fixed `--text-*` token of 20 px or more | scripts/check-stylesheet-contents.sh:307 | `--text-[a-z0-9-]+: *(([2-9][0-9]\|[0-9]{3,})(\.[0-9]+)?px\|…rem);`. It exits 0 on the nine stylesheets, and its test refuses `22px` and `2.5rem` | PASS |
| A10 | 7 | `pnpm screens` names a text wider than its box | scripts/screens/layout-scan.ts:301 | `if (readFrames(block).frames.some((frame) => isScrollable(frame, 'X'))) return;`. `isScrollable` reads the computed `overflow-x`, and a browser computes `overflow-x: auto` for any element with `overflow-y: auto`. So no text inside a vertical list is judged. Failing case: `w-5` (20 px) in place of `w-[7ch]` in WeekView.tsx, then `pnpm screens talos --only 'graph week'`. Dates of 57.5 px stand in a box of 20 px, and the walk never prints `wider than its box` (only `covered`, because they reach the next text). With `w-13` (52 px) and with the old `w-14` it prints `no defect`. A report added right after that line, for every date, never fired. Every application keeps its rows in such a list, so "every application is clean" is not proved for them | FAIL (blocking) |
| A11 | 8 | Every browser that measures a page starts through `launchChromium` | scripts/browser/chromium.setup.ts:8-13; .oxlintrc.json:194 | `grep` finds `chromium.launch(` in that file alone. The one other launch, band-phone.test-utils.ts:134, measures no text and says so on its line. A planted `import { chromium } from 'playwright'` in `scripts/` is refused | PASS |
| A12 | 9 | `scripts/browser/screens.ts` prints the shared measure alone | scripts/browser/screens.ts:45 | ``process.stdout.write(`${size} ${fit}\n`);`` then `LAYOUT_SCAN`. `HIDDEN_CONTROLS` and its file are gone, and no code names them | PASS |
| A13 | 10 | A caller that waited for the same walk takes its clean result | scripts/screens.sh:32-35 | `if [[ -n "$asked" && "$(sed -n 1p "$lock")" == "$asked" ]]; then sed 1d "$lock"; exit 0` | PASS |
| A14 | 10 | Only "on the same committed files" | scripts/screens.sh:26 | `changed="$(git status --porcelain -- "apps/${1:-}" packages scripts)"` leaves out the root. Failing case, run on a scratch repository with two worktrees on one commit: the second has an uncommitted `pnpm-workspace.yaml`, asks for `pragma` while the first walks it, and gets `no defect` with `walks: 1`. A catalog bump, a changed `pnpm-lock.yaml` or `tsconfig.json` is thus declared clean without a walk | FAIL (blocking) |
| A15 | not in the spec | The deploy and admission scripts read `.css` | scripts/deploy/apps-importing-changed-module.ts:7; scripts/quality/check-shared-package-admission.ts:21 | For `packages/shared/styles/type-scale.css` the first prints the nine applications, and the second exits 0 | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint | `pnpm exec oxlint` on the tree | exit 0 | PASS |
| B02 | Types | `tsc --noEmit` in `apps/pragma` and `apps/archipel`, whose files now import from `scripts/browser/` | exit 0 for both | PASS |
| B03 | No `any`, assertions limited to `as const` and `as unknown` | `grep` on the changed files | None added. The only match of the diff is prose | PASS |
| B04 | Standards checklist, "`reviewer` checks that the reason on a disable comment is a claim about that line which a reader can check" | The two new disables | chromium.setup.ts:2 `this file is the launcher the rule names`; band-phone.test-utils.ts:8 `these tests read stored records and measure no text, on a profile kept across restarts`, true at :134 | PASS |
| B05 | A lint message names a fix that works | lint-rules/no-fixed-large-text.js:24 | For `text-[22.5px]` it says ``Write `type-22.5` ``. Tailwind generates nothing for that class, since the utility takes `--value(integer)`, and the text falls to the size it inherits. No such size exists today. Introduced: this branch; Fix size: one line | FAIL (non-blocking) |
| B06 | Standards checklist, "`reviewer` checks that a comment documents something the code cannot say", and prose that is true | docs/dantotsus/the-score-wider-than-its-column.md:91; docs/standards/08-styling.md:126 | The dantotsu says the new measure on the nine applications found the dates of Talos. On this commit it answers `no defect` with the old line put back (A10). The standard says `gate:screens` names a text wider than its box "even when it touches nothing", false inside a list. Introduced: this branch; Fix size: none once A10 is fixed and replayed | FAIL (non-blocking) |
| B07 | Standards checklist, the other `reviewer` bullets | Changed files, see Notes for how each was read | No API, database, form, translation, effect or new dependency in the diff. One `playwright` dependency is removed with its only user | PASS |

## C. Tests pass

`scripts/pre-push-passed.sh e3a2d169…` printed nothing and exited 1, so every run below is this review's. `<base>` is the full SHA above.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed <base> --coverage --reporter=verbose` | 1: 1 failed, 172 passed. `site/src/lib/design-tokens.utils.test.ts > the source under site/src > uses only colour, text, radius and shadow utilities the stylesheet generates`: `ENOENT … apps/pragma/site/src/styles/@borso/shared/styles/type-scale`. `compileTokens` (:74-84) resolves every import but `tailwindcss` as a relative path, and `tokens.css` now imports a package. Same failure when the file runs alone | FAIL (blocking) |
| C02 | @borso-app/borsouvertures | the same command | 0, 31 files, 157 tests | PASS |
| C03 | @borso-app/talos | the same | 0, 9 files, 145 tests | PASS |
| C04 | @borso-app/archipel | the same | 0, 20 files, 420 tests | PASS |
| C05 | @borso-app/last-loop-lepin | the same | 0, 17 files, 330 tests | PASS |
| C06 | @borso-app/mois-des-darons | the same | 0, 22 files, 204 tests | PASS |
| C07 | @borso-app/borso-fr | `run test:core --coverage --reporter=verbose`, without `--changed` because the lockfile moved | 0, 31 files, 390 tests | PASS |
| C08 | @borso-app/skull-king | `--changed` selected no test. Ran the files that read the stylesheet by path: `small-window`, `narrow-window`, `palette` | 0, 3 files, 78 tests | PASS |
| C09 | @borso-app/banana-rush | `--changed` selected no test, and no test of the application reads its stylesheet. Its one change is the import line, and `vite build` exits 0 | 0, no file named | UNVERIFIABLE |
| C10 | @borso/shared | `exec vitest run --changed <base> --reporter=verbose` | 0, `No test files found` | UNVERIFIABLE |
| C11 | root tooling | `pnpm exec vitest run scripts/screens.test.ts scripts/check-stylesheet-contents.test.ts lint-rules/no-fixed-large-text.test.js --reporter=verbose` | 0, 3 files, 19 tests | PASS |
| C12 | root, browser measure | `pnpm exec vitest run --config vitest.screens.config.ts layout-scan --reporter=verbose` | 0, 1 file, 66 tests | PASS |
| C13 | six applications | The tests that read a file by path, run by name, because `--changed` follows imports only (archipel, borsouvertures, last-loop-lepin, mois-des-darons, talos, pragma) | 0, but for Pragma, which repeats C01 | PASS |
| C14 | e2e | not run: no api/ or domain/ file changed | none | PASS |
| C15 | touched workspaces | Each `*.utils.ts` has a sibling test | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 6: oxlint refuses a fixed large text, in px and in rem | `no-fixed-large-text > invalid`, lint-rules/no-fixed-large-text.test.js:13-19: `errors: [{ messageId: 'fixed', data: { token: 'text-[1.625rem]', px: '26' } }]` | PASS |
| D02 | 6: in a site, wherever the class is written | (none found) A map named `FACE_BY_PLACE`, `!text-[…]` and `text-[length:…]` have no case, and A08 shows they pass | FAIL (blocking) |
| D03 | 6: the stylesheet gate refuses a fixed token and accepts a share | `refuses a large text size that no screen can shrink`, scripts/check-stylesheet-contents.test.ts:55: `expect(stdout).toContain('--text-title: 22px;')`, and `accepts a large text size that is a share of the screen`, :64: `.status).toBe(0)` | PASS |
| D04 | 7: a text wider than its box is named | `names wider than its box for a figure of a fixed size in a column of a third, with no neighbour touched`, scripts/screens/layout-scan.browser.test.ts:204 | PASS |
| D05 | 7: the same inside a list that scrolls down | (none found) No fixture puts the figure under `overflow-y:auto`, and A10 shows it is missed | FAIL (blocking) |
| D06 | 8: every measuring browser starts one way | **structural:** scripts/browser/chromium.setup.ts:9 holds the one `chromium.launch(`, and .oxlintrc.json:194 refuses the import elsewhere (planted, refused) | PASS |
| D07 | 9: the live look prints the shared measure alone | **structural:** scripts/browser/screens.ts:45-49 has no other scan to print | PASS |
| D08 | 10: the caller that waited takes the clean result | `gives a caller that waited for the same walk its clean result`, scripts/screens.test.ts:61: `expect(countWalks(root)).toBe(1)` | PASS |
| D09 | 10: another application, `--skip-build` or a defect walks again | `walks again for %s`, scripts/screens.test.ts:69: `expect(countWalks(root)).toBe(2)` | PASS |
| D10 | 10: files nobody committed walk again | `walks again over files nobody committed, and when nothing was waited for`, scripts/screens.test.ts:80, writes `scripts/new.ts` only. A file at the root has no case, and A14 shows it is missed | FAIL (blocking) |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Database and API state | Does the diff write any? | `git diff <base>...HEAD --name-only -- '*.service.ts' '*.repository.ts' '*.controller.ts' 'apps/*/api' 'apps/*/domain'` prints nothing | PASS |
| E02 | The result kept in `borso-screens.lock` (scripts/screens.sh:37-41) | Two callers at once | Read and written only while `flock` holds descriptor 9, and emptied before each walk (`: > "$lock"`). Two concurrent callers are fired by scripts/screens.test.ts:61. What it trusts as "the same files" is A14 | PASS |

## Blocking findings

- C01 — A Pragma test fails: its stylesheet loader cannot resolve `@borso/shared/styles/type-scale`.
- A10, D05 — `pnpm screens` never judges the box of a text inside a vertical list, so Talos's old defect still answers `no defect`.
- A08, D02 — oxlint accepts a fixed large text in a class map such as `FACE_BY_PLACE`, and in `!text-[…]` or `text-[length:…]`.
- A02 — The five links of borso.fr's home page stay at 22 px at 320 px wide.
- A14, D10 — An uncommitted change at the root of the repository takes the clean result of another walk.

## Non-blocking findings

- A03 — Seven sizes of Mois des darons follow the height and not the width, and *Out of scope* does not clearly name them.
- A04 — The training figure is 35.09 px at 375 px wide, against "no text changes size".
- B05 — The lint advises `type-22.5`, which generates nothing.
- B06 — The dantotsu and standard 08 claim the measure names what A10 shows it does not.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- C09: no test of Banana Rush covers its stylesheet, so its run proves nothing beyond the build.
- C10: `packages/shared` has no test that reads `type-scale.css`. The sizes were checked here on built CSS only. Should a test compile `type-22` and `text-4xl` and read the two numbers?
- How the files were read: the scripts, the lint rule, the scale, the launcher and `TrainingFigure.tsx` in full. In the site files whose only change is a class token, and in `layout-scan.ts`, only the changed hunks and what they call were read, not the whole file. The checklist is therefore not covered on their untouched lines.
- Once A10 is fixed, the walk of the nine applications has to run again, since it has not judged the rows of any list. Will other rows then be named?
- `ROUNDING_PX` is 1.5, and Talos's old overflow was 1.516 px. Is that defect meant to be caught by so thin a margin?
- The lyrics of Pragma's scene start at 24 px and the user sets them (`scene-view.core.ts:8`). They wrap. Does behaviour 2 mean to leave them out?
- `docs/dantotsus/the-workspace-playwright-asked-for-a-chromium-the-image-never-had.md:114` still says that `--chromium` wins in `task-speed.setup.ts`. The option is gone.

## Verdict: FAIL
