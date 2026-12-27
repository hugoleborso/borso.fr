# Technical validation — Friction inventory of PR #603

- Spec: [`../inventory.md`](../inventory.md)
- Plan: none, a kaizen sweep has none by design
- Branch: claude/lessons-from-pr-603
- Base: 502af9691bbdd5de9b9c29004931d73b3f12a090
- Run at: 2026-12-27T00:03:30Z
- Round: 1
- Reviewed: eeb8a1b01590fa32ce16d813f38431a9effa0575
- Touched workspaces: @borso-app/pragma

This is round 1 of the revision made since [the last review](./technical-validation-2026-12-26-2347.md), which passed at the base above. The revision holds two commits: the undo offer goes from two lines to three, a test stub takes the shape of the API, and one sentence of a dantotsu is corrected. The other rows of the spec stand in the earlier reports and are left out here. 2 use cases routed to /visual-validation; out of scope for this report.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Row 25 | The undo offer has three lines at most | apps/pragma/site/src/components/molecules/UndoSnackbar.tsx:20 | `<span title={message} className="line-clamp-3 min-w-0 flex-auto break-words">` | PASS |
| A02 | Row 25 | Two lines cut the sentence of an ordinary title, as the Notes of the visual report say | docs/features/meta/lessons-from-pr-603/validation/visual-validation-2026-12-26-2347.md, *Notes* | "A title of 42 letters keeps "removed from th…" at 375 px, and the whole sentence at 1280 px" | PASS |
| A03 | Row 24, dantotsu | 30 s is "the time these suites give a test". Two tests of Talos ask for 60 s, "and neither reads the day" | apps/pragma/vitest.config.ts:30; apps/talos/vitest.config.ts:59; apps/talos/api/src/agent/agent-connection.test.ts:163, :173 | `testTimeout: 30_000,` in both database suites, and `}, 60_000);` twice in Talos. A search for a numeric timeout after `},` or `timeout:` in the API tests of both applications finds no other test above 30 s. The Talos file holds no `Date`, and the two tests assert statuses and escaped errors only, such as `expect(statuses.slice(1)).toEqual([200, 200, 200, 200])` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware apps/pragma/site/src/components/molecules/UndoSnackbar.tsx apps/pragma/site/src/components/organisms/BarPlaceSearch.test.tsx` | exit 0, no output | PASS |
| B02 | No type assertion, no `any` | `grep -nwE 'any\|as'` on the same files | no match | PASS |
| B03 | Standards checklist, every `reviewer` bullet | `UndoSnackbar.tsx` read in full, against the blueprint `molecule-presentational` it names | no finding. The text it cuts stays whole in `title={message}` | PASS |
| B04 | Types | `pnpm --filter @borso-app/pragma run typecheck` | exit 0 | PASS |

## C. Tests pass

`<base>` is 502af9691bbdd5de9b9c29004931d73b3f12a090. The coverage table reads 0/0, because no gated file changed.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed <base> --coverage --reporter=verbose` (15 files, 459 tests, among them `screens-fit-safari.test.tsx`) | 0 | PASS |
| C02 | @borso-app/pragma | e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/pragma | Each `*.utils.ts` has a sibling test | none missing | PASS |
| C04 | pnpm-lock.yaml | Changed since the base | no | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 5. The undo offer keeps to three lines, whatever the length of the title | layout | routed to /visual-validation |
| D02 | 5. A title of 42 letters shows whole with its sentence at 375 px wide | layout | routed to /visual-validation |
| D03 | 1. The place search of a new bar starts once the typing has stopped, with the stub now in the shape of the API (`context.json({ hits: outcome.hits })`, bars.controller.ts:31) | `it('asks once, for the whole text, when the typing stops')` at BarPlaceSearch.test.tsx:26, `toEqual(['?query=Le+Truskel'])` (:32). Probed with `settleNow` in place of `settleLater`: red, `expected [ Array(2) ] to deeply equal [ '?query=Le+Truskel' ]` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the revision write to a database or keep per-process state? | `git diff --name-status <base>...HEAD` lists one source file, `UndoSnackbar.tsx`, one test and documents. No service, repository or controller is among them, and the component holds no module-level variable but the constant `SNACKBAR_CLASS` | PASS |

## Blocking findings

None.

## Non-blocking findings

None.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- D01 and D02 have no visual report on the branch. The last one, `visual-validation-2026-12-26-2347.md`, checked two lines. The commit `d611ac381` gives its own measure of three lines (78 px at 375 x 667), which this review did not repeat.

## Verdict: PASS
