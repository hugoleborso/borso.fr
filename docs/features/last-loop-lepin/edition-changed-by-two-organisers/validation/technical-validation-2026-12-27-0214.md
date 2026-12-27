# Technical validation — Two organisers change one edition, and neither is told a lost change was saved

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (the brief passes `none`)
- Branch: claude/simultaneous-writes
- Base: b883e63b9d28e75383e0d11ee507c498e0479ca1
- Run at: 2026-12-27T02:17:49Z
- Round: 1
- Reviewed: 78c46408ce18a48f908c3ff05b76be2d632ba076
- Touched workspaces: `@borso-app/last-loop-lepin`

This is a round 1 on the revision made since [`technical-validation-2026-12-27-0202.md`](./technical-validation-2026-12-27-0202.md), which passed. It reads `git diff b883e63b9d28e75383e0d11ee507c498e0479ca1...HEAD`, which is one commit. The other rows of the spec stand in the three earlier reports and are left out here.

The commit also edits one blueprint comment in `apps/pragma/site/src/lib/queries/notifications.queries.ts`. No pragma code changes, and no pragma test was run.

0 use cases routed to /visual-validation; out of scope for this report. The page was checked in jsdom, not in a browser.

Paths below are relative to `apps/last-loop-lepin/`, except those that start with `docs/`. Every probe was reverted, and `git status --short` was empty after the last one.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Data shapes | `DELETE /api/admin/editions/:slug` gains `edition`, the current edition among those left | api/src/edition/edition.service.ts:271-279, edition.controller.ts:108-109 | `await deleteEdition(executor, slug);` then `return selectCurrentEdition(await listEditionsWithin(executor));`, and `return context.json({ slug, deleted: true, edition });` | PASS |
| A02 | Data shapes | `edition` is `null` when none is left | api/src/edition/edition-selection.core.ts | `return lastToEnd ?? null;` | PASS |
| A03 | Data shapes | In the shape of `GET /api/editions/current` | api/src/edition/edition.service.ts:175-184 and :277 | Both answers serialise the `RaceEdition` that `selectCurrentEdition` returns, and the site type checks one written into the cache of the other | PASS |
| A04 | Decided after the go, 2 | The page shows the edition the answer names | site/src/lib/queries/editions.ts:103-112 | `onSuccess: async ({ slug, edition: editionLeft }) => {` then `return { edition: editionLeft };`. This settles A03 of the previous report | PASS |
| A05 | Decided after the go, 1 | A deletion still shows when the read that follows fails | site/src/lib/queries/editions.ts:104-113 | Both cache writes come before `await queryClient.invalidateQueries({ queryKey: editionKeys.all });` | PASS |
| A06 | Data shapes | No table or column changes | the diff | No schema or migration file is in `git diff --name-status` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on `api/src/edition`, `domain`, `editions.ts` and `AdminPage.test.tsx` | exit 0, no output | PASS |
| B02 | No type assertion beyond `as const` and `as unknown`, no `any` | `grep -nw any` and `grep -nE "\bas [A-Za-z{]"` on the changed files | Only `as const` in code. The other matches are prose and `expect.any(…)` | PASS |
| B03 | Standards checklist, 06: "a pessimistic mutation writes what the response holds, then invalidates the affected key" | `editions.ts` read in full | `useDeleteEdition` and `useTransitionEditionStatus` do both. The bullet, the table of the standard and the blueprint now say the same thing, which answers the first note of the previous report | PASS |
| B04 | Standards checklist, 11 and 04: a multi-table write in one transaction owned by the service | `edition.service.ts` read in full | The new read uses the `executor` of the transaction at :277, and never `getDatabase()` | PASS |
| B05 | Standards checklist, 04: "a repository returns rows, arrays and counts" | `edition.repository.ts` read in full | `listEditionsWithin` returns mapped rows. The selection stays in the service | PASS |
| B06 | Standards checklist, 02: shared rules in `domain/`, one-sided rules in their side | grep of the importers | `selectCurrentEdition` is imported by `edition.service.ts` only, so its move to the API is right. `selectPunchLoopIndex`, the new home of the blueprint `domain-shared-selection`, is imported by `punch.core.ts` and `SpectatorPage.tsx`, as its description says | PASS |
| B07 | Standards checklist, 01: names, and invariants still true | `edition/INVARIANTS.md` read in full | No rule of the file concerns the new answer, and none became false | PASS |
| B08 | Standards checklist, other bullets | the changed source files read in full | No other finding | PASS |

