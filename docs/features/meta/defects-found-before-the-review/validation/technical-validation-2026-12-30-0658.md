# Technical validation — Defects found before the review

- Spec: [`../inventory.md`](../inventory.md)
- Plan: none (kaizen sweep)
- Branch: claude/quirky-darwin-wbesov
- Base: 3d3677712c970d9baa37c08e17a2fb16bd727ca9
- Run at: 2026-12-30T07:12:00Z
- Round: 2
- Reviewed: 4adfcfe08d0fb10cc11ecbb60e8fd66f8c4b18c7
- Touched workspaces: @borso-app/last-loop-lepin, `docs/`

This is round 2 of [`0615`](./technical-validation-2026-12-30-0615.md). It reads two commits, `5c34b8ae5` and `4adfcfe08`, and no merge. The other rows of the inventory stand in the earlier reports. Neither commit message dismisses a finding.

`5c34b8ae5` is new scope. It changes the rule of every named send of Last Loop, so categories A and D are walked for it. The rules come from [`sends-that-carry-their-subject`](../../sends-that-carry-their-subject/spec/spec.md), behaviours 18 to 20 and *Decided while building*, which the two commits amend. That spec has no plan, so the files come from the diff.

The case A06 of round 1 is fixed. The new rule fails in five other cases, each run in this worktree.

0 use cases routed to /visual-validation; out of scope for this report.

## A. Correctness vs spec

