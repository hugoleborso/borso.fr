# Technical validation — The server names the current edition, and an unread number is never drawn

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none, as the brief says
- Branch: claude/lessons-from-pr-615
- Base: 7661a7efcf31cfc034c28f0fc8e5c4f57a2bd428
- Run at: 2026-12-27T10:14:01Z
- Round: 1, on the revision made since round 2 of [`technical-validation-2026-12-27-1050.md`](technical-validation-2026-12-27-1050.md)
- Reviewed: ae8d46574bbbdc35d9b6285ad83f41414169aae9
- Touched workspaces: @borso-app/last-loop-lepin (site only), and repository tooling in `scripts/browser/`

The revision is one commit, `ae8d46574`. It changes the setup panel, one test, the second sentence of K3 and the corners of K11, so only these have rows. The other rows stand in the reports 0930, 0944, 1005, 1020, 1035 and 1050. The commit dismisses no finding. Banana Rush, Mois des darons and Archipel have no file in this diff.

1 use case routed to /visual-validation (K11); out of scope for category D. Its category A row stays here.

The probes and the planted defect named below ran in this worktree and were removed. `git status` was clean before this report was written.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | K1, and A02 of 1050 | Once the first edition created is shown, a deletion or a read opens the edition the server names next | apps/last-loop-lepin/site/src/components/organisms/SetupPanel.tsx:32 to 35 | `if (isFirstCreated) { setView('current'); setFirstCreatedSlug(null); }`. Both cases ran on `CreationPage` of the feature's own test file. They pass here and fail with the panel of `7661a7efc` | PASS |
| A02 | K1 | "Creating … an edition … answer with `currentEdition`, and the page shows that answer" | SetupPanel.tsx:31 and 72 to 74 | `currentEdition?.slug === firstCreatedSlug` leaves the creation form only when the server names the edition just created. Failing case: the page shows no edition. Another organiser has made `lepin-2028`, which starts sooner. This organiser creates `lepin-2026`, and the server answers 201 with `currentEdition: lepin-2028`. The page shows the creation form again under « Nouvelle édition », reset to « Last Loop Lépin », with no alert, and not `lepin-2028`. The server can answer this: `selectCurrentEdition` (edition.core.ts:26) names the live edition, then the setup edition that starts soonest, whoever made it. Introduced: this branch, by `7661a7efc`. The same probe passes with the `SetupPanel.tsx` and `CreateEditionForm.tsx` of `d21664348`. The 1050 report did not raise it. Fix size: one file | FAIL (blocking) |
| A03 | K3 | "the creation form that was open stays open" and what was typed stays on the screen | SetupPanel.tsx:28 and 31 to 35 | After A02 the slug `lepin-2026` stays in `firstCreatedSlug`, because nothing clears it but a tap on a tab or that edition being shown. Failing case: the organiser of A02 types the name "Second" in the creation form still on the screen. A read then names `lepin-2026` as the current edition, because the other one was deleted or finished. The creation form closes, the edit form of `lepin-2026` takes its place, and "Second" is lost. Introduced: this branch, by `7661a7efc`; Fix size: one file, the same cause as A02 | FAIL (blocking) |
| A04 | K3, amended | The creation form that was open stays open when another organiser makes the first edition, typed in or not | SetupPanel.tsx:29 to 30 | `const isLeftEmpty = currentEdition === null && view === 'current';` then `if (isLeftEmpty) setView('new');`. The view follows no event of a field. The amended sentence answers the last note of 1050 | PASS |
| A05 | K11, and A03 of 1050 | A free control with an elliptical corner is not named, and a covered one is | scripts/browser/screens.ts:22 to 25 | `return [[width, radii[0]], [height, radii.at(-1)]].map(…)`. Run through `screens.ts` on a page of nine buttons, on the four sizes that must fit. The six free ones print nothing: `50% 50% 0 0 / 100% 100% 0 0`, `40px / 10px`, a pill, a square, an oval, and four different elliptical corners. The three covered ones are named on each size | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist: the `reviewer` bullets | `SetupPanel.tsx`, the only changed source file under `apps/`, read in full against the blueprint `organism-presentational` | No finding. It holds only local view state, sets it during render behind a condition that the update makes false, adds no effect and no text, and no boolean name is negated | PASS |
| B02 | No type assertion but `as const` and `as unknown`, no `any` | `grep -nw any` over the three changed code files, and the diff read | `grep` prints nothing, and the diff adds no assertion | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | `scripts/pre-push-passed.sh 7661a7efcf31cfc034c28f0fc8e5c4f57a2bd428` printed `typecheck-last-loop-lepin knip architecture-externals oxlint tests-last-loop-lepin commitlint tooling` | 0 | PASS |
| C02 | @borso-app/last-loop-lepin | the feature's own file, run here: `pnpm --filter @borso-app/last-loop-lepin exec vitest run site/src/components/organisms/registration-settings-form.hook.test.tsx --reporter=verbose`, `Tests  21 passed (21)` | 0 | PASS |
| C03 | @borso-app/last-loop-lepin, e2e | not run: no api/ or domain/ file changed | - | PASS |
| C04 | repository tooling | `tooling` in the line of C01. K11 is routed | 0 | PASS |
| C05 | @borso-app/banana-rush, @borso-app/mois-des-darons, @borso-app/archipel | not run: no file of theirs in this diff. The 0930 report holds their rows | - | PASS |
| C06 | @borso-app/last-loop-lepin | the diff adds or changes no `*.utils.ts` | - | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | K1: after the first creation, the page follows the edition a later answer names (D04 of 1050) | `opens the first edition once it is created, then the one the server names` at registration-settings-form.hook.test.tsx:376, `await untilField(setup.name, 'Lépin 2028');` at line 394. It fails with the panel of `7661a7efc`, and with lines 32 to 35 of `SetupPanel.tsx` removed | PASS |
| D02 | K1: the page shows the edition named in the answer to a first creation, when it is not the one created | (none found). The test above answers the creation with the edition created, `answerSaved(created)` at line 386, and the case fails, as A02 shows | FAIL (blocking) |
| D03 | K3: a creation being typed keeps its form and its values, under « Nouvelle édition » | `keeps the start entered in a creation when a read brings the edition of another organiser` at line 356, `toBe(typedDay)` at line 371 | PASS |
| D04 | K3: the same for a form nobody typed in | **structural:** SetupPanel.tsx:30, `if (isLeftEmpty) setView('new');` runs at the first render with no edition, before any field can be touched | PASS |
| D05 | K11 | routed to /visual-validation | routed to /visual-validation |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the revision write to a database or keep server state? | The diff over the range lists no `*.service.ts`, `*.repository.ts` or `*.controller.ts`, and no file under `api/` | PASS |

## Blocking findings

- A02 — a first creation answered with another organiser's edition leaves an emptied creation form on the screen, not the edition the server named
- A03 — the slug kept after A02 later closes a creation being typed, and what was typed is lost
- D02 — no test answers a first creation with an edition other than the one created

## Non-blocking findings

- none

## Notes

- A02 and A03 have one cause: the panel waits for the slug it created, where the server may name another. The probes ran in jsdom on the real `SetupPanel`, not in a browser. A02 needs another organiser to have made an edition while this page still showed none.
- A02 covers only a creation sent from a page that showed no edition. A creation sent from « Nouvelle édition » while an edition exists also stays on the emptied form, as it does on `main`. Does "the page shows that answer" in K1 mean that case too?

## Verdict: FAIL
