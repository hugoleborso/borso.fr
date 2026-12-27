# Technical validation — Friction inventory of PR #595

- Spec: [`../inventory.md`](../inventory.md)
- Plan: none, a kaizen sweep has none by design
- Branch: claude/lessons-from-pr-595
- Base: 2999ec6e9469036d02f5b631999db4a7717d5aba
- Run at: 2026-12-26T19:47:06Z
- Round: 1
- Reviewed: 029ba15b0e2f9d9aa61a873786a1414dc8c3ad52
- Touched workspaces: @borso-app/pragma, @borso-app/banana-rush, @borso-app/skull-king, @borso/shared, the scripts at the root

Scope: the branch's own diff against `origin/main`. The report 2026-12-26-1852 reviewed code already merged, so the brief set this as round 1 and this report takes neither its round nor its base. The claims are the `fixed:` and `dantotsu:` decisions of the inventory, plus the two knowledge entries the branch writes. Rows 21 and 26 are left out: #595 shipped them and this diff does not touch them. `no-op` and `merge` rows hold no claim about this diff.

0 use cases routed to /visual-validation; out of scope for this report.

"Broken line" names a line of the shipped code changed on purpose before its tests ran. Each file was restored after its probe.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Row 01, its dantotsu | Under the floor the scan says it judged nothing, and no longer answers `[]` | scripts/hooks/checks/screen-fits.core.ts:19 | `return 'not judged, a window under ${String(LEAST_WIDTH)}x${String(LEAST_HEIGHT)} may scroll'`. The hook stays silent on it, because `FINDINGS` is `/^"\[.+\]"$/su` | PASS |
| A02 | Row 02, its dantotsu: "lists each visible control that ends under the window and that no scroller brings back" | A locked page names the controls nobody can reach, and only those | scripts/hooks/checks/screen-fits.core.ts:55 | `const cut = isLocked('Y')` takes a page locked for the time of an overlay for a page that never scrolls. **Failing case**, run on the local Pragma: open `/setlists/<Set principal>` at 375 by 667 (6 songs, page of 1139 px), tap "More for Slow Burn". The menu sets `overflow: hidden` on `html`. The scan answers 7 findings, such as `button "07Add songs" is out of reach: it ends at 1003 px in a locked page of 667 px`. Closing the menu brings all of them back. The same page with the menu closed answers `[]`, and the scan of `origin/main` answers `[]` with the menu open. It gives 10 findings at 375 by 553 and 8 at 390 by 650. `apps/pragma/site/src/styles/tokens.css:333`, `html:has(dialog[open]) { overflow: hidden; }`, locks the page the same way under every sheet (read, not run). The hook then tells the agent that "a validation row FAILs" on a sound screen | FAIL (blocking) |
| A03 | Row 03, its dantotsu | The name of the database comes from the script's folder | scripts/local-postgres.sh:47 | `CHECKOUT_ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd -P)`. `url pragma dev` printed `pragma_dev_1662423342` from the worktree and from `/tmp`, the database its dev server had started | PASS |
| A04 | Row 07 | A `.test-utils` module is admitted on test imports | scripts/quality/shared-package-admission.core.ts:50 | ``imported.has(specifier) && (!isTest \|\| isTestFile(`${specifier}.ts`))``. `check-shared-package-admission.ts` exits 0 | PASS |
| A05 | Row 07 | One copy is left | packages/shared/styles/class-length.test-utils.ts:1 | The Skull King copy is deleted and the Banana Rush one is moved. Three tests import `@borso/shared/styles/class-length.test-utils` | PASS |
| A06 | Row 07 | The gate tells the truth about a test helper it refuses | scripts/quality/shared-package-admission.core.ts:63 | A `.test-utils` module that only Talos's tests import is refused with "A module enters packages/shared once 2 apps import it **outside their test files**". For such a module the rule is now the opposite. Introduced: this branch; Fix size: one line | FAIL (non-blocking) |
| A07 | Row 08 | `iphone.sh` prints the error GitHub recorded | scripts/iphone.sh:79 | `--jq '[.[] \| select(.annotation_level == "failure").message] \| join(", ")'`. Run with the dispatch stubbed to run 51980026644 and the real API behind it, it printed "the run left no pictures: The job was not acquired by Runner of type hosted even after multiple attempts" and exited 1 | PASS |
| A08 | Row 09 | The Pragma entry is printed on `scripts/iphone.sh` | docs/knowledge/a-pragma-preview-cannot-be-signed-into.md:6 | `- 'scripts/iphone\.sh'` under `commands` | PASS |
| A09 | Rows 10 and 11 | The two lessons are written | docs/knowledge/a-spec-bullet-that-leans-on-what-the-code-already-does.md:58, docs/knowledge/a-list-that-scrolls-alone-in-a-page-that-does-not.md:12 | "**Name the screen and the size.**" and "Four traps of PR #595" | PASS |
| A10 | Row 14 | The page check names a blank tab | scripts/hooks/checks/screenshot-page-health.core.ts:9 | `if (location.href === 'about:blank') return JSON.stringify(['the tab in front is blank, see agent-browser tab']);`. The check, run on a real blank tab, answered that sentence | PASS |
| A11 | Row 39 | The cost is written | docs/features/meta/lessons-from-pr-595/cost.md:5 | `\| #595 \| fix \| …`. The amounts were not checked | PASS |
| A12 | Row 40 | The chosen tab changes nothing | apps/pragma/site/src/routes/setlists/SetlistEditorPage.tsx:104 | `if (view === viewChoice.view) return;` | PASS |
| A13 | Row 40 | "Each of the ten lines, broken on purpose, now fails a test" | the lines named in D07 to D12 | Eleven breaks tried, each with a failing test | PASS |
| A14 | Row 41 | The spec gives the copied order its 2 seconds | docs/features/meta/screens-fit-safari/spec/spec.md:44 | "5 seconds for an export and 2 for a copied order", and `COPY_FEEDBACK_MS = 2000` at apps/pragma/site/src/lib/copy-text.hook.ts:4 | PASS |
| A15 | Row 41 | The hook carries the right blueprint | apps/pragma/site/src/components/molecules/header-fold.hook.ts:13 | `// @FollowsBlueprint hook-stateful-helper` over a `useState` with its callbacks | PASS |
| A16 | Row 41 | The link takes one place in place of three booleans, and looks the same | apps/pragma/site/src/components/molecules/BackLink.tsx:11 | `readonly place?: 'page' \| 'stage' \| 'titleLine' \| 'besideCover';`. Each entry of `CLASS_BY_PLACE` holds the classes the booleans gave | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 20 changed `.ts` and `.tsx` files | exit 0, no output | PASS |
| B02 | No type assertion but `as const` and `as unknown`, no `any` | `grep -nwP "any\|as (?!const\b\|unknown\b)"` on the same files | no output | PASS |
| B03 | Standards checklist: "a test name states the behaviour and the condition" | read in full | `])('reads a control that %s'` at scripts/hooks/checks/screen-fits.core.test.ts:224 gives "reads a control that is hidden", which does not say whether the control is reported. Introduced: this branch; Fix size: one line | FAIL (non-blocking) |
| B04 | The other `reviewer` bullets | changed source files read in full | No other finding. No `VOCABULARY.md` or `INVARIANTS.md` is changed | PASS |
| B05 | Dantotsu front matter | `pnpm exec tsx scripts/quality/check-dantotsu-front-matter.ts` | exit 0 | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed 2999ec6e9469036d02f5b631999db4a7717d5aba --coverage --reporter=verbose` | 0, 48 files, 785 tests | PASS |
| C02 | @borso-app/banana-rush | same | 0, 1 file, 10 tests, `small-window.test.tsx` | PASS |
| C03 | @borso-app/skull-king | same | 0, 2 files, 18 tests, `small-window.test.tsx` and `narrow-window.test.tsx` | PASS |
| C04 | @borso/shared | `pnpm --filter @borso/shared exec vitest run --changed 2999ec6e9469036d02f5b631999db4a7717d5aba --reporter=verbose` | 0, no test file selected. The one file added is a test helper, run by C02 and C03. `typecheck` exits 0 | PASS |
| C05 | root scripts | `pnpm exec vitest run` on the three changed `scripts/**/*.core.test.ts`, `--reporter=verbose` | 0, 3 files, 43 tests | PASS |
| C06 | root scripts | `pnpm exec vitest run scripts/quality scripts/hooks` | 0, 58 files, 1050 tests | PASS |
| C07 | the three apps | e2e | not run: no api/ or domain/ file changed | PASS |
| C08 | the four workspaces | every `*.utils.ts` has a sibling `*.utils.test.ts` | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Row 01: under the floor the scan says it judged nothing | `'says it judged nothing on a phone %s, …'` at screen-fits.core.test.ts:206, `toBe('not judged, a window under 375x553 may scroll')` at :208. Broken line: `[]` returned again, 2 tests fail | PASS |
| D02 | Row 02: a control cut by a locked page is named | `'reads a control that %s'` at screen-fits.core.test.ts:224, expecting `'button "Open" is out of reach: it ends at 700 px in a locked page of 667 px'` at :218. Broken line: `...cut` removed, 1 test fails. The case of A02, a page locked under an overlay, has no test and goes with that row | PASS |
| D03 | Row 03: the name does not depend on the caller's folder | **structural:** scripts/local-postgres.sh:47 reads `${BASH_SOURCE[0]}`, and the current folder is no input of the name | PASS |
| D04 | Row 07: a test helper is admitted on test imports, from two apps | `'admits a test helper two apps import from their test files, …'` at shared-package-admission.core.test.ts:117, `toStrictEqual([])`. Broken line: the `isTestFile` half removed, 1 test fails | PASS |
| D05 | Row 08: the script prints the error GitHub recorded | (none found) No test under `scripts/` runs `iphone.sh`, by `grep -rn "iphone\.sh" scripts --include='*.test.ts'`. Dropping `select(.annotation_level == "failure")` or the whole message leaves every test green, and the script would guess or say nothing again. Behaviour checked by hand in A07 | FAIL (blocking) |
| D06 | Row 14: the check names a blank tab | (none found) The tests hand the check a scan result already made, `BROKEN_SCAN`, and never run the scan. Broken line: line 9 of `screenshot-page-health.core.ts` removed. `vitest run scripts/hooks scripts/browser` passes, 887 of 887. `screen-fits.core.test.ts` already runs its own scan with `runInNewContext`, so the same can be done here | FAIL (blocking) |
| D07 | Row 40: the line-up folds the header of the setlist page, and another tab opens it | `'folds the header and the vote over a scrolled line-up, until another tab is chosen'` at SetlistEditorPage.test.tsx:142, `toEqual([true, true])` at :165 and `toEqual([false, false])` at :169. Broken lines: `isFoldedOnPhone`, `ref`, `LINEUP_LIST`, `headerFold.unfold()`, each fails it | PASS |
| D08 | Row 40: the vote leaves with the fold | same test, second value of `listFolded()` at :165. Broken line: `<FoldOnPhone isFolded={false}>`, it fails | PASS |
| D09 | Row 40: the chosen tab changes nothing | same test, `toEqual([true, true])` at :167. Broken line: the early return removed, it fails | PASS |
| D10 | Row 40: a notice hides the number of songs and the button for 5 seconds, then gives them back | `'gives the place of the summary and of the songs left out to a notice for 5 seconds on a phone'` in setlist-spotify-export.test.tsx, `toEqual([true, true])` at :235 and `toEqual([false, false])` at :240. Broken lines: `isHiddenOnPhone` removed, 5,000,000 ms, 3,000 ms, each fails it | PASS |
| D11 | Row 40: a pressed button over the stage is dark on light | `'turns the colours of a pressed button around, …'` at ConcertStage.test.tsx:56, `contains('aria-pressed:bg-stage-ink')).toBe(true)` at :59. Broken line: that class removed, it fails | PASS |
| D12 | Row 40: a song with source tracks has its back arrow beside its cover | `'puts the back arrow beside the cover of a song with source tracks, and of no other'` at SongDetailHeader.test.tsx:83, `expect(isBesideCover()).toBe(true)` at :88. Broken line: `isBackBesideCover` removed, it fails | PASS |
| D13 | Row 41: the two test names hold what they promise | setlist-spotify-export.test.tsx:240 checks the giving back, and SongSourceTracks.test.tsx:50 checks the cut, `toContain('line-clamp-2')` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep state on a server? | `git diff origin/main...HEAD -- '*.service.ts' '*.repository.ts' '*.controller.ts'` prints nothing, and no module-level `let`, `new Map` or `new Set` is added to an API | PASS |

## Blocking findings

- A02 — With a menu open, the scan reports the rows of a sound page as out of reach, where the scan of `main` said nothing.
- D05 — No test holds the error `iphone.sh` prints.
- D06 — No test holds the blank tab: removing its line keeps 887 of 887 tests green.

## Non-blocking findings

- A06 — The admission gate tells the owner of a refused test helper to import it outside test files.
- B03 — The names of the locked-page tests do not say whether the control is reported.

## Notes

- The dantotsu on the scan says it reports nothing on 20 screens of Pragma, among others. Were any of them shot with a menu or a sheet open? A02 shows the answer changes there.
- `packages/shared/tsconfig.json` lists its folders and does not list `styles/`, so the package's own `typecheck` does not read the moved helper. Its importers' does. Should the folder be added?
- `SetlistEditorPage.test.tsx` and the spec of #595 do not agree in scope: the spec still does not say that the chosen tab leaves the header folded. The inventory's row 40 is the only place that does.

## Verdict: FAIL
