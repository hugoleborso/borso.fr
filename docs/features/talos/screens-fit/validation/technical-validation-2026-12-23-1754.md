# Technical validation — Every Talos screen fits, with no unnecessary text

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none
- Branch: claude/serene-ptolemy-trx06m
- Base: a8cc25e8944a47dc975bef30630e513ced318e3c
- Run at: 2026-12-23T17:59:53Z
- Round: 2
- Reviewed: c4a4b2bd58b791bd094dd37ab2dcaa4f07d6b9ea
- Touched workspaces: @borso-app/talos

The range since round 1 holds seven commits. Only `5079a6c82` changes Talos code. The pragma and skull-king commits belong to other specs and were not reviewed here.

4 use cases routed to /visual-validation; out of scope for this report. They are the long todo at 17 px on 28, the table that keeps its words whole, the title drawn whole in the row, and the absence of an empty band under a cut text.

Paths are under `apps/talos/site/src/`. "Probe" means a static page holding the class names of the changed components and the CSS of `vite build`, opened with `agent-browser` at 375 x 667. It is not the running app.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | B19, amended | The row holds the whole title of the text | components/atoms/TextViewer.tsx:36 | `text-balance wrap-anywhere`, with `line-clamp-2` gone. Probe: a title of 309 characters takes 240 px of 240, and leaves 410 px to the text | PASS |
| A02 | B19, amended | The row holds the title and the close button, "then the text, and only the text scrolls" | components/atoms/TextViewer.tsx:34 | `shrink-0` on a header whose title has no limit any more. Failing case, probe: a title of 1000 characters makes a header of 761 px in a screen of 667, so the text gets 0 px and cannot be read, and the end of the title is cut. No title of that length was seen, so this is not blocking | FAIL (non-blocking) |
| A03 | B19, amended | A long todo is 17 px high on lines of 28 px | components/organisms/TodoDetail.tsx:118 | `'m-0 text-heading in-data-text-viewer:text-reading wrap-anywhere'`. Probe: 17 px, 28 px, weight 400 | PASS |
| A04 | B19 | A commitment that is only its title takes the same size in the viewer | components/organisms/CommitmentWithSources.tsx:50 | `in-data-text-viewer:[&_h3]:text-reading`. Probe: 17 px, 28 px, weight 400 | PASS |
| A05 | B19, amended | A table keeps its words whole and moves sideways when it is wider than the screen | components/atoms/MarkdownContent.tsx:28 | `[&_table]:wrap-break-word [&_table]:overflow-x-auto`. Probe, five columns: 412 px of content in 335, « Confirmation » on one line | PASS |
| A06 | B19 | A longer text stops at the end of a whole line | lib/whole-lines.core.ts:10 | `lines.filter((line) => line.bottom <= frameHeight && line.top < room).map((line) => line.bottom)`, then the largest | PASS |

The removed padding of a code block and the links of a commitment title are not in the spec.

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A08, the viewer cut a long title at two lines | `5079a6c82` components/atoms/TextViewer.tsx:36. The same title length, 309 characters, is now whole (A01) | PASS |
| R02 | A12, the draft of a learning opens at 14 px on 21 | Dismissed by the spec, amended in `5079a6c82`: "The draft of a learning is a diff and keeps its code look". The claim holds: components/organisms/PendingProposal.tsx:64 gives `'code'` to `isLearning(proposal)` alone, and `'prose'` to every other draft | PASS |

Round 1 had no blocking finding.

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 7 changed Talos files | exit 0, nothing printed | PASS |
| B02 | Type assertions and `any` | `grep -nP '\bany\b\|\bas (?!const\b\|unknown\b)\w+'` on the same files | no match | PASS |
| B03 | Types | `pnpm run typecheck` in `apps/talos` | exit 0 | PASS |
| B04 | Standards checklist, every `reviewer` bullet | the 5 changed source files read in full | No finding. No `VOCABULARY.md` or `INVARIANTS.md` of Talos changed | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/talos | `pnpm --filter @borso-app/talos run test:core --changed a8cc25e8944a47dc975bef30630e513ced318e3c --coverage --reporter=verbose` | 0. 17 files, 177 tests, 100 % coverage. It names `whole-lines.core`, `clipped-text.adapter`, `LongText`, `TodoDetail` and `CommitmentDetail` | PASS |
| C02 | @borso-app/talos | `test:e2e` | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/talos | `scripts/mutate-changed.sh a8cc25e8944a47dc975bef30630e513ced318e3c apps/talos` | 1. See below | FAIL (blocking) |
| C04 | @borso-app/talos | Every `*.utils.ts` has a sibling test | none missing | PASS |

