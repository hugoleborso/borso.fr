# Technical validation — Friction inventory of PR #595

- Spec: [`../inventory.md`](../inventory.md)
- Plan: none, a kaizen sweep has none by design
- Branch: claude/lessons-from-pr-595
- Base: 2999ec6e9469036d02f5b631999db4a7717d5aba
- Run at: 2026-12-26T19:53:36Z
- Round: 2
- Reviewed: 966392ec0ba4f03d70e3ddb8f1710d629e3b6b24
- Touched workspaces: @borso/shared, the scripts at the root

Scope: `git diff 029ba15b0e2f9d9aa61a873786a1414dc8c3ad52..966392ec0ba4f03d70e3ddb8f1710d629e3b6b24`, one commit and no merge. The rows it does not touch stand in the report 2026-12-26-1939. The commit message and the inventory dismiss no finding of round 1.

0 use cases routed to /visual-validation; out of scope for this report.

"Broken line" names a line changed on purpose before its tests ran. Each file was restored after its probe, and the tree was clean at the end.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Rows 02 and 43 | On a locked page that hides something, the scan says so and judges nothing | scripts/hooks/checks/screen-fits.core.ts:58 | `if (findings.length === 0 && isLocked('Y') && hidden > 1) return 'not judged, the page is locked with ' + hidden + ' px under the window';`. In Chromium at 375 by 553, a locked body and a locked `html` over a 700 px block both answered "not judged, the page is locked with 147 px under the window", the figure of the dantotsu. A locked page that fits answered `[]` | PASS |
| A02 | Row 02, its dantotsu: "`[]` now means only that the scan looked and found nothing" | The sentence holds for every page | docs/dantotsus/the-scan-that-answered-nothing-when-it-had-not-looked.md:68 | It holds for the height only. **Failing case**, run in Chromium at 375 by 553: `html, body { overflow: hidden }` with a block 700 px wide and its button at 600 px. The button is off the screen and the scan answers `[]`. `inspect` skips a locked root on both axes, and line 58 reads `isLocked('Y')` alone. Pragma locks its width on every page, `html { overflow-x: hidden; }` at apps/pragma/site/src/styles/tokens.css:315. The *Limit* line does not name this case. The scan did the same before this branch. The sentence is new. Introduced: this branch; Fix size: one line, in *Limit* or in the scan | FAIL (non-blocking) |
| A03 | Row 41, the spec of #595 | The spec says what a tap on a tab does to the folded header | docs/features/meta/screens-fit-safari/spec/spec.md:44 | "Choosing another tab brings them back too, and tapping the tab already chosen changes nothing." The code does it, `if (view === viewChoice.view) return;`, and `SetlistEditorPage.test.tsx` passes, 14 of 14 | PASS |
| A04 | Note of round 1 | The typecheck of `packages/shared` reads the moved helper | packages/shared/tsconfig.json:25 | `"styles/**/*.ts",`. `tsc --listFilesOnly` lists `styles/class-length.test-utils.ts`, and `typecheck` exits 0 | PASS |
| A05 | Row 11 | The knowledge entry is still printed on what the scan says | docs/knowledge/a-list-that-scrolls-alone-in-a-page-that-does-not.md:6 | `- 'the page is locked with \d+ px under the window'` matches the new sentence. `check-knowledge-triggers.sh` exits 0 | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A02 (blocking) | `966392ec0` scripts/hooks/checks/screen-fits.core.ts:58. The same case was run again on the local Pragma, setlist "Set principal", menu "More for Slow Burn" open. The scan answered "not judged, the page is locked with 472 px under the window" at 375 by 667, 586 px at 375 by 553 and 489 px at 390 by 650, and `[]` with the menu closed each time. The hook reports only what matches `/^"\[.+\]"$/su`, so it says nothing on that answer | PASS |
| R02 | D05 (blocking) | `966392ec0` scripts/local-servers.test.ts:68, `'prints the error GitHub recorded, and no notice, when a run leaves no pictures'`, `toBe('[iphone] the run left no pictures: no Mac\n')` at :90. Broken lines: the `select` on `failure` removed, and the message no longer read, each fails it | PASS |
| R03 | D06 (blocking) | `966392ec0` scripts/hooks/checks/screenshot-page-health.core.test.ts:82, `'names a blank tab, which has no image to miss'`, `toBe('["the tab in front is blank, see agent-browser tab"]')` at :97. Broken line: the `about:blank` test made false, it fails | PASS |
| R04 | A06 (non-blocking) | `966392ec0` scripts/quality/shared-package-admission.core.ts:63, "apps import it, and only a .test-utils module counts their test files", held at shared-package-admission.core.test.ts:143 | PASS |
| R05 | B03 (non-blocking) | `966392ec0` The tests with those names are gone with the code they covered. The new names say the answer, such as `'says it judged nothing on a locked page that hides 33 px of %s'` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 6 changed `.ts` files and `packages/shared/styles/*.ts` | exit 0, no output | PASS |
| B02 | No type assertion but `as const` and `as unknown`, no `any` | `grep -nwP "any\|as (?!const\b\|unknown\b)"` on the 6 files | no output | PASS |
| B03 | Standards checklist | no source file under `apps/` or `infra/`, no `VOCABULARY.md` and no `INVARIANTS.md` is changed. The changed scripts were read | no finding | PASS |
| B04 | Document gates | `check-dantotsu-front-matter.ts`, `check-doc-links.ts`, `check-negative-claims-are-dated.sh`, `check-docs-are-english.sh`, `check-named-paths-exist.sh` | exit 0 for each | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | root scripts | `pnpm exec vitest run scripts/hooks scripts/quality scripts/local-servers.test.ts scripts/browser --reporter=verbose` | 0, 63 files, 1121 tests, the four changed test files among them | PASS |
| C02 | @borso/shared | `pnpm --filter @borso/shared exec vitest run --changed 029ba15b0e2f9d9aa61a873786a1414dc8c3ad52 --reporter=verbose` | 0, no test file selected: only `tsconfig.json` changed there. `typecheck` exits 0 | PASS |
| C03 | the apps | e2e | not run: no api/ or domain/ file changed | PASS |
| C04 | @borso/shared | every `*.utils.ts` has a sibling `*.utils.test.ts` | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | A locked page that hides something is not judged, whichever box holds the height | `'says it judged nothing on a locked page that hides 33 px of %s'` at screen-fits.core.test.ts:210, `toBe('not judged, the page is locked with 33 px under the window')` at :211. Broken lines: `ROOT` or `document.body` left out of `hidden`, or the return removed, each fails it | PASS |
| D02 | A locked page that hides nothing, or a page that is not locked, gets no such answer | `'finds nothing on a locked page that hides one pixel or none, or on a page that is not locked'` at :216, `toEqual([])` at :217 and :218. Broken lines: `hidden > 0`, and `isLocked('Y')` removed, each fails it | PASS |
| D03 | A finding wins over the news of the lock | `'keeps a finding of a locked page over the news that it is locked'` at :221. Broken line: `findings.length === 0` removed, it fails | PASS |
| D04 | The dantotsu: "The hook stays silent on both, because neither is a finding" | No test hands the hook a "not judged" answer. `'says nothing for %s'` at :55 hands it other answers that are no list, so a filter that lets every such answer through fails. **Failing case**: `FINDINGS` changed to `/^"(?:\[.+\]\|not judged.+)"$/su` keeps 19 of 19 tests green, and a screenshot with a menu open then prints a `[screen-fits]` warning, the noise of round 1's A02. The shipped code is right, so nothing breaks today. Introduced: this branch; Fix size: one line, a case in the `it.each` | FAIL (non-blocking) |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep state on a server? | `git diff --name-only 029ba15b0..HEAD -- "*.service.ts" "*.repository.ts" "*.controller.ts" apps infra` prints nothing | PASS |

## Blocking findings

None.

## Non-blocking findings

- A02 — The dantotsu says `[]` means the scan looked and found nothing, and a page locked in width that cuts a button on its right still answers `[]`.
- D04 — No test hands the hook a "not judged" answer, so its silence with a menu open could be lost with every test green.

## Notes

- None.

## Verdict: PASS