`organisms/` stands for `apps/last-loop-lepin/site/src/components/organisms/`.

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Sends, Decided | A refusal that asks to try again stays when another runner is sent | organisms/send-about.utils.ts:44 | `reportFailure((shown) => selectRefusalsStillToRetry(shown, about));` | PASS |
| A02 | Sends, Decided | The same, for every sentence that asks to try again | organisms/send-refusal.core.ts:33 | `REASONS_THAT_ASK_TO_TRY_AGAIN` leaves out `self-punch.interrupted`, « Pointage interrompu. Réessaie. », the reason `selectPunchFailureKey` gives a server error on the live page. **Failing case:** an organiser punches Alice from the live page, the server answers 500 and the dialog is closed → « Alice · Pointage interrompu. Réessaie. ». He then punches Bruno, who is recorded → no alert. Nothing says any more that Alice is not recorded, the loss `5c34b8ae5` repairs for a lost connection. The first alert was seen on the page. The second step was run on `sendAbout` with the reason of that page: `Alice API 500 => self-punch.interrupted`, then `Bob ok => null`. Introduced: this branch. Fix size: one line | FAIL (blocking) |
| A03 | Sends, Decided | "A final one, such as `Already punched this loop.`, still leaves at the next send" | organisms/send-refusal.core.ts:29, :45 | `joinRefusals` gives two reasons the generic one, which is in the set of those that stay. **Failing case, run on `sendAbout`:** Bob is lost with the network, then Alice is refused as already punched → `generic, [Bob, Alice]`. Bob is sent again and recorded → `generic, [Alice]`. Carl is sent and recorded → still `generic, [Alice]`. The page keeps saying « Alice · Une erreur est survenue. Réessaie. » for a runner whose loop is recorded, until she is tapped again or another tab opens. Introduced: this branch. Fix size: one file, perhaps two | FAIL (blocking) |
| A04 | Sends, behaviour 20 | "A name leaves when that runner is tried again" | organisms/PasswordResetForm.tsx:43 | `about: runnerName ?? typedEmail` gives one runner two names. **Failing case, run:** the password of `alice@example.test` is refused in the « Mot de passe » view. The organiser sets it from the sheet of Alice Martin, which says « Mot de passe provisoire défini pour alice@example.test. » → the page still says « alice@example.test · Réinitialisation impossible. Réessaie. ». The other order fails too: refused in the sheet then set in the view, the page keeps « Alice Martin · Réinitialisation impossible. Réessaie. ». Introduced: this branch, since any send cleared the alert before. Fix size: one file, perhaps two | FAIL (blocking) |
| A05 | Sends, Decided; title of `4adfcfe08`, "a refused password no longer hides a refused refund" | A refused refund stays until it is tried again | organisms/send-refusal.core.ts:46 | `shown.about.filter((name) => name !== sentAbout)` compares the name and not the write. **Failing case, run:** « Marquer remboursé » of Bob is refused → « Bob Petit · Pas de connexion. Réessaie. ». The organiser sets a new password for Bob from his sheet → no alert. Nothing says any more that the refund was not recorded. It is the harm of A06 of round 1, for one runner instead of two. Introduced: pre-existing, the new rule leaves it. Fix size: one file, perhaps two | FAIL (blocking) |
| A06 | Sends, Decided | A refusal stays "until **its own** runner is tried again" | organisms/RegistrationsPanel.tsx:90 | `about: name`, and every registration without an account has the same name, « Sans compte » (registrations-panel.core.ts, `selectRowDisplayName`). **Failing case, run:** two registrations have no account. The write of the first is refused → « Sans compte · Pas de connexion. Réessaie. ». The write of the second goes through → no alert, and the first was not recorded. The probe pressed « Payé », which the API refuses for such a row. « Retirer » takes the same path. Two runners with one name meet the same case. Introduced: pre-existing, the new rule leaves it. Fix size: one file, perhaps two | FAIL (blocking) |
| A07 | Sends, behaviour 20 | A name leaves when another tab opens | apps/last-loop-lepin/site/src/routes/AdminPage.tsx, `onClick` of the tabs | `setTab(entry.name); setLatestFailure(null);` | PASS |
| A08 | Sends, behaviour 18 | A refused follow leaves when that runner is tried again | organisms/follow-stars.hook.ts:29 | `sendAbout(setRefusal, { … about: runner.displayName, selectReason: selectFollowReason })`, and `'follow.failed'` is in the set | PASS |
| A09 | Sends, Decided | "Opening a sheet clears nothing on the page, and a sheet shows its own refusal alone" | organisms/RegistrationsPanel.tsx:218, PasswordResetSheet.tsx:20 | The button only calls `setResettingRequestId(row.requestId)`. Each sheet holds `useState<AdminErrorMessage \| null>(null)` | PASS |
| A10 | Sends, Decided | A final refusal leaves "at the next send" | organisms/PasswordResetForm.tsx:69 | `selectRefusalsStillToRetry(shown, emailBefore)` runs at each letter of the address. **Failing case, by reading:** a refund of Bob is refused for good, the organiser opens « Mot de passe » and types one letter → the refusal leaves before any send. Any typing cleared it before. Introduced: pre-existing. Fix size: one line | FAIL (non-blocking) |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A06 | `4adfcfe08` organisms/PasswordResetForm.tsx:40, `sendAbout(onFailureChange, { … about: runnerName ?? typedEmail })`. The case of round 1 now reads « Bob Petit, alice@example.test · … » | PASS |
| R02 | D07 | `4adfcfe08` `it('names the refund beside the address when a new password is refused in its own view')`, RegistrationsPanel.test.tsx:210, `await screen.findByText(/^Bob Petit, alice@example\.test · /u)` | PASS |
| R03 | A07 (non-blocking) | `4adfcfe08` the spec now says "Behaviour 20 says which reason both names get" | PASS |
| R04 | A09 (non-blocking) | `4adfcfe08` organisms/PasswordResetSheet.tsx:20, one state per sheet, held by RegistrationsPanel.test.tsx:229 | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist, 01: "a comment documents something the code cannot say" | send-about.utils.ts, read in full | `A new send clears the refusal on screen.` at organisms/send-about.utils.ts:31 is no longer true, and `scripts/blueprint.sh show utils-named-send` prints it to whoever copies the blueprint. Introduced: this branch. Fix size: one line | FAIL (non-blocking) |
| B02 | Standards checklist, the other `reviewer` bullets | the changed source files, with `utils-named-send`, `organism-form` and `organism-presentational` printed | `PasswordResetSheet` holds local view state alone, as its blueprint allows. The new function is pure and in a `.core.ts` | PASS |
| B03 | Assertions are `as const` or `as unknown`, and no `any` | `grep -nw any` on the send, password, registrations and admin-errors files, and the diff | No `any` in code, and no assertion added besides `as const` in a test | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin, core | `scripts/pre-push-passed.sh 0965ed9882e338329044f42674362d76491d43db` printed `typecheck-last-loop-lepin knip architecture-externals oxlint tests-last-loop-lepin commitlint` | 0 | PASS |
| C02 | @borso-app/last-loop-lepin, e2e | not run: no api/ or domain/ file changed | – | PASS |
| C03 | the organisms, the routes and `offline-writes.test.tsx` | `pnpm exec vitest run --project core site/src/components/organisms site/src/offline-writes.test.tsx site/src/routes`, 1276 tests, run as the green side of the probes of category D | 0 | PASS |
| C04 | the walk of the screens, which gained `registrations password refused` | `pnpm screens last-loop-lepin`: `no defect on 182 screens and sheets, 4332 measures` | 0 | PASS |
| C05 | @borso-app/last-loop-lepin | Each `*.utils.ts` has its `*.utils.test.ts` beside it, by a search of the application | 0 | PASS |

## D. Test coverage of spec

