# Technical validation — A refused write takes back only its own change

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1 change)
- Branch: claude/lessons-from-pr-574
- Base: db2b309c38c2d206b7ecab7e00730462ff604cde
- Run at: 2026-12-24T12:04:34Z
- Round: 1
- Reviewed: 68a44910da169798e7a45a9dfaefcb92dc34101c
- Touched workspaces: @borso-app/pragma

The previous report ([1151](./technical-validation-2026-12-24-1151.md)) was a round 2, so this is round 1 on the revision made since its `Reviewed:` line, three commits. They change one line of code, in `PageHeader.tsx`. The rows this diff does not touch stand in the earlier reports and are left out. 1 use case of this diff routed to /visual-validation; out of scope for this report.

Layout was measured with Playwright's Chromium on the local app, at 320, 375, 390, 430, 640, 1024 and 1280 px, on a setlist created for the check and deleted after it. Its `PATCH` and `DELETE` were answered 500.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 8, 11, and the 375 px rule of `CLAUDE.md` (1151's A02) | The rename form stays whole while a refusal shows | apps/pragma/site/src/components/molecules/PageHeader.tsx:74 | `has-[[role=alert]]:not-has-[input]:contents`. At 375 px the field is 186 px wide, Save starts at x 210 and Cancel ends at x 359, the same as with no refusal. This holds after a refused rename, a refused deletion, and both. At all seven widths Cancel is on the screen and the page does not scroll sideways (measured) | PASS |
| A02 | 8 | The menu still keeps its corner beside a refusal | the same line | The menu's box is the same before and after a refused rename, a refused deletion, and both, at the seven widths: x 315, y 52 at 375 px, x 1112, y 72 at 1280 px. At 375 px it is back there after Cancel (measured) | PASS |
| A03 | 8 | The other header that can hold a refusal and a field does not move | the same line, with apps/pragma/site/src/components/organisms/OutreachTemplateAction.tsx:29 | Its sheet holds a `textarea`, which `not-has-[input]` does not match. After a refused save of the outreach message on `/bars`, the button behind the sheet stays at x 16, y 94 at 375 px and x 891, y 77 at 1280 px (measured) | PASS |
| A04 | Out of scope, "`Add to catalogue` on a sketch … It is older" | The defect does not come from this branch | apps/pragma/site/src/components/organisms/SketchHeaderActions.tsx:33 | `git diff origin/main...HEAD` is empty for this file, and [visual report 1151](./visual-validation-2026-12-24-1151.md), D15, measured the same positions with and without the header's class | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware apps/pragma/site/src/components/molecules/PageHeader.tsx` | exit 0, no output | PASS |
| B02 | No assertion but `as const` / `as unknown`, no `any` | `grep -nP` on the changed code file | no hit | PASS |
| B03 | Standards checklist, every `reviewer` bullet | `PageHeader.tsx` read in full | no finding on a bullet | PASS |

## C. Tests pass

`<base>` is db2b309c38c2d206b7ecab7e00730462ff604cde.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed <base> --coverage --reporter=verbose`, 32 files, 292 tests, with `PageHeader.test.tsx` and `SetlistEditorPage.test.tsx` | 0 | PASS |
| C02 | e2e | not run: no api/ or domain/ file changed | n/a | PASS |
| C03 | mutation | not run: no `.core`, `.utils`, `.adapter` or `.hook` file changed | n/a | PASS |
| C04 | typecheck | `pnpm --filter @borso-app/pragma run typecheck` | 0 | PASS |
| C05 | `*.utils.ts` siblings | `find` over apps/pragma: each has its `.utils.test.ts` | 0 | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 8. The rename field and its buttons stay whole beside a refusal | Layout at a width | routed to /visual-validation |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none on a server | Does the diff write to a database? | `git diff --name-status <base>...HEAD` lists no `.service.ts`, `.repository.ts`, `.controller.ts`, `api/` or `domain/` file, and no new module-level state | PASS |

## Blocking findings

- None.

## Non-blocking findings

- None.

## Notes

- 1151's blocking A02 is fixed, as A01 shows.
- The refusal to open a vote was not measured, because the setlist used had no locked vote. Its message carries the same classes as the two measured (SetlistHeaderActions.tsx:140).
- Question: row 24 of `inventory.md` says "The four left out are in the spec's *Out of scope*", but that list has more than four entries and does not say which four. Should the row name them?

## Verdict: PASS
