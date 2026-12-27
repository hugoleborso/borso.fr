# Technical validation — Two organisers change one edition, and neither is told a lost change was saved

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (the brief passes `none`)
- Branch: claude/simultaneous-writes
- Base: a60d6a942a69a4d9f1198b441e034db95f501885
- Run at: 2026-12-27T02:06:01Z
- Round: 1
- Reviewed: b883e63b9d28e75383e0d11ee507c498e0479ca1
- Touched workspaces: `@borso-app/last-loop-lepin`

This is a round 1 on the revision made since the round 2 report [`technical-validation-2026-12-27-0141.md`](./technical-validation-2026-12-27-0141.md), which passed. It reads `git diff a60d6a942a69a4d9f1198b441e034db95f501885...HEAD`. For last-loop-lepin that is `editions.ts`, `AdminPage.test.tsx`, one row of the spec and two passages of `docs/standards/06-data-fetching.md`. The other rows of the spec stand in the two earlier reports and are left out here.

The revision also changes `@borso-app/pragma`, under its own spec. This report reviews no pragma file.

0 use cases routed to /visual-validation; out of scope for this report. The behaviour was checked in jsdom, not in a browser.

Paths below are relative to `apps/last-loop-lepin/`, except those that start with `docs/` or `lint-rules/`. Every probe was reverted, and `git status --short` was empty after the last one.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Decided after the go, 1 | A start, a finish and a reopening show once the server has answered, even when the read that follows fails | site/src/lib/queries/editions.ts:131-147 | `if (cached?.edition?.slug !== slug) return cached;` then `return { edition: { ...cached.edition, status } };`, written from the response before `await queryClient.invalidateQueries(…)`. The list gets the same status at :132-141 | PASS |
| A02 | Decided after the go, 1 | A deletion shows once the server has answered, even when the read that follows fails | site/src/lib/queries/editions.ts:104-115 | `cached.editions.filter((edition) => edition.slug !== slug)`, then `return { edition: list === undefined ? null : selectCurrentEdition(list.editions) };` | PASS |
| A03 | Decided after the go, 1 | After a deletion, the screen says what is left | site/src/lib/queries/editions.ts:112 | With no cached list, the code writes `null`, which the page reads as "no edition exists". Failing case: the editions are `lepin-2027` in setup and `lepin-2026` finished, `/archives` was not visited, delete `lepin-2027`. The page shows the "Create an edition" form until the read answers, and keeps it if that read fails, while `lepin-2026` exists. Probe: the current edition goes `lepin-2027`, `null`, `lepin-2026` when the read works, and stays `null` when it fails. Non-blocking: the deletion itself is shown, as the spec asks, and the next successful read corrects the page | FAIL (non-blocking) |
| A04 | Decided after the go, 1 | The button waits | site/src/components/organisms/EditionEditForm.tsx:189, :194, StartedEditionCard.tsx:98, FinishRacePrompt.tsx:52 | `disabled={isBusy}` and `disabled={transition.isPending}`, unchanged by this revision | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware apps/last-loop-lepin/site/src/lib/queries/editions.ts apps/last-loop-lepin/site/src/routes/AdminPage.test.tsx` | exit 0, no output | PASS |
| B02 | No type assertion beyond `as const` and `as unknown`, no `any` | `grep -nw any` and `grep -nE "\bas [A-Za-z{]"` on the same files | Only `as const` | PASS |
| B03 | Standards checklist, 06: "a mutation whose full result the client already holds reconciles from the response rather than refetching" | `editions.ts` read in full | Both hooks now write the response, which settles B03 of the previous report. They still invalidate afterwards, as the table at docs/standards/06-data-fetching.md:117 prescribes. See Notes | PASS |
| B04 | Standards checklist, 03: "a derived type is derived" | read in full | `type CachedCurrentEdition = InferResponseType<typeof api.api.editions.current.$get>;` at site/src/lib/queries/editions.ts:14, and the same for the list at :16 | PASS |
| B05 | Standards checklist, other bullets | `editions.ts` read in full | No other finding | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:core --changed a60d6a942a69a4d9f1198b441e034db95f501885 --coverage --reporter=verbose` | 0 (5 files, 133 tests; ran the 16 tests of `AdminPage.test.tsx`). The coverage table is empty, because the revision changes no file the coverage measures | PASS |
| C02 | @borso-app/last-loop-lepin | e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run typecheck` | 0 | PASS |
| C04 | @borso-app/last-loop-lepin | every `*.utils.ts` has a sibling `*.utils.test.ts` | none missing | PASS |

## D. Test coverage of spec

With the cache writes removed from `editions.ts`, the tests of D01 to D05 fail, 5 of 5. With `disabled` set to `false` in the three components, the four tests of D06 fail.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | An accepted start shows even when the next read fails | `shows a start once accepted, even when the next read fails`, site/src/routes/AdminPage.test.tsx:190. It waits for the read to fail at :206, then `expect(await screen.findByText(SHOWN_BY_STATUS[after])).toBeDefined()` at :209 | PASS |
| D02 | An accepted finish shows even when the next read fails | `shows the end of the race once accepted, even when the next read fails`, same test and assertion line | PASS |
| D03 | An accepted reopening shows even when the next read fails | `shows a reopening once accepted, even when the next read fails`, same test and assertion line | PASS |
| D04 | An accepted deletion shows even when the next read fails, with the list cached | `shows the edition left by an accepted deletion even when the next read fails`, AdminPage.test.tsx:223. `await screen.findByText(…LAST_YEAR.displayName…)` at :232 and the list at :234 | PASS |
| D05 | The same, with no list cached | `leaves the form of a deleted edition when no list was read and the next read fails`, AdminPage.test.tsx:216. `expect(await screen.findByText(setup['create-title'])).toBeDefined()` at :220. It sets up no other edition, so it does not meet the case of A03 | PASS |
| D06 | The button waits, for a start, a deletion, a finish and a reopening | `keeps the button of %s waiting while the request runs`, AdminPage.test.tsx:237. `toHaveProperty('disabled', true)` at :248. This settles D07 of the previous report | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None in this revision | Database write or per-process state | `git diff --stat a60d6a942a69a4d9f1198b441e034db95f501885..HEAD -- apps/last-loop-lepin/api apps/last-loop-lepin/domain` prints nothing, and `grep -nE '^(let\|const) [a-zA-Z]+ = new (Map\|Set)\|^let '` on `editions.ts` prints nothing. The write paths of the branch stand in the two earlier reports | PASS |

## Blocking findings

None.

## Non-blocking findings

- A03 — After a deletion with no cached list, the page says no edition exists while another one does, until a read succeeds.

## Notes

- Three passages disagree on a pessimistic mutation. The table at docs/standards/06-data-fetching.md:117 says to write the response and then invalidate. The `reviewer` bullet at :377 says to reconcile "rather than" refetch, and the blueprint `query-pessimistic-mutation` says "without a second read". Which one holds? The risk the bullet names, a read that returns the state before the commit, is contested by `docs/knowledge/dsql-strong-consistency-is-per-connection.md`, which measured 0 stale reads in 180. So no failing case is claimed here.
- The same table row asks that "the header says why the optimistic path is refused". Neither hook carries a reason, and `lint-rules/no-comments.js` refuses a comment line that is not a tag. Where should the reason live? The standard itself now gives it for editions.
- docs/standards/06-data-fetching.md:156-162 says the `onSuccess` of a deletion names the edition that is left "even when the read that follows fails". That is true only when the list is cached, see A03.
- `editionKeys.detail(slug)` is invalidated but not written. `ArchivedRacePage.tsx:193` and `RunnerProfilePage.tsx:48` read it. Should it also follow the answer? An organiser would have to open one of those pages before the change, then again while the reads fail.

## Verdict: PASS