"Red" means the test failed when the line it holds was changed here.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | A lost send stays when another subject is sent, and both are named | `it('keeps a lost send on screen when another subject is sent after it')`, send-about.utils.test.ts:50, `expect(screen.failure?.about).toEqual(['Alice'])`. Red with `reportFailure(null)` | PASS |
| D02 | A name leaves when that runner is tried again, and that one alone | `it('takes off the subject being sent again, and that one alone')`, send-refusal.core.test.ts:108, `toEqual({ ...lost, about: ['Bruno'] })` | PASS |
| D03 | A final refusal, alone on screen, leaves at the next send | `it('leaves out a refusal no new try would change, or that names nobody')`, send-refusal.core.test.ts:113, `expect(selectRefusalsStillToRetry(final, 'Bruno')).toBeNull()`. Red without the check of the reason | PASS |
| D04 | Behaviour 18, the stars | `it('names each runner whose follow was refused, until his own next try')`, follow-stars.hook.test.tsx:39, `expect(stars.current.refusal?.about).toEqual(['Bruno'])`. Red with `reportFailure(null)` | PASS |
| D05 | A name leaves when another tab opens | `it('says that the race did not start on the tab opened since, until another is opened')`, offline-writes.test.tsx:332. Red without `setLatestFailure(null)`. It shows the clearing with a failure that has no name, and the line is the same for both | PASS |
| D06 | Typing another address keeps the refund, and takes off the address | RegistrationsPanel.test.tsx:210, `toMatch(/^Bob Petit · /u)` after the first and after the last typing. Red when typing clears all, and red when it clears nothing | PASS |
| D07 | Opening a sheet clears nothing on the page | `it('says inside the sheet that a new password was not set')`, RegistrationsPanel.test.tsx, `expect(screen.getByRole('alert').textContent).toMatch(/^Alice Martin · /u)`. Red when opening clears | PASS |
| D08 | A sheet shows its own refusal alone | `it('keeps the refusal of the open sheet when the one of another arrives after it')`, RegistrationsPanel.test.tsx:229, `expect(bob.getByRole('alert').textContent).toBe('Réinitialisation impossible. Réessaie.')` | PASS |
| D09 | An interrupted punch stays when another runner is punched | (none found) `it.each` of send-refusal.core.test.ts:98 lists four reasons and leaves this one out. The case is A02 | FAIL (blocking) |
| D10 | A final refusal joined to a lost one leaves at the next send | (none found) The case is A03 | FAIL (blocking) |
| D11 | A password refused under an address leaves once it is set from the sheet, and the reverse | (none found) The case is A04 | FAIL (blocking) |
| D12 | A refused refund stays when another write of the same runner is sent | (none found) The case is A05 | FAIL (blocking) |
| D13 | A refusal stays when another registration of the same name is written | (none found) The case is A06 | FAIL (blocking) |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep state on a server? | No. `git diff --stat` lists no `*.service.ts`, `*.repository.ts` or `*.controller.ts`, and no file under `api/` | PASS |

## Blocking findings

- A02, D09 — On the live page, an interrupted punch is forgotten at the next runner's punch.
- A03, D10 — A final refusal joined to a lost one becomes « Réessaie » and stays, for a runner already recorded.
- A04, D11 — The page still says a password could not be set after it was set, because one runner has an address and a name.
- A05, D12 — A new password for Bob erases the refusal of Bob's own refund.
- A06, D13 — Two registrations « Sans compte » share one name, so writing the second erases the refusal of the first.

## Non-blocking findings

- A10 — Typing one letter of an address takes off a final refusal before any send.
- B01 — The blueprint of `sendAbout` still says that a new send clears the refusal on screen.

## Notes

- A03 to A06 share one premise. The alert is one reason and a list of names, and a name decides what leaves. The name on screen is not the write: one runner has two names, two registrations have one, and one runner has several writes. A list of refusals, each with the key of its write and its own reason, would hold the four cases. The alert would then compute its names and its shared reason from that list. A02 is a separate line.
- Question on behaviour 20: "A name leaves when that runner is tried again" can be read as any write about the runner, which would allow A05. The row is typed on the harm, which round 1 already judged blocking, and on the title of the commit. The sentence should say which write.
- In A02, the page probe did not reach the punch of Bruno, because the focus stayed on Alice. `SpectatorPage.tsx` passes `setPunchRefusal` straight to `sendAbout`, and an organiser changes the runner in focus by `setChosenSlug`.
- `pnpm screens` first waited for another walk on this machine. It can have taken that walk's clean result, which `scripts/screens.sh` allows only for the same committed files.
- The probes ran in this worktree. Every file was put back and the probe files were deleted.
- Mutation was not run, because the session and CI run it.

## Verdict: FAIL
