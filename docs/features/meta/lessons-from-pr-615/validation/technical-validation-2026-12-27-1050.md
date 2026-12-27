# Technical validation — The server names the current edition, and an unread number is never drawn

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none, as the brief says
- Branch: claude/lessons-from-pr-615
- Base: 8b81aa5b574734fb0ef8f0d261c99b1c07c3d204
- Run at: 2026-12-27T10:08:22Z
- Round: 2, after [`technical-validation-2026-12-27-1035.md`](technical-validation-2026-12-27-1035.md)
- Reviewed: 7661a7efcf31cfc034c28f0fc8e5c4f57a2bd428
- Touched workspaces: @borso-app/last-loop-lepin (site only), and repository tooling in `scripts/browser/`

This round reads only `git diff d21664348a79e47a5f9ae0a1f625dc70c877fac8..HEAD`, one commit, `7661a7efc`. It dismisses no finding. The other rows stand in the reports 0930, 0944, 1005, 1020 and 1035. Banana Rush, Mois des darons and Archipel have no file in this diff.

1 use case routed to /visual-validation (K11); out of scope for category D. Its category A rows stay here.

The probes and planted defects named below ran in this worktree and were removed. `git status` was clean before this report was written.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | K3 | A creation being typed keeps its form when another organiser makes the first edition | apps/last-loop-lepin/site/src/components/organisms/SetupPanel.tsx:29 | `const isLeftEmpty = currentEdition === null && view === 'current';` then `if (isLeftEmpty) setView('new');`. The view no longer depends on an event of a field | PASS |
| A02 | K1 | After an organiser creates the first edition, the page shows the edition a later answer names as the current one | SetupPanel.tsx:30 to 32 and 69 | `currentEdition !== null && (view === 'current' \|\| currentEdition.slug === firstCreatedSlug)`. The view stays `'new'` after the creation, and only the slug just created opens the edit form. Failing case, run on `CreationPage` of the feature's own test file: no edition exists, the organiser creates `lepin-2026` and its edit form opens. Another organiser has made `lepin-2028` meanwhile. The first one presses « Supprimer », and the server answers `currentEdition: lepin-2028`. The page shows the creation form under « Nouvelle édition », which nobody tapped, and not `lepin-2028`. A plain read that brings `lepin-2028` does the same. The same deletion on a page opened with an edition shows `lepin-2028`. Introduced: this branch, by `7661a7efc`: both cases pass with `SetupPanel.tsx` and `CreateEditionForm.tsx` of `d21664348`. Fix size: one file | FAIL (blocking) |
| A03 | K11 | A free control with an elliptical corner is not named | scripts/browser/screens.ts:22 | `curveOf` reads one number for both axes, where the browser computes two for `a / b`. Failing case, run at 375x553: a free 100x44 button with `border-radius: 50% 50% 0 0 / 100% 100% 0 0` prints `"dome" is partly hidden, 5 to 49 px`. My grep of `apps/*/site/src` for a radius with a slash found none. Introduced: this branch; Fix size: one file | FAIL (non-blocking) |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A02: a start or an end entered in the creation form is lost when a read brings another organiser's first edition | `7661a7efc` SetupPanel.tsx:30. Probes on the day of the start and on the day of the end both keep the date and the form. The end probe fails with the two files of `d21664348` | PASS |
| R02 | D02: no test enters a date before that read | `7661a7efc` registration-settings-form.hook.test.tsx:355, `expect(screen.getAllByRole('spinbutton')[0]?.textContent).toBe(typedDay);` at line 370. The test fails with the two files of `d21664348`, and with `if (isLeftEmpty) setView('new');` removed | PASS |
| R03 | A04 (non-blocking): a free button with a full-height corner is called partly hidden | `7661a7efc` scripts/browser/screens.ts:24, `const shrink = Math.min(1, width / (topLeft[0] + topRight[0]), …`. The two failing shapes of 1035 print nothing on the four sizes that must fit. The ten other free shapes still print nothing, and the six covered ones are still named | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist: the `reviewer` bullets | `SetupPanel.tsx` and `CreateEditionForm.tsx` read in full, against `organism-presentational` and `organism-form` | No finding. The panel holds only local view state, sets it during render with no effect, and no text was added | PASS |
| B02 | No type assertion but `as const` and `as unknown`, no `any` | `grep -nw any` over the four changed code files, and the diff read | `grep` prints nothing, and the diff adds no assertion | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | `scripts/pre-push-passed.sh d21664348a79e47a5f9ae0a1f625dc70c877fac8` printed `typecheck-last-loop-lepin knip architecture-externals oxlint tests-last-loop-lepin commitlint tooling` | 0 | PASS |
| C02 | @borso-app/last-loop-lepin | the feature's own file, run here: `pnpm --filter @borso-app/last-loop-lepin exec vitest run site/src/components/organisms/registration-settings-form.hook.test.tsx --reporter=verbose`, `Tests  21 passed (21)` | 0 | PASS |
| C03 | @borso-app/last-loop-lepin, e2e | not run: no api/ or domain/ file changed | - | PASS |
| C04 | repository tooling | `tooling` in the line of C01. K11 is routed | 0 | PASS |
| C05 | @borso-app/banana-rush, @borso-app/mois-des-darons, @borso-app/archipel | not run: no file of theirs in this diff. The 0930 report holds their rows | - | PASS |
| C06 | @borso-app/last-loop-lepin | the diff adds or changes no `*.utils.ts` | - | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | K3: a creation being typed keeps its form and its values, under « Nouvelle édition » | `keeps the start entered in a creation when a read brings the edition of another organiser` at registration-settings-form.hook.test.tsx:355, `toBe(typedDay)` at line 370 | PASS |
| D02 | K3: a refused creation keeps its form and what was typed | `keeps a refused creation typed when another organiser made the first edition` at line 336, `expectField(setup.name, 'Mine')`. It fails with `if (isLeftEmpty) setView('new');` removed | PASS |
| D03 | K1: the first edition opens once it is created | `opens the first edition once it is created` at line 375, `findByRole('button', { name: setup['update-action'] })`. It fails with the call to `setFirstCreatedSlug(slug)` removed | PASS |
| D04 | K1: after that creation, the page follows the edition a later answer names | (none found). `opens the first edition once it is created` stops at the creation, and the case fails, as A02 shows | FAIL (blocking) |
| D05 | K11 | routed to /visual-validation | routed to /visual-validation |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the revision write to a database or keep server state? | The diff over the range lists no `*.service.ts`, `*.repository.ts` or `*.controller.ts`, and no file under `api/` | PASS |

## Blocking findings

- A02 — after an organiser creates the first edition, a deletion or a read that names another edition opens the creation form instead of that edition
- D04 — no test follows the current edition after the first creation

## Non-blocking findings

- A03 — `screens.ts` reads one radius for both axes, and calls a free button with an elliptical corner partly hidden

## Notes

- A02: the probes ran in jsdom on the real `SetupPanel`, not in a browser. The case needs a second edition made by someone else, or in another window, while the first page stays open on its setup tab.
- A02: could the view return to `'current'` once the edition just created is the one shown, so that the slug is forgotten from then on?
- An organiser who opened the empty page and typed nothing now also stays on the creation form when a read brings the first edition. K3 speaks only of a creation being typed or refused. Is the untouched form meant to stay as well?

## Verdict: FAIL
