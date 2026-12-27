# Technical validation — The server names the current edition, and an unread number is never drawn

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none, as the brief says
- Branch: claude/lessons-from-pr-615
- Base: d95fe796e68c90eecbf48c689f0955e9a83d67ff
- Run at: 2026-12-27T09:54:48Z
- Round: 1, on the revision made since round 2 of [`technical-validation-2026-12-27-0944.md`](technical-validation-2026-12-27-0944.md)
- Reviewed: 00ca0c8d6510986183f24ebc43fb190555b04244
- Touched workspaces: @borso-app/last-loop-lepin (site only), and repository tooling in `scripts/browser/`

The revision is one commit, `00ca0c8d6`. It changes K3, K12 and the code of K3 and K11, so only these have rows. The other rows stand in [`technical-validation-2026-12-27-0930.md`](technical-validation-2026-12-27-0930.md) and [`technical-validation-2026-12-27-0944.md`](technical-validation-2026-12-27-0944.md). Its commit message dismisses no finding of the 0944 report. Banana Rush, Mois des darons and Archipel have no file in this diff.

1 use case routed to /visual-validation (K11); out of scope for category D. Its category A rows stay here.

Each planted defect and probe named below ran in this worktree and was removed. `git status` was clean afterwards.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | K3, and A01 of 0944 | A creation refused because another organiser made the first edition keeps its form open, under « Nouvelle édition » | apps/last-loop-lepin/site/src/components/organisms/CreateEditionForm.tsx:57, SetupPanel.tsx:28 | `onViewChange('new');` before the request, and `const isCurrentShown = currentEdition !== null && view === 'current';`. The form stays mounted when the read brings the other edition. `AdminPage.tsx` renders `SetupPanel` with no key, so the page does not remount it either | PASS |
| A02 | K1 | A first edition that is created is then the one shown | CreateEditionForm.tsx:66 | `if (currentEdition === null) onViewChange('current');` in the `then` of the creation | PASS |
| A03 | K12, reworded | After a refused start, the page shows the edition the server names the current one | apps/last-loop-lepin/site/src/lib/queries/editions.ts, `onError` of `useTransitionEditionStatus` | `void queryClient.invalidateQueries({ queryKey: editionKeys.all });`, which reads `editions/current` again. The new sentence settles the A05 note of 0944 | PASS |
| A04 | A07 of 0944 (non-blocking) | A free round button is not called hidden | scripts/browser/screens.ts:21-23 | `const across = [left + 3, left + width / 4, centre, right - width / 4, right - 3].map((x) => [x, middle]);`. Run on a free round 56 px button in an `h-0 w-0` parent over a page: nothing printed. The version of `d95fe796e` prints `"circle56" is partly hidden, 5 to 61 px`. A 44 px circle and a 70x44 pill print nothing | PASS |
| A05 | K11 | `screens.ts` names each control partly hidden by something else | scripts/browser/screens.ts:23 | `[...across, [centre, top + 3], [centre, bottom - 3]]` looks at the top and bottom edges at the centre alone. Failing case, run at 375x553: a 343x48 button whose bottom right, 92 px wide and 22 px high, is under a floating button prints nothing. A 200x60 button with its bottom left 90x25 px covered prints nothing. The version of `d95fe796e` names both, on all four sizes that must fit. Introduced: this branch, by the fix of A07 of 0944. Fix size: one file | FAIL (blocking) |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist: the `reviewer` bullets | `CreateEditionForm.tsx` and `SetupPanel.tsx` read in full, against the blueprints `organism-form` and `organism-presentational` | No finding. The form still goes through `useForm`, `SetupPanel` holds only its view state, and no effect was added. No text was added | PASS |
| B02 | No type assertion but `as const` and `as unknown`, no `any` | `grep -nw any` over the four changed code files, and the diff read | `grep` prints nothing, and the diff adds no assertion | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | `scripts/pre-push-passed.sh d95fe796e68c90eecbf48c689f0955e9a83d67ff` printed `typecheck-last-loop-lepin knip architecture-externals oxlint tests-last-loop-lepin commitlint tooling` | 0 | PASS |
| C02 | @borso-app/last-loop-lepin | the feature's own file, run here: `pnpm --filter @borso-app/last-loop-lepin exec vitest run site/src/components/organisms/registration-settings-form.hook.test.tsx --reporter=verbose`, 20 passed | 0 | PASS |
| C03 | @borso-app/last-loop-lepin, e2e | not run: no api/ or domain/ file changed | - | PASS |
| C04 | repository tooling | `tooling` in the line of C01. No test names `screens.ts`' hidden controls; K11 is routed | 0 | PASS |
| C05 | @borso-app/banana-rush, @borso-app/mois-des-darons, @borso-app/archipel | not run: no file of theirs in this diff. The 0930 report holds their rows | - | PASS |
| C06 | @borso-app/last-loop-lepin | the diff adds or changes no `*.utils.ts` | - | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | K3: a refused creation keeps its form and what was typed, under « Nouvelle édition » (D01 of 0944) | `keeps a refused creation typed when another organiser made the first edition` at registration-settings-form.hook.test.tsx:336, `expectField(setup.name, 'Mine')` and `expect(screen.getByText(/mine\.gpx/)).toBeDefined()`. It fails with `onViewChange('new')` removed | PASS |
| D02 | K3: the refusal says why | same test, `expect((await screen.findByRole('alert')).textContent).toBe(setup['slug-taken'])` | PASS |
| D03 | K1: the first edition is shown once created | `opens the first edition once it is created` at registration-settings-form.hook.test.tsx:355, `findByRole('button', { name: setup['update-action'] })`. It fails with `onViewChange('current')` removed | PASS |
| D04 | K12: a refused start shows the edition the server names | `says that the status changed when an old page starts a finished race, and shows it finished` in the same file, `expect(await screen.findByRole('button', { name: setup.reopen })).toBeDefined()`, the finished edition being what the stubbed server answers to the read | PASS |
| D05 | K11 | routed to /visual-validation | routed to /visual-validation |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the revision write to a database or keep server state? | `git diff --stat` over the range lists no file under `api/` or `domain/`. The state added is the view of one React component | PASS |

## Blocking findings

- A05 — `screens.ts` no longer names a control covered at a corner, such as a wide button under a floating one, which the previous commit named

## Non-blocking findings

- none

## Notes

- A05: the 0944 report asked about a covered corner as a question. It has a row now because the revision lost cases the tool used to name. Could the points near each corner be moved inside the control's own `border-radius`, which would keep both A04 and A05?
- A01: the view turns to `'new'` at the press of the button. When a read brings the other organiser's edition before the press, the creation form still gives way to the edit form, and what was typed is lost. No write was refused there, so K3 does not cover it. Should it?

## Verdict: FAIL
