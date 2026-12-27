# Technical validation — Friction inventory of PR #606

- Spec: [`../inventory.md`](../inventory.md)
- Plan: none (kaizen sweep)
- Branch: claude/pensive-ptolemy-ardt4u
- Base: 3cbee9195260105b5e6d4f046810cbb5954ad5fa
- Run at: 2026-12-27T02:55:06Z
- Round: 1, on the revision made since `technical-validation-2026-12-27-0204.md`, which was a round 2
- Reviewed: 3757d9b398fd3884e00629abe6e303d5b8296cc1
- Touched workspaces: repository tooling (`scripts/hooks`). `@borso-app/mois-des-darons` has no change since the base

This report reads `3cbee919..3757d9b3`, less the offline spec and its six applications, which another validator reviews. What is left is one code change, `2f800caca` in the `screenshot-page-health` hook, and log lines. The rows on Mois des darons stand in the reports of 0125 and 0204.

The blocking findings A11 and D14 and the non-blocking A13 of the 0204 report are about Last Loop. They were **not re-checked here**. The PASS below says nothing about them.

0 use cases routed to /visual-validation; out of scope for this report.

The probes were source edits, restored after each run, and pages kept in the scratchpad.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Title of `2f800caca`; no inventory row names it | A button behind an open modal is no longer called covered | scripts/hooks/checks/screenshot-page-health.core.ts:26-28 | `const modal = document.querySelector('dialog:modal');` then `if (modal !== null && !modal.contains(control)) return [];`. In Chromium, on a page with one modal over a button, the scan without these lines printed `nobody can tap "P"`, and with them `[]` | PASS |
| A02 | Same | A covered button is still named with no modal, and inside a single modal | same | In Chromium, both pages gave the same finding with and without the change: `nobody can tap "P"` and `nobody can tap "In"`, each « which a div with no background covers » | PASS |
| A03 | Same | A covered button is still named when two modals are open | screenshot-page-health.core.ts:26 | `querySelector` returns the first modal of the document, not the one on top. **Failing case:** two sibling modals, the second opened over the first, with a button of the second under a clear box. Before the change the scan named that button (`Upper`). Now it does not, and the screenshot reads as healthy for it. Talos can open this pair: a long press on a page of the late-pages sheet (`LatePages.tsx:40`) opens `ActionSheet`, which `AppShell.tsx:58` renders after the page. No button of that sheet is known to be covered today. A nested pair keeps the finding | FAIL (non-blocking) |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware scripts/hooks/checks/screenshot-page-health.core.ts scripts/hooks/checks/screenshot-page-health.core.test.ts` | exit 0, nothing printed | PASS |
| B02 | Only `as const` and `as unknown`, no `any` | `grep -nwE "any\| as "` on both files | no match | PASS |
| B03 | Standards checklist | The changed source was read in full against every `reviewer` bullet, with the blueprint `utils-pure-module` it names | No finding. No file under `apps/` or `infra/`, no `VOCABULARY.md` and no `INVARIANTS.md` changed in this scope | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | repository root | `pnpm exec vitest run --changed 3cbee9195260105b5e6d4f046810cbb5954ad5fa --reporter=verbose` | 0; 2 files, 53 tests: `screenshot-page-health.core.test.ts` (33) and `screen-fits.core.test.ts` (20) | PASS |
| C02 | @borso-app/mois-des-darons | `pnpm --filter @borso-app/mois-des-darons run test:core --changed 3cbee9195260105b5e6d4f046810cbb5954ad5fa --coverage --reporter=verbose` selects no test, since nothing changed there. Run again from the merge base, `--changed 3ab955a835e5fdebc70883d6492a1dd71b6b609f` | 0; 19 files, 182 tests, `MePage.test.tsx` among them | PASS |
| C03 | @borso-app/mois-des-darons | e2e | not run: no api/ or domain/ file changed | PASS |
| C04 | both | A sibling test for every `*.utils.ts` in `apps/mois-des-darons` and `scripts/hooks` | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | A button behind an open modal is accepted | `['accepts a button behind an open modal', { modal: 'elsewhere' }, []]` at scripts/hooks/checks/screenshot-page-health.core.test.ts:226; `expect(JSON.parse(String(await scanCoveredButton(place)))).toEqual(findings)` :229. It fails with the guard line removed | PASS |
| D02 | A button covered inside an open modal is still named | `['names a button covered inside an open modal', { modal: 'around-the-button' }, [COVERED]]` at :227, same assertion. It fails when the guard skips every button while a modal is open | PASS |

The two modals of A03 have no test. The stub answers one modal whatever the selector, so it cannot show the case.

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None | Does the diff write to a database or keep state per process? | `git diff --name-status 3cbee919 HEAD -- scripts apps/mois-des-darons infra packages .claude` prints the hook and its test alone. `const modal` lives inside the script the page evaluates, for one scan | PASS |

## Blocking findings

None in this scope.

## Non-blocking findings

- A03 — With two sibling modals open, the hook reads the first one of the document, so it no longer names a covered button in the one on top.

## Notes

- The spec is incomplete: no row of the inventory names the change to the `screenshot-page-health` hook. Its friction is in `docs/kaizen/claude/pensive-ptolemy-ardt4u.md`, the line of 02:24 from `visual-offline-2026-12-27-0206`.
- With two modals whose dialogs are `absolute`, the scan still calls a button of the lower one covered, as it did before the change. Only the `Modal` of Borsouvertures is `absolute`, and no pair of them open together was looked for.

## Verdict: PASS
