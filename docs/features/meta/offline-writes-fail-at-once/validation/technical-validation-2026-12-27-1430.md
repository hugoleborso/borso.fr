# Technical validation — An action made offline fails at once, and says so

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none
- Branch: claude/pensive-ptolemy-ardt4u
- Base: 004152480f852216dbd888a79c2ca50f4d3d1765
- Run at: 2026-12-27T07:48:03Z
- Round: 1
- Reviewed: 8d0ab2a63dea30df09245a67c3f6e989dea9e333
- Touched workspaces: `@borso-app/last-loop-lepin`, and `@borso-app/borsouvertures` by the resolution of the merge

This is a round 1 on the revision made since [`technical-validation-2026-12-27-1400.md`](technical-validation-2026-12-27-1400.md), a round 2 that passed. The base is its `Reviewed:` line. The revision is the merge of `main`, `42d6c8488`, and one commit, `8d0ab2a63`. What the merge brought from `main` is not reviewed, only the one file whose conflict it resolved. Every other row of the spec stands in the earlier reports. No commit message dismisses a finding.

0 use cases routed to /visual-validation; the revision changes no layout and no text of a screen.

In the tables, `LL` is `apps/last-loop-lepin/site/src/components/organisms` and `EDITIONS` is `apps/last-loop-lepin/site/src/lib/queries/editions.ts`. « Red » means that I put the defect back and the test named went red. Every probe was undone.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | O4 (A01 of the last report) | "Nothing else a person sees changes": finishing a race with the next edition in the cached list moves to that edition, as on `main` | EDITIONS:95-96 | `const isEditionListed = nextList?.editions.some((edition) => edition.slug === variables.slug);` then `if (isEditionListed) writeTheCurrentEditionDerivedFrom(queryClient, nextList);` | PASS |
| A02 | G24 | "The race shows as started once the server says so", when the cached list does not hold the race | EDITIONS:94-96 | The list is not used, and `writeTheStatusIntoTheCurrentEdition(queryClient, variables);` stands | PASS |
| A03 | G24 | The same, when the cached list holds the race and still says that last year's race is live | EDITIONS:95-96, called from `onSuccess` at EDITIONS:268-270 | The guard checks that the list holds the edition, not that the list is up to date. `selectCurrentEdition` returns the first `live` edition of the list. **Case, run in jsdom:** the current edition is `lepin-2027`, in setup, and the cached list is `[lepin-2026 live, lepin-2027 setup]`. Press « Démarrer », and the server answers `live`. The current edition becomes `lepin-2026`, `live`, in place of `lepin-2027`, `live`. **On the screen, by reading:** open « Archives » during the 2026 race, let another phone finish that race, then open the page of the organisers, which reads the current edition again and not the list. « Démarrer » pressed while the list is still in the cache puts last year's race on every tab, and the mutation asks for no read that would correct it. This is the wrong screen of A04 in the report of 13:00, by another path, and the commit message says that « a list read earlier cannot bring back last year ». The code reviewed at 14:00 did not have this case. Introduced: this commit brings it back. `main` has the same derivation, and G24 is a sentence of this branch. Fix size: one line, such as deriving only when `variables.status` is `'finished'`, because a race just started is the current one | FAIL (blocking) |
| A04 | D3 | A refused finish says so and gives the race back, now that the page moves to the next edition before the answer | EDITIONS:51-65 | `rollBackTheEditionCaches(queryClient, snapshot?.previousList, snapshot?.previousCurrent);`. Run in jsdom with the next edition in the list: the alert reads the sentence for a missing connection, and the current edition is the live race again | PASS |
| A05 | G4 | "or in any refusal on a short phone, as `docs/features/last-loop-lepin/screens-fit/spec/spec.md` rules" | `docs/features/last-loop-lepin/screens-fit/spec/spec.md`:93 | "On a short phone, a refusal shown to the organiser is written smaller whatever the name.", which is what LL/AdminFailure.tsx:7 does | PASS |

