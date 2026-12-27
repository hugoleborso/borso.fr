# Technical validation — An action made offline fails at once, and says so

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none
- Branch: claude/pensive-ptolemy-ardt4u
- Base: 004152480f852216dbd888a79c2ca50f4d3d1765
- Run at: 2026-12-27T07:53:23Z
- Round: 2
- Reviewed: 8304e46c5910f908f3aa2baf899cec9dad5ad456
- Touched workspaces: `@borso-app/last-loop-lepin`

This is the round 2 of [`technical-validation-2026-12-27-1430.md`](technical-validation-2026-12-27-1430.md). It reads only `8d0ab2a63dea30df09245a67c3f6e989dea9e333..HEAD`, which is two commits. `8304e46c5` fixes the two blocking findings. `630d4fb09` rewrites a sentence of G19 in the spec, so that sentence has its rows. Every other row of the spec stands in the earlier reports. No commit message dismisses a finding.

1 use case routed to /visual-validation; out of scope for this report.

In the tables, `LL` is `apps/last-loop-lepin/site/src/components/organisms` and `EDITIONS` is `apps/last-loop-lepin/site/src/lib/queries/editions.ts`. « Red » means that I put the defect back and the test named went red. Every probe was undone.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | G19, as rewritten | "One short sentence names the parts both changed, up to 40 characters of names, then counts the others, as « +3 »" | LL/admin-errors.core.ts, `selectShownNames` | `const LONGEST_LIST_OF_CHANGED_NAMES = 40;`, `if (longer.length > LONGEST_LIST_OF_CHANGED_NAMES) break;` and `` return hiddenCount === 0 ? shown : `${shown} +${hiddenCount}`; `` | PASS |
| A02 | G19, as rewritten | "The first name is never cut" | LL/admin-errors.core.ts, `selectShownNames` | `let shown = first;`, and the limit is read only for the names after it | PASS |
| A03 | O4 | The fix keeps the move to the next edition once a race is finished | EDITIONS:95-97 | `if (variables.status !== 'finished') return;` stands before the derivation, which a finish still reaches | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A03, « Démarrer » showed last year's race when the cached list still said it was live | `8304e46c5` EDITIONS:95, `if (variables.status !== 'finished') return;`. A start now writes the status into the current edition (line 94) and never chooses it again from the list | PASS |
| R02 | D03, no test of that case | `8304e46c5` LL/registration-settings-form.hook.test.tsx:296-313, the case `'still live, in a list read before it was finished'`, with `expect(queryClient.getQueryData(editionKeys.current())).toEqual({ edition: live });`. Red without EDITIONS:95, and alone red of the 20 tests of the file | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist, every `reviewer` bullet that applies to a query module | EDITIONS, the only source file changed. The fix is one line | An early return, no new name and no refetch. No finding | PASS |
| B02 | Only `as const` and `as unknown`, no `any` | `grep -nwE 'any\|as'` on EDITIONS | Only `as const`, lines 14 to 21 | PASS |
| B03 | Lint and types | `pnpm exec oxlint` on the two folders touched, and `run typecheck` | Both exit 0 | PASS |
| B04 | The standard says what the code does | `docs/standards/06-data-fetching.md`, read around the changed lines | "a race just started is the current one, whatever a list read earlier says" matches EDITIONS:95 | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:core --changed 8d0ab2a63dea30df09245a67c3f6e989dea9e333 --coverage --reporter=verbose`; 8 files, 229 tests, `registration-settings-form.hook.test.tsx` and `offline-writes.test.tsx` among them. `scripts/pre-push-passed.sh` also printed `tests-last-loop-lepin` for this commit and range. The coverage table is empty, because no file of the coverage gate changed | 0 | PASS |
| C02 | @borso-app/last-loop-lepin | e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/last-loop-lepin | a sibling test for every `*.utils.ts` in `api`, `site` and `domain` | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | G19, up to 40 characters of names, then a count | `'names every part that fits on one line, and counts the others'` in `describe('selectShownNames')`, LL/admin-errors.core.test.ts; ``expect(selectShownNames([half, tail])).toBe(`${half}, ${tail}`);`` at 40 characters, and ``expect(selectShownNames([half, `${tail}b`, 'Fin'])).toBe(`${half} +2`);`` at 41 (line 245). Red with a limit of 39, and red with 41 | PASS |
| D02 | G19, the first name is never cut | `'never cuts the first name, however long'`, LL/admin-errors.core.test.ts:248; ``expect(selectShownNames([name, 'Fin'])).toBe(`${name} +1`);`` with 80 letters | PASS |
| D03 | G19, "In ordinary words it holds on one line at 375 px and at 320 px" | routed to /visual-validation | routed to /visual-validation |
| D04 | O4, the page moves to the next edition once a race is finished | `'moves to the next edition once the race of a list just read is finished'`, LL/registration-settings-form.hook.test.tsx; `expect(queryClient.getQueryData(editionKeys.current())).toEqual({ edition: next });`. Red without the derivation of EDITIONS:97 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None | Does the revision write to a database or keep state? | `git diff --stat 8d0ab2a63dea30df09245a67c3f6e989dea9e333..HEAD` lists no service, repository or controller, and the diff of EDITIONS adds no module-level state | PASS |

## Blocking findings

- None.

## Non-blocking findings

- None.

## Notes

- A finish still chooses the next edition from the cached list, so an out-of-date list can still mislead it. By reading, not run: the list says that 2026 is live, another phone has finished it, and 2027 is started then finished while that list is still in the cache. The page then shows 2026 as live. `main` derives the same way, so the branch does not introduce it. It needs a start and a finish while a list read before both is still cached, and only the archives page reads that list. Should a finish ask the server for the current edition once it is answered?
- The last visual report, `visual-validation-2026-12-27-1400.md`, failed G19 against the sentence the spec had before. Its note says that, in ordinary words, no sentence with two names or more took a second line at 375 px or at 320 px, which is what the new sentence claims.
- The browser suites were not run here. They are CI's.

## Verdict: PASS