C03 stops at its first test run, before any mutant:

```
ERROR DryRunExecutor One or more tests failed in the initial test run:
	trackClippedText cuts the text above the first line its frame would slice
		The property "getClientRects" is not defined on the object.
ConfigError: There were failed tests in the initial test run.
[mutate-changed] mutation failed for: talos: 2 file(s)
```

- **Cause.** `lib/clipped-text.adapter.test.ts:66` now calls `vi.spyOn(Range.prototype, 'getClientRects')`. jsdom has no such method. `apps/talos/vitest.config.ts:37` loads `scripts/vitest-jsdom-missing-apis.js`, which adds it. `apps/talos/vitest.mutation.config.ts`, the one Stryker uses, loads no setup file. Round 1 passed because the test assigned the method instead of spying on it.
- **Shown without Stryker.** `pnpm exec vitest run --config vitest.mutation.config.ts site/src/lib/clipped-text.adapter.test.ts` in `apps/talos` fails 1 test of 6 with the same message.
- **What it breaks.** `.github/workflows/ci.yml:468` runs the same script on the pull request.
- **Nothing else is behind it.** With the method defined in the test just before the spy, a probe since reverted, the script exits 0 with 61 mutants killed and 0 survived.

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | A cut text stops at the end of a whole line | `stops under the last line the frame shows whole, so no empty band follows it` at lib/whole-lines.core.test.ts:12: `expect(selectWholeLinesHeight(LINES, 40)).toBe(24)` | PASS |
| D02 | A whole line beside a cut one, as in a table | `drops a whole line that sits beside or under a cut one` at lib/whole-lines.core.test.ts:18: `expect(selectWholeLinesHeight(cells, 40)).toBe(24)` | PASS |
| D03 | The cut is applied to the text | `cuts the text above the first line its frame would slice` at lib/clipped-text.adapter.test.ts:58: `toBe('inset(0px 0px 48px)')`. It passes in the core run and fails in the mutation run (C03) | PASS |
| D04 | The row holds the title of the text | `opens a text longer than its frame in the viewer on a tap, and closes it` in components/molecules/LongText.test.tsx: `expect(viewer.querySelector('header')?.textContent).toBe('Le contexte')`. That the title is drawn whole is routed | PASS |
| D05 | A text that is only its title leaves the close button alone | `reads a title without a text whole in the viewer, and not a second time in its header` in components/molecules/LongText.test.tsx: `expect(document.querySelector('dialog header')?.textContent).toBe('')` | PASS |
| D06 | The title drawn whole, the long todo at 17 px on 28, the table, the empty band | routed to /visual-validation | routed to /visual-validation |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | The Talos part of the diff | Does it write to a database or keep state? | No. `git diff --stat` lists no file under `apps/talos/api/` or `apps/talos/domain/`, and the seven changed files add no module-level variable but class names | PASS |

## Blocking findings

- C03: the mutation gate fails on `clipped-text.adapter.test.ts`, because the config Stryker uses does not define `Range.prototype.getClientRects`.

## Non-blocking findings

- A02: a title of 1000 characters fills the viewer on a phone and leaves no room for its text.

## Notes

- `selectWholeLinesHeight([{ top: 30, bottom: 38 }, { top: 32, bottom: 60 }], 40)` is 38 by reading, so 6 px of the cut line would show. It needs two side-by-side lines that start at different heights. No screen was found that draws them. Can a table cell with code beside a cell of text do it?
- The commit `1ec6d603a`, the full-screen stage of pragma, adds no validation report in this range. Is its review run under the pragma spec?

## Verdict: FAIL
