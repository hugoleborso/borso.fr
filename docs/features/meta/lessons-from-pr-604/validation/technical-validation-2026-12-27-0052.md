# Technical validation — Friction inventory of PR #604

- Spec: [`../inventory.md`](../inventory.md)
- Plan: none, by design for a kaizen sweep
- Branch: claude/lessons-from-pr-604
- Base: 11bd0aeaecfb64d0a2cb94322a4ccd390469d3f4
- Run at: 2026-12-27T00:54:36Z
- Round: 2
- Reviewed: 8b2284a97e42c75f9effc1898f340e212c7ea855
- Touched workspaces: `@borso-app/mois-des-darons`, root `scripts/`, `docs/`

This round reads only `git diff a9375d1a29ae4f725edef9354fec17c3c8b3d60b..HEAD`, one commit. Every other row stands in [the round-1 report](./technical-validation-2026-12-27-0045.md). No round-1 finding was dismissed: the commit says all four are fixed. 0 new use cases routed to /visual-validation; out of scope for this report. « What a member can check » is cited as M1 to M8, numbered as in the current inventory.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Row 20, M5 | An admin who decides too late reads why over the list, from the ranking too | apps/mois-des-darons/site/src/lib/navigation.store.ts:64 | `const isAboveItsList = findScreenBelow(window.history.state) === list;` then `replaceWith({ ...openScreen(list), view: currentPlace.view });`. The screen stays `boards`, so `BoardsPage` keeps `decisionFailure` | PASS |
| A02 | Row 20 | Each opened entry holds the screen it is above | apps/mois-des-darons/site/src/lib/navigation.store.ts:52 | `window.history.pushState({ above: currentPlace.screen }, '', composePlaceAddress(place));` | PASS |
| A03 | M2 | A board opened from the ranking leaves the list in its place, and Back returns to the ranking | apps/mois-des-darons/site/src/lib/navigation.store.ts:47 | `window.history.replaceState(window.history.state, …)` keeps `above: 'standings'`, so the header's `closeInPlace(openScreen('standings'))` goes back one entry too | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A06, the late decision sent the admin to the ranking with no word | `8b2284a97` apps/mois-des-darons/site/src/lib/navigation.store.ts:64 to :68. Same page test on both sides: on the code of `a9375d1a2` it ends on `?ecran=classement`, on HEAD on `?ecran=tableaux` with the alert | PASS |
| R02 | D08, no test opened that board above the ranking | `8b2284a97` apps/mois-des-darons/site/src/routes/BoardsPage.test.tsx:675, the case `the ranking`, which calls `openInPlace(place)` over `openScreen('standings')`. Red on the code of `a9375d1a2` (run) | PASS |
| R03 | B03, `DeletionButton` named a stateless blueprint | `8b2284a97` apps/mois-des-darons/site/src/components/molecules/DeletionButton.tsx:24, `// @FollowsBlueprint molecule-local-state` | PASS |
| R04 | B04, two texts described path triggers as Write and Edit only | `8b2284a97` docs/knowledge/README.md:47, « and after each Bash call against every file git holds as not committed », and scripts/knowledge-triggers.py:22, the same claim. Both match `listUncommittedFiles` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <.ts and .tsx files changed since a9375d1a2>` | exit 0, nothing printed; the app's `typecheck` also exits 0 | PASS |
| B02 | No type assertion beyond `as const` and `as unknown`, no `any` | `grep -nw any`, `grep -nE '\bas [A-Za-z]'` on the same files | only `as const`; the other matches are import aliases and words in text | PASS |
| B03 | Standards checklist, on what the fix changed | `navigation.core.ts`, `navigation.store.ts`, `DeletionButton.tsx`, `dev-database.setup.ts`, `knowledge-triggers.core.ts` | No finding. `findScreenBelow` returns `null` for an absence, the history state is parsed with Zod, and the invariant « An address never keeps naming a task or a board its list no longer holds » is still true and still asserted by its `Held by` test | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/mois-des-darons | `pnpm --filter @borso-app/mois-des-darons run test:core --changed a9375d1a29ae4f725edef9354fec17c3c8b3d60b --coverage --reporter=verbose`: 18 files, 202 tests, coverage 100%, `navigation.core.test.ts`, `navigation.store.test.tsx` and `BoardsPage.test.tsx` included | 0 | PASS |
| C02 | @borso-app/mois-des-darons | e2e not run: no api/ or domain/ file changed | - | PASS |
| C03 | root scripts | `pnpm exec vitest run scripts/hooks scripts/browser --reporter=verbose`: 50 files, 909 tests, `knowledge-triggers.core.test.ts` included | 0 | PASS |
| C04 | root scripts | `python3 scripts/knowledge-triggers.py check`: 198 entries, each with a trigger | 0 | PASS |
| C05 | touched workspaces | Every `*.utils.ts` in `apps/mois-des-darons` and `scripts/` has a sibling `*.utils.test.ts` | 0 missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | M5, the late decision, from a link and from the ranking | `says why the board an admin was deciding on is gone, opened from %s, until another one opens`, BoardsPage.test.tsx:675: `expect(screen.getByRole('alert').textContent).toBe('Cette proposition a changé entre-temps.')` and `expect(window.location.search).toBe('?ecran=tableaux')` | PASS |
| D02 | M2, opened from the ranking, the list takes its place and Back returns to the ranking | `puts the list in the place of a board opened over the ranking, which stays below`, navigation.store.test.tsx:150: `toBe('?ecran=tableaux')`, then `toBe('?ecran=classement')`. Red on the code of `a9375d1a2` (run) | PASS |
| D03 | Row 20, an entry names the screen it is above | `names the screen a tap opened something over, and none for any other entry`, navigation.core.test.ts:144: `expect(findScreenBelow({ above: 'boards' })).toBe('boards')` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Database writes | Any write path in the fix? | `git diff --stat a9375d1a2..HEAD` lists no file under `api/` or `domain/`. The only state touched is the history entry of one browser tab | PASS |

## Blocking findings

None.

## Non-blocking findings

None.

## Notes

- The history entry changed shape, from `{ isOpenedInPlace: true }` to `{ above: <screen> }`. An entry made by the version before the deploy, in a tab reloaded after it, reads as opened by a link. Closing it then replaces the address instead of going back, so one Back shows the same list again. Read from the code, not run, and it ends with that entry. Is that acceptable for one deploy?
- The fix also reworded the heading the knowledge hook prints, and took the length of the sign-in window from `SIGN_IN_BUDGET.windowMs`, which answers a round-1 note. Both were read, and the tests of the first pass.

## Verdict: PASS