## C. Tests pass

`scripts/pre-push-passed.sh` does not exist on this branch, so every run below was made here.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:core --changed b883e63b9d28e75383e0d11ee507c498e0479ca1 --coverage --reporter=verbose` | 0 (9 files, 187 tests, among them `edition-selection.core.test.ts` and `AdminPage.test.tsx`; coverage 100 %) | PASS |
| C02 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:e2e --changed b883e63b9d28e75383e0d11ee507c498e0479ca1 --reporter=verbose` | 0 (35 files, 414 tests, among them `edition.controller.test.ts`) | PASS |
| C03 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run typecheck` | 0 | PASS |
| C04 | @borso-app/last-loop-lepin | every `*.utils.ts` has a sibling `*.utils.test.ts` | none missing | PASS |

## D. Test coverage of spec

Three probes turned the covering tests red. The service reading the list outside the transaction fails the test of D01. The service always answering `null` fails it too. The site ignoring the edition of the answer fails both tests of D04 and D05.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | A deletion answers the current edition among those left | `answers a deletion with the current edition among those left, and null when none is left`, api/src/edition/edition.controller.test.ts. `expect((await deleteEdition('lepin-2027'))?.slug).toBe('lepin-2028');` at :251, and `'lepin-2026'`, a finished edition, at :252 | PASS |
| D02 | It answers `null` when none is left | same test, `expect(await deleteEdition('lepin-2026')).toBeNull();` at :254 | PASS |
| D03 | The shape is the one of `GET /api/editions/current` | same test, `expect(body).toEqual({ slug, deleted: true, ...` with the body of `/api/editions/current`, at :243-247 | PASS |
| D04 | The page shows the edition left when no list was read, even when the next read fails | `shows the edition left by a deletion when no list was read, even when the next read fails`, site/src/routes/AdminPage.test.tsx:220. The `findByText` on `LAST_YEAR.displayName` at :230 | PASS |
| D05 | The same when the list was read | `shows the edition left by a deletion when the list was read, even when the next read fails`, same assertion, and `expect(queryClient.getQueryData(editionKeys.list())).toEqual(listAfter);` at :232 | PASS |
| D06 | The page shows the create form when the only edition is deleted | `shows the create form once the only edition is deleted, even when the next read fails`, AdminPage.test.tsx:182. `expect(await screen.findByText(french.admin.setup['create-title'])).toBeDefined();` at :186 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `removeSetupEdition` (api/src/edition/edition.service.ts:271) | Check-then-write | Unchanged by this revision. The conditional `UPDATE … WHERE slug AND status = 'setup' … RETURNING` of `claimEditionInSetup` decides. Concurrent tests: edition.service.test.ts:221, :235 and :258, which passed in C02 | PASS |
| E02 | The list read at edition.service.ts:277 | Does a write depend on it? | No. It runs after the last write and only fills the answer. Another organiser's change that commits just after can make the answer old, as for any read, and the page reads again right after | PASS |
| E03 | Module-level state | Per-process state | `grep -nE '^(let\|const) [a-zA-Z]+ = new (Map\|Set)\|^let '` on `api/src/edition/*.ts` prints nothing | PASS |

## Blocking findings

None.

## Non-blocking findings

None.

## Notes

- The wide event of a deletion names the edition deleted, not the one the answer names. `getCurrentEdition` records the edition it selects. Should the deletion record it too, under a field of its own?
- The previous report asked whether `editionKeys.detail(slug)` should follow the answer. This revision leaves it as it was, invalidated and not written. The question stands.

## Verdict: PASS