## B. Code cleanliness

`scripts/pre-push-passed.sh 004152480f852216dbd888a79c2ca50f4d3d1765` printed nothing, so I ran the gates below.

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist: "a mutation whose full result the client already holds reconciles from the response rather than refetching" | EDITIONS read in full, against the blueprint `query-optimistic-mutation` | The transition writes the caches in `onMutate` and `onSuccess`, and asks for no read after a success | PASS |
| B02 | Standards checklist, other bullets | EDITIONS read in full, the only source file changed | No finding. `isEditionListed` is a boolean name that is not negated | PASS |
| B03 | Only `as const` and `as unknown`, no `any` | `grep -nwE 'any\|as'` on EDITIONS | Only `as const` | PASS |
| B04 | Lint and types | `pnpm exec oxlint apps/last-loop-lepin apps/borsouvertures/site/src/routes`, and `run typecheck` in last-loop-lepin, borsouvertures and archipel | All exit 0 | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:core --changed 004152480f852216dbd888a79c2ca50f4d3d1765 --coverage --reporter=verbose`; 8 files, 228 tests, `registration-settings-form.hook.test.tsx` and `offline-writes.test.tsx` among them. The coverage table is empty, because no file of the coverage gate changed | 0 | PASS |
| C02 | @borso-app/last-loop-lepin | e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/borsouvertures | `pnpm --filter @borso-app/borsouvertures run test:core --changed 004152480f852216dbd888a79c2ca50f4d3d1765 --coverage --reporter=verbose`; 52 files, 651 tests, the resolved `OpeningTrainerPage.turn.test.tsx` among them | 0 | PASS |
| C04 | @borso-app/archipel | `pnpm --filter @borso-app/archipel exec vitest run --project core-ungated --changed 7607bedc34161ae113557a77d22cff1ac8e5d59e --reporter=verbose`; 23 files, 452 tests. `main` split this suite in two projects, so I ran the tests of this branch's files under the new one. The branch changes no file of the coverage gate there | 0 | PASS |
| C05 | @borso-app/last-loop-lepin | a sibling test for every `*.utils.ts` in `api`, `site` and `domain` | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | O4, the page moves to the next edition once a race is finished | `'moves to the next edition once the race of a list just read is finished'`, LL/registration-settings-form.hook.test.tsx:327; `expect(queryClient.getQueryData(editionKeys.current())).toEqual({ edition: next });` at line 342. Red without EDITIONS:96 | PASS |
| D02 | G24, the started race with a cached list that does not hold it | `'shows the started race, and not the last one of a list read before it was created'`, LL/registration-settings-form.hook.test.tsx:296; `expect(queryClient.getQueryData(editionKeys.current())).toEqual({ edition: live });`. Red without the guard | PASS |
| D03 | G24, the started race with a cached list that holds it beside a race still marked live | (none found). The case of A03 is the test to write | FAIL (blocking) |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None | Does the revision write to a database or keep state? | `git log --first-parent --no-merges --name-status 004152480f852216dbd888a79c2ca50f4d3d1765..HEAD` lists no service, repository or controller, and the diff of EDITIONS adds no module-level state | PASS |

## Blocking findings

- A03 — With a cached list that still says last year's race is live, « Démarrer » shows last year's race in place of the one just started.
- D03 — No test starts a race while the cached list holds it beside a race still marked live.

## Non-blocking findings

- None.

## Notes

- The merge resolution in `apps/borsouvertures/site/src/routes/OpeningTrainerPage.turn.test.tsx` keeps both sides: `selectGamesTab()` from `main` and the `expect(…).toBeDefined()` of the branch. `git merge-tree` finds no conflict left with `origin/main`.
- `docs/standards/06-data-fetching.md:153-156` says that `onMutate` keeps the current edition up to date. That is true of a finish and a deletion. A start waits for the answer, as G24 asks. Should the standard say it?
- The browser suites were not run here. They are CI's.

## Verdict: FAIL
