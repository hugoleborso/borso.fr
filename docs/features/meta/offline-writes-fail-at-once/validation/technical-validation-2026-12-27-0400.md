# Technical validation — An action made offline fails at once, and says so

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none
- Branch: claude/pensive-ptolemy-ardt4u
- Base: 3757d9b398fd3884e00629abe6e303d5b8296cc1
- Run at: 2026-12-27T03:52:56Z
- Round: 2
- Reviewed: 37e0d1f7dca0e2507dfa6aa4a7997b119f40b92a
- Touched workspaces: `@borso-app/last-loop-lepin`

This round reads `4b6b6b7e5982f75784de5370850235ba3a351876..HEAD`, the two commits since [`technical-validation-2026-12-27-0339.md`](technical-validation-2026-12-27-0339.md). Every other row stands in the earlier reports. No commit message dismisses a finding, and no merge is in the range.

The fix changes G4 in the spec: the latest failure shows « under its tabs, whichever tab is open ». Categories A and D walk that sentence for the whole page of the organisers. That is why they reach `PasswordResetForm.tsx`, a file the fix did not touch: `RegistrationsPanel.tsx`, which it did touch, draws it.

2 use cases routed to /visual-validation; out of scope for this report. They are the place of the message under the tabs, and the absence of scroll at 375 x 553 now that it sits there (G4).

In the tables, `LL` is `apps/last-loop-lepin/site/src`. The probes were one temporary test file and one temporary edit of `AdminPage.tsx`, both undone after their run.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | G4 | The page draws the failure its tabs report in one place, whichever tab is open | LL/routes/AdminPage.tsx:172 | `<AdminFailure failure={latestFailure} />`, after `</nav>` and before every tab. The panels take `onFailureChange` alone and draw nothing | PASS |
| A02 | G4, O2 | The latest failure shows **alone**, **whichever tab** is open, for every action of the page | LL/components/organisms/PasswordResetForm.tsx:22-26, :71-72, drawn by RegistrationsPanel.tsx:82 and AdminPage.tsx:217 | The new password of an account does not report to the page. It keeps `reset.error` and draws its own `<ErrorText key="password-reset-error">`. **Case 1:** offline, on « Inscrits », the organiser sends a new password from the password segment, then opens « Pointage » before the answer. The write is refused and **no message shows**. Probe: `[]`. **Case 2:** a withdrawal is refused while « Inscrits » is open, then a new password is refused. Two messages show. Probe: `["Pas de connexion. Réessaie.","Réinitialisation impossible. Réessaie."]`. **Case 3:** a new password is refused, then the sign-out. Probe: `["Une erreur est survenue. Réessaie.","Réinitialisation impossible. Réessaie."]`. Introduced: pre-existing, and missed by A01 and A03 of the last report, which did not try this form. The same form in the sheet of a row is right to answer inside its sheet (O2) | FAIL (blocking) |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A03, a refused action said nothing on « Inscriptions » with its settings not read, on « Pointage » after the end time, or on any tab with no edition | `37e0d1f7d` LL/routes/AdminPage.tsx:172. The message no longer depends on what the open panel draws, and the three cases now have a passing test | PASS |
| R02 | D03, no test opened one of those tabs before the refusal | `37e0d1f7d` LL/offline-writes.test.tsx:372-406. With the message drawn on « Configuration » of an existing edition alone, 17 of the 30 tests of the file fail, these seven among them | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint and types | `pnpm exec oxlint --type-aware apps/last-loop-lepin/site/src` and `pnpm --filter @borso-app/last-loop-lepin run typecheck` | both exit 0, oxlint prints nothing | PASS |
| B02 | Only `as const` and `as unknown`, no `any` | `grep -nwE "any\|as"` on the changed files | `as const` only | PASS |
| B03 | Standards checklist | the 14 changed source files read in full against the `reviewer` bullets | No finding. No `VOCABULARY.md` or `INVARIANTS.md` changed | PASS |

## C. Tests pass

`scripts/pre-push-passed.sh 4b6b6b7e5982f75784de5370850235ba3a351876` printed no gate, so the run is mine.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:core --changed 4b6b6b7e5982f75784de5370850235ba3a351876 --coverage --reporter=verbose`; 8 files, 191 tests, `offline-writes.test.tsx` and `RegistrationsPanel.test.tsx` among them, coverage 100 | 0 | PASS |
| C02 | @borso-app/last-loop-lepin | e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/last-loop-lepin | a sibling test for every `*.utils.ts` | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | G4, a refused withdrawal shows on « Pointage » after the end time, « Coureurs », « Corrections », « Inscriptions » not read yet and « Inscrits » | `it.each` `'says that a withdrawal failed on %s'` at LL/offline-writes.test.tsx:372-386; `expect(await readAlert()).toBe(NO_CONNECTION)` :385 | PASS |
| D02 | G4, the same with no edition | `it.each` `'says on « %s » that the first edition was not created'` at :388-406; `expect(await readAlert()).toBe(NO_CONNECTION)` :405 | PASS |
| D03 | O2, O3, the four writes D04 of the last report named | The creation of an edition is D02. `it('says that a runner was not added')` at :409, assertion :418. `it('says that the settings were not saved, until the next try')` at :421, assertions :426 and :428. `it('says that a refund was not marked, until the next try')` at LL/components/organisms/RegistrationsPanel.test.tsx:98, `expect((await screen.findByRole('alert')).textContent).toBe(…)` | PASS |
| D04 | G4, O2, a refused new password, alone and on the tab opened since | (none) `grep -n password` finds nothing in LL/offline-writes.test.tsx. The failing cases are in A02 | FAIL (blocking) |
| D05 | G4, the place under the tabs and no scroll at 375 x 553 | Browser layout | routed to /visual-validation |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None on the server | Does the diff write to a database or keep state per process? | `git diff --stat 4b6b6b7e5982f75784de5370850235ba3a351876..HEAD` lists files under `apps/last-loop-lepin/site` and `docs` only. The one new module-level value, `ORGANISER_SIGN_OUT_FAILURE`, is a constant | PASS |

## Blocking findings

- A02 — Last Loop: a refused new password says nothing once another tab is opened, and shows beside another failure instead of alone.
- D04 — No test refuses a new password on the page of the organisers.

## Non-blocking findings

- None.

## Notes

- `AdminFailure` still takes a `className` that no caller passes since this fix (LL/components/organisms/AdminFailure.tsx:14). Should it go?

## Verdict: FAIL
