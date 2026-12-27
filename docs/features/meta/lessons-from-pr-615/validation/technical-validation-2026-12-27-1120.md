# Technical validation — The server names the current edition, and an unread number is never drawn

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none, as the brief says
- Branch: claude/lessons-from-pr-615
- Base: 7661a7efcf31cfc034c28f0fc8e5c4f57a2bd428
- Run at: 2026-12-27T10:17:47Z
- Round: 2, after [`technical-validation-2026-12-27-1105.md`](technical-validation-2026-12-27-1105.md)
- Reviewed: 80fabddd2fb5f2d8b5c2c190682fe00bc6828f23
- Touched workspaces: @borso-app/last-loop-lepin (site only)

This round reads `ae8d46574bbbdc35d9b6285ad83f41414169aae9..80fabddd2fb5f2d8b5c2c190682fe00bc6828f23`, two commits. `8b0472458` changes the setup panel, the creation form and one test. `80fabddd2` adds two lines to the friction log. Neither commit dismisses a finding. The other rows stand in the earlier reports of this folder. Banana Rush, Mois des darons and Archipel have no file in this diff.

0 use cases of this diff routed to /visual-validation. K11 was routed by the 1105 report, and `screens.ts` did not change since.

The probes ran in this worktree and were removed. `git status` was clean before this report was written.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | K1 | After a first creation, "the page shows that answer", whichever edition it names | apps/last-loop-lepin/site/src/components/organisms/SetupPanel.tsx:30 to 31 and 65 to 67 | `const isFirstCreated = currentEdition !== null && view === 'first-created';` then `if (isFirstCreated) setView('current');`. The state cannot linger, because the answer to a creation always names an edition: `selectCurrentEdition(written === null ? others : [written, ...others])` in `getCurrentEditionOnceWritten` (edition.service.ts) | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A02, a first creation answered with another organiser's edition left an emptied creation form | `8b0472458` SetupPanel.tsx:30 to 31. The page opens the edition named. The same test fails with the panel and form of `ae8d46574`. A probe where a read brings the other edition before the answer arrives also passes here and fails there | PASS |
| R02 | A03, the slug kept closed a creation being typed | `8b0472458` SetupPanel.tsx:27, where the slug is gone and the view is `'current' \| 'new' \| 'first-created'`. Probe: create `lepin-2026`, the server names `lepin-2028`, tap « Nouvelle édition », type "Second", then a read names `lepin-2026`. The form stays open and holds "Second". It fails with the code of `ae8d46574`, which never leaves the creation form | PASS |
| R03 | D02, no test answered a first creation with another edition | `8b0472458` registration-settings-form.hook.test.tsx:378, `['one another organiser made', 'lepin-2027']`, and line 394, `await untilField(setup.name, 'Named');`. The form sends `lepin-2026`, as a probe printed, so the edition answered is another one | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist: the `reviewer` bullets | `SetupPanel.tsx` and `CreateEditionForm.tsx` read in full, against the blueprint `organism-presentational` for the first | No finding. The fix replaces two states with one variant string, adds no effect and no text, and each update during render makes its own condition false | PASS |
| B02 | No type assertion but `as const` and `as unknown`, no `any` | `grep -nw any` and a search for `as` over the three changed code files | No `any`. The one assertion is `as const` at registration-settings-form.hook.test.tsx:329 | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | `scripts/pre-push-passed.sh ae8d46574bbbdc35d9b6285ad83f41414169aae9` printed no gate, so the runs below were made here | 1 | PASS |
| C02 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:core --changed ae8d46574bbbdc35d9b6285ad83f41414169aae9 --coverage --reporter=verbose`: `Test Files  5 passed (5)`, `Tests  209 passed (209)`, `registration-settings-form.hook.test.tsx` among them with 22 tests | 0 | PASS |
| C03 | @borso-app/last-loop-lepin, e2e | not run: no api/ or domain/ file changed | - | PASS |
| C04 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run typecheck` | 0 | PASS |
| C05 | @borso-app/last-loop-lepin | `pnpm exec oxlint` on the three changed code files | 0 | PASS |
| C06 | @borso-app/banana-rush, @borso-app/mois-des-darons, @borso-app/archipel | not run: no file of theirs in this diff. The 0930 report holds their rows | - | PASS |
| C07 | @borso-app/last-loop-lepin | the diff adds or changes no `*.utils.ts` | - | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | K1: the page shows the edition named in the answer to a first creation, the one created or another | `opens the edition the server names after a first creation, %s, then follows it` at registration-settings-form.hook.test.tsx:380, `await untilField(setup.name, 'Named');` at line 394. The case of another edition fails with the code of `ae8d46574` | PASS |
| D02 | K1: the page then follows the edition a later answer names | the same test, `await untilField(setup.name, 'Lépin 2028');` at line 400 | PASS |
| D03 | K3: a creation being typed keeps its form when a read brings another edition | `keeps the start entered in a creation when a read brings the edition of another organiser` at line 356, `toBe(typedDay)` at line 371 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the fix write to a database or keep server state? | `git diff --name-status` over the range lists no `*.service.ts`, `*.repository.ts` or `*.controller.ts`, and no file under `api/` | PASS |

## Blocking findings

- none

## Non-blocking findings

- none

## Notes

- The probes ran in jsdom on the real `SetupPanel`, not in a browser.
- The question of the 1105 report is still open. A creation sent from « Nouvelle édition » while an edition exists stays on the emptied form (SetupPanel.tsx:66), and that report says `main` does the same. Does "the page shows that answer" in K1 mean that case too?
- `80fabddd2` logs two observations of the visual run that touch K11. A red bar over a third of « Create » on Archipel's home was not named, and an input nobody sees was named on Last Loop's /admin. K11 belongs to /visual-validation and `screens.ts` is outside this round's diff, so neither was checked here. Does the visual report settle both?

## Verdict: PASS
