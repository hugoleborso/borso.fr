# Technical validation — The server names the current edition, and an unread number is never drawn

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none, as the brief says
- Branch: claude/lessons-from-pr-615
- Base: 8b81aa5b574734fb0ef8f0d261c99b1c07c3d204
- Run at: 2026-12-27T10:03:07Z
- Round: 1, on the revision made since round 2 of [`technical-validation-2026-12-27-1020.md`](technical-validation-2026-12-27-1020.md)
- Reviewed: d21664348a79e47a5f9ae0a1f625dc70c877fac8
- Touched workspaces: @borso-app/last-loop-lepin (site only), and repository tooling in `scripts/browser/`

The revision is one commit, `d21664348`. It changes the second sentence of K3, the creation form, and the corners of K11, so only these have rows. The other rows stand in the reports 0930, 0944, 1005 and 1020. The commit dismisses no finding: it withdraws the false reason of `8b81aa5b5` and fixes both findings of 1020. Banana Rush, Mois des darons and Archipel have no file in this diff.

1 use case routed to /visual-validation (K11); out of scope for category D. Its category A rows stay here.

The probes and the planted defect named below ran in this worktree and were removed. `git status` was clean afterwards, before this report was written.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | K3, and R02 of 1020 | A creation whose slug, name, interval or track is being entered keeps its form open when another organiser makes the first edition | apps/last-loop-lepin/site/src/components/organisms/CreateEditionForm.tsx:83, SetupPanel.tsx:28 | `onChange={() => { onViewChange('new'); }}` on the `<form>`, and `const isCurrentShown = currentEdition !== null && view === 'current';`. These four fields are `<input>` elements, whose change event reaches the form. The name and the track were both run | PASS |
| A02 | K3 | A creation whose start or end is being entered keeps its form open in the same case | CreateEditionForm.tsx:83, DatePickerField.tsx:123 | The two dates are `react-aria-components` pickers made of `<DateSegment>` and calendar buttons, not `<input>` elements. They call `onValueChange` and send no change event to the form, so the view stays `'current'`. Failing case, run on `CreationPage` of the feature's own test file: no edition exists, the organiser moves the day of the start from 01 to 03 with the arrow key, or picks the 20th in the calendar, then a read brings `lepin-2027`. The creation form closes, the edit form of `lepin-2027` takes its place, and the dates read 15/05/2027 03:00 and 18:00 instead of the ones entered. Introduced: this branch, as the fix is partial; Fix size: one file | FAIL (blocking) |
| A03 | K11, and A03 of 1020 | A free control whose corners differ is not named, and a covered one still is | scripts/browser/screens.ts:23 | `const radius = style['border' + (y < top + height / 2 ? 'Top' : 'Bottom') + (x < left + width / 2 ? 'Left' : 'Right') + 'Radius'];`. On the four sizes that must fit, ten free controls print nothing: square, rounded on the right, left, top or bottom alone, one corner, two opposite corners, circle, pill, and `0 9999px 9999px 0`. Six covered ones are all named, four of them covered on a square corner of a one-sided shape | PASS |
| A04 | K11 | A free control with a corner rounder than half its height is not named | scripts/browser/screens.ts:24 | `Math.min(parseFloat(radius), width / 2, height / 2)` limits each corner to half the side, where the browser lets a lone corner take the full height. Failing case, run at 375x553: a free 100x44 button with `border-radius: 0 44px 0 0`, and one with `9999px 9999px 0 0`, over a sibling background, each print `is partly hidden, 5 to 49 px`. My grep of the sites for one-sided radius classes showed none on a control of that shape. Introduced: this branch; Fix size: one file | FAIL (non-blocking) |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist: the `reviewer` bullets | `CreateEditionForm.tsx`, the only changed source file under `apps/`, read in full against the blueprint `organism-form`, which it holds | No finding. The form still goes through `useForm`, no effect and no text was added | PASS |
| B02 | No type assertion but `as const` and `as unknown`, no `any` | `grep -nw any` over the three changed code files, and the diff read | `grep` prints nothing, and the diff adds no assertion | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | `scripts/pre-push-passed.sh 8b81aa5b574734fb0ef8f0d261c99b1c07c3d204` printed `typecheck-last-loop-lepin knip architecture-externals oxlint tests-last-loop-lepin commitlint tooling` | 0 | PASS |
| C02 | @borso-app/last-loop-lepin | the feature's own file, run here: `pnpm --filter @borso-app/last-loop-lepin exec vitest run site/src/components/organisms/registration-settings-form.hook.test.tsx --reporter=verbose`, `Tests  21 passed (21)` | not captured (piped) | PASS |
| C03 | @borso-app/last-loop-lepin, e2e | not run: no api/ or domain/ file changed | - | PASS |
| C04 | repository tooling | `tooling` in the line of C01. K11 is routed | 0 | PASS |
| C05 | @borso-app/banana-rush, @borso-app/mois-des-darons, @borso-app/archipel | not run: no file of theirs in this diff. The 0930 report holds their rows | - | PASS |
| C06 | @borso-app/last-loop-lepin | the diff adds or changes no `*.utils.ts` | - | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | K3: a creation being typed keeps its form and its text, under « Nouvelle édition » | `keeps a creation being typed when a read brings the edition of another organiser` at registration-settings-form.hook.test.tsx:355, `expectField(setup.name, 'Mine')` at line 366. It is the one test of the file that fails with the form's `onChange` removed | PASS |
| D02 | K3: the same for a creation whose dates are being entered | (none found). The test above types the name only, and the case fails, as A02 shows | FAIL (blocking) |
| D03 | K3: a refused creation keeps its form and what was typed | `keeps a refused creation typed when another organiser made the first edition` in the same file, `expectField(setup.name, 'Mine')` | PASS |
| D04 | K11 | routed to /visual-validation | routed to /visual-validation |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the revision write to a database or keep server state? | `git diff` over the range holds no `*.service.ts`, `*.repository.ts` or `*.controller.ts`, and no file under `api/` | PASS |

## Blocking findings

- A02 — a start or an end entered in the creation form is still lost when a read brings another organiser's first edition, because the date pickers send no change event to the form
- D02 — no test enters a date before that read

## Non-blocking findings

- A04 — `screens.ts` limits a corner to half the height, and calls a free button with a full-height corner partly hidden

## Notes

- A02: the probes ran in jsdom, on the real `SetupPanel` and date picker, with the arrow key and a calendar click. I did not run them in a browser, and I did not type digits.
- A02: could the view turn to `'new'` from the form's own state, such as any field being touched, rather than from a DOM event only some fields send? The four other fields would follow the same path.
- A probe of this case must wait for the « Nouvelle édition » tab after the read. Before it appears, the old form is still on the screen and the check passes wrongly.

## Verdict: FAIL
