# Technical validation — An action made offline fails at once, and says so

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none
- Branch: claude/pensive-ptolemy-ardt4u
- Base: 37e0d1f7dca0e2507dfa6aa4a7997b119f40b92a
- Run at: 2026-12-27T03:58:22Z
- Round: 1
- Reviewed: 8ace148d8e834a28f5ef78748f381242d0d1870d
- Touched workspaces: `@borso-app/last-loop-lepin`

The previous report, [`technical-validation-2026-12-27-0400.md`](technical-validation-2026-12-27-0400.md), was a round 2, so this is a round 1 on the revision made since. The revision is one commit, `8ace148d8`, which reports a refused new password to the page of the organisers. Only the rows it bears on (G4, O2, O3) are here. Every other row stands in the earlier reports. No merge is in the range.

2 use cases routed to /visual-validation; out of scope for this report. They are the place of the message inside the sheet of a new password, and the absence of scroll at 375 x 553 with the message above the password form (G4).

In the tables, `LL` is `apps/last-loop-lepin/site/src`. The probes were temporary edits of two test files and three source files, all put back after their run.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | G4, O2 | A refused new password is told on the tab opened since (A02, case 1 of the last report) | LL/components/organisms/PasswordResetForm.tsx, `onSubmit` | `await reset.mutateAsync(…).catch((error: unknown) => { onFailureChange(selectPasswordResetError(error)); })`. The promise reports to the page even once the form is gone. The test D01 opens « Pointage » before the refusal and reads the message | PASS |
| A02 | G4 | The latest failure shows alone (A02, cases 2 and 3) | LL/components/organisms/PasswordResetForm.tsx; LL/routes/AdminPage.tsx, `<AdminFailure failure={latestFailure} />` | The form no longer draws an `ErrorText`. Probe of case 2, a refused withdrawal then a refused new password: `["Réinitialisation impossible. Réessaie."]`. Case 3 is the test D02 | PASS |
| A03 | G4 | The same with no edition, where the password form is alone on « Inscrits » | LL/routes/AdminPage.tsx:222 | `<PasswordResetCard place="page" onFailureChange={setLatestFailure} />`. Probe: one message on the tab, and one after opening « Coureurs » before the answer | PASS |
| A04 | O2 | A new password sent from the sheet of a row fails inside that sheet | LL/components/organisms/RegistrationsPanel.tsx:223 | `<AdminFailure failure={failure} />` inside `<BottomSheet>` | PASS |
| A05 | O3 | The message leaves when the new password is tried again | LL/components/organisms/PasswordResetForm.tsx, `onSubmit` | `onFailureChange(null);` before `await reset`. Probe, second press of « Définir » before its answer: `[]` | PASS |
| A06 | O2 | The message inside a sheet is about what that sheet did | LL/components/organisms/RegistrationsPanel.tsx:172-174, :223 | The sheet draws the latest failure of the page, whoever it belongs to. **Case:** the organiser sends a new password for Alice, closes her sheet before the answer, opens the sheet of Bob, then Alice's request is refused. Probe, text of the sheet: `Nouveau mot de passe` `Bob` `Mot de passe provisoire` `Définir` `Réinitialisation impossible. Réessaie.` Nothing was sent for Bob, and nothing names Alice. Non-blocking, because O2 sends the message to the screen that replaced theirs, and no write or data is wrong. Introduced: this branch | FAIL (non-blocking) |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint and types | `pnpm exec oxlint --type-aware apps/last-loop-lepin/site/src` and `pnpm --filter @borso-app/last-loop-lepin run typecheck` | both exit 0, oxlint prints nothing | PASS |
| B02 | Only `as const` and `as unknown`, no `any` | `grep -nwE "any\|as"` on the six changed source files | no line | PASS |
| B03 | Standards checklist | the six changed source files read against the `reviewer` bullets, and against the blueprints `organism-form`, `organism-mutation-panel` and `organism-presentational` | No finding. `PasswordResetForm` now has the `mutateAsync(…).catch(…)` shape of `organism-form`. No `VOCABULARY.md` or `INVARIANTS.md` changed | PASS |

## C. Tests pass

`scripts/pre-push-passed.sh 37e0d1f7dca0e2507dfa6aa4a7997b119f40b92a` printed no gate, so the run is mine.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:core --changed 37e0d1f7dca0e2507dfa6aa4a7997b119f40b92a --coverage --reporter=verbose`; 8 files, 195 tests, `offline-writes.test.tsx`, `RegistrationsPanel.test.tsx` and `admin-errors.core.test.ts` among them, coverage 100 | 0 | PASS |
| C02 | @borso-app/last-loop-lepin | e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/last-loop-lepin | a sibling test for every `*.utils.ts` | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | G4, a refused new password on the tab opened since | `it('says on the tab opened since that a new password was not set')` at LL/offline-writes.test.tsx:418; `expect(await readAlert()).toBe(french.admin['password-reset'].failed)`. Red when the form does not report its failure | PASS |
| D02 | G4, the latest failure alone, a new password then the sign-out | `it('says the latest failure alone when a new password, then the sign-out, fail')` at :426; `expect(await readAlert()).toBe(GENERIC_FAILURE)`, where `findByRole` throws on two messages | PASS |
| D03 | O2, inside the sheet of a row | `it('says inside the sheet that a new password was not set')` at LL/components/organisms/RegistrationsPanel.test.tsx:123; `expect((await sheet.findByRole('alert')).textContent).toBe(…)`. Red without the `AdminFailure` of the sheet | PASS |
| D04 | G4, a refused new password with no edition | (none) **Failing case:** with `onFailureChange={() => undefined}` at LL/routes/AdminPage.tsx:222, a refused new password says nothing there, and the 35 tests of the two files still pass. The code is right today (A03) | FAIL (non-blocking) |
| D05 | O3, the message of a refused new password leaves at the next try | (none) **Failing case:** without `onFailureChange(null)` before `await reset` in LL/components/organisms/PasswordResetForm.tsx, the old message stays during the second try, and the same 35 tests still pass. They also pass without the clearing at the opening of the sheet (LL/components/organisms/RegistrationsPanel.tsx:173), or at a change of address. The code is right today (A05) | FAIL (non-blocking) |
| D06 | O2 and G4, the look of the message in the sheet, and no scroll at 375 x 553 | Browser layout | routed to /visual-validation |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None on the server | Does the diff write to a database or keep state per process? | `git diff 37e0d1f7dca0e2507dfa6aa4a7997b119f40b92a...HEAD --name-status` lists files under `apps/last-loop-lepin/site` and `docs` only. `grep -nE '^(let\|const) [a-zA-Z]+ = new (Map\|Set)\|^let '` on `admin-errors.core.ts` prints nothing | PASS |

## Blocking findings

- None.

## Non-blocking findings

- A06 — Last Loop: the late refusal of Alice's new password shows inside the sheet of Bob, without a name.
- D04 — No test refuses a new password on the page of the organisers with no edition.
- D05 — No test checks that the message of a refused new password leaves at the next try, or when a sheet opens.

## Notes

- With the sheet open, the page behind draws the same failure under its tabs, seen through the scrim (`--color-scrim`, 60 %). Is the message read twice on a screen? It is one failure, so G4 holds, and the look belongs to /visual-validation.

## Verdict: PASS
