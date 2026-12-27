# Technical validation — An action made offline fails at once, and says so

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none
- Branch: claude/pensive-ptolemy-ardt4u
- Base: 3ab955a835e5fdebc70883d6492a1dd71b6b609f
- Run at: 2026-12-27T02:57:42Z
- Round: 2
- Reviewed: 3757d9b398fd3884e00629abe6e303d5b8296cc1
- Touched workspaces: `@borso-app/archipel`, `@borso-app/borsouvertures`, `@borso-app/last-loop-lepin`, `@borso-app/skull-king`, `@borso-app/talos`

This round reads `3cbee9195260105b5e6d4f046810cbb5954ad5fa..HEAD`, the changes since [`technical-validation-2026-12-27-0205.md`](technical-validation-2026-12-27-0205.md). The rows of O1 to F2 that report passed are not repeated. No commit message dismisses a finding.

The fix commits carry new scope: the spec gained G1 to G12, *Defects the checks found on these screens*. Categories A and D walk those bullets. Files that hold a failure on the organisers' page were read for G4 even where the fix did not touch them, because that bullet speaks of the whole page.

5 use cases routed to /visual-validation; out of scope for this report. They are the absence of scroll at 375 x 553 (G4), the place of long names (G5), the sideways settings (G7), the labels at 320 px (G10) and the place of the Talos message (G11). Where a test also reads their classes, a D row names it.

In the tables, `AR` is `apps/archipel/site/src`, `BO` is `apps/borsouvertures/site/src`, `LL` is `apps/last-loop-lepin/site/src`, `SK` is `apps/skull-king/site/src` and `TA` is `apps/talos/site/src`. The probes were temporary tests, removed after their run.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | G1 | A refused undo brings the undo bar back, unless the punch no longer exists | LL/components/organisms/PunchPanel.tsx:192-198 | `if (refusal.key === 'admin.punch.punch-gone') return;` then `setLastMark((current) => current ?? mark);` | PASS |
| A02 | G2 | A refusal of the server reads as a sentence, never as « API 400 » | LL/components/organisms/admin-errors.core.ts:86-91 | `buildMessage(selectRefusalKey(error.body) ?? 'registration.error.generic', …)` for every `ApiError`. The new keys are in `fr.json` and `en.json`. `grep` finds `error.message` read in this file alone, after that branch | PASS |
| A03 | G3 | A punch, or the cancelling of one, says that it failed on the tab opened since | LL/components/organisms/PunchPanel.tsx:136, CorrectionPanel.tsx:123, LL/routes/AdminPage.tsx:118 | `mutateAsync(…).then(…, (error) => { onFailureChange(…) })` outlives the panel; `const failureLeftBehind = isPanelFailureShownInPanel(tab) ? null : panelFailure;` | PASS |
| A04 | G4 | The page of the organisers shows the latest failure alone | LL/components/organisms/DidNotFinishPanel.tsx:47, :211 | The page holds `latestFailure` for the race, the punches, the corrections and the sign-out only. The DNF tab keeps `useState<AdminErrorMessage \| null>(null)` of its own, and nothing outside clears it. **Failing case 1:** offline, on the DNF tab, an organiser withdraws Alice and is refused, then presses « Verrouiller » and is refused. Two messages show. Probe output: `["Une erreur est survenue. Réessaie.","Pas de connexion. Réessaie."]`. **Failing case 2:** every runner is out, « Faire passer (1 h) » is refused, then « Terminer la course » is refused. Probe output: `["Pas de connexion. Réessaie.","Pas de connexion. Réessaie."]`. From the code, `CreateEditionForm.tsx:41` and `RunnerAdminPanel.tsx:47` keep their own failure the same way | FAIL (blocking) |
| A05 | O2 | The message of an action shows on the screen that replaced the one it was made on | LL/components/organisms/DidNotFinishPanel.tsx:62-83, :103-120 | `recordDidNotFinish.mutate(…, { onError: … })`: the library drops these callbacks once the panel is unmounted. **Failing case:** offline, an organiser withdraws Alice on the DNF tab and opens « Configuration » before the answer. The write is refused and **no message shows anywhere**. Probe output: `[]`. This is the defect G3 fixed for punches, left in the neighbouring panel. Introduced: pre-existing, and passed by round 1's A02, which did not try a change of tab | FAIL (blocking) |
| A06 | G6 | The follow sheet opens without the failure of a follow pressed before | LL/routes/SpectatorPage.tsx:235 | `if (toggleFollow.isError) toggleFollow.reset();` | PASS |
| A07 | G6 | A refused waiver says so under « Signer », and at the bottom of the page when another tab is open | LL/routes/PaymentPage.tsx:86, :138, :199 | `const isSaidBesideSign = failure?.action === 'sign' && isWaiverShown;`, then `failure={isSaidBesideSign ? failureKey : null}` and `listPresent(isSaidBesideSign ? null : failureKey)` | PASS |
| A08 | G8 | A refused move of the table leaves when the table moves, from any phone | SK/routes/RootPage.tsx:80-81 | `const isMoveStillRefused = isTableStillAt(movePhase.variables?.from, game);` compares the round and the phase, so it is true again when the table returns to them. **Failing case:** at the bids of round 9, « Jouer la manche » is refused and the message shows. Another phone starts the round, and the message leaves. That phone goes back to the bids, and the old message **comes back** although nobody pressed anything here. Probe output, after each step: `["Quelque chose est passé par-dessus bord. Réessaie.", null, "Quelque chose est passé par-dessus bord. Réessaie."]` | FAIL (blocking) |
| A09 | G8 | It leaves when the game is left | SK/lib/queries/game.queries.ts, `useOptimisticGameWrite` | `mutationKey: gameKeys.writes(joinCode)`: the library resets the mutation when its key changes, which leaving the game does | PASS |
| A10 | G8 | Any other failure is told only where the action was made | SK/routes/RootPage.tsx:81 and the three screens | `useLatestGameWriteFailure` is gone; each screen reads its own `writeEntry.error`, then `moveFailure` | PASS |
| A11 | G9 | After a refusal the pirate sheet draws the pirate the table keeps, and the message stays | SK/components/organisms/PirateSheet.tsx:42-51 | `const player = draft ?? kept;` and `onChange(next, () => { setDraft(null); });` | PASS |
| A12 | G12 | A refused edit gives back what was typed | TA/components/organisms/ListedTodoRow.tsx:86-89, TodoDetail.tsx:116-119 | `onError: () => { setRefusedDraft(draft); setIsEditing(true); }` | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A03 | `2af8abb53` LL/components/organisms/CorrectionPanel.tsx:70, :117, `onFailureChange(null);` before each write | PASS |
| R02 | A04 | `2af8abb53` AR/components/organisms/account/ProfilePanel.tsx:70, :79, :150, `setLatest(null);` before each write | PASS |
| R03 | D03 | LL/offline-writes.test.tsx:311, both actions of the corrections; after the second press `expect(screen.queryByRole('alert')).toBeNull()` :321 | PASS |
| R04 | D04 | AR/components/organisms/account/AccountScreen.test.tsx:389, `'takes the refusal of %s away while it is tried again'`, for the save, the passkey and the sign-out; `.toBeNull()` while the second request is held | PASS |

The two non-blocking findings, B03 and D18, are fixed too: `resumeStatus` and `followStatus` replace the pairs of booleans, and admin-errors.core.test.ts:168 gives `selectPunchError` a `TypeError`.

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <the changed .ts and .tsx files>` | exit 0, nothing printed | PASS |
| B02 | Only `as const` and `as unknown`, no `any` | `grep -nwE "any\|as"` on the same files | Words in test titles and in comments only | PASS |
| B03 | Standards checklist: "a comment documents something the code cannot say" (01) | read in full | "and `onError` puts the overlay back with `withoutPendingPunch`" at LL/components/organisms/PunchPanel.tsx:81. The tiles no longer pass an `onError`: the rejection handler of `mutateAsync` does it, so that the failure outlives the panel. The blueprint teaches the form that loses it. Introduced: this branch; Fix size: one line | FAIL (non-blocking) |
| B04 | Standards checklist, the other bullets | the changed source files read against them | No other finding. No `VOCABULARY.md`, `INVARIANTS.md`, API, domain or database file changed | PASS |

## C. Tests pass

The command of an application is `pnpm --filter <workspace> run test:core --changed 3cbee9195260105b5e6d4f046810cbb5954ad5fa --coverage --reporter=verbose`.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/archipel | as above; 13 files, 366 tests | 0 | PASS |
| C02 | @borso-app/borsouvertures | as above; 31 files, 174 tests | 0 | PASS |
| C03 | @borso-app/last-loop-lepin | as above; 21 files, 330 tests, `offline-writes.test.tsx` among them | 0 | PASS |
| C04 | @borso-app/skull-king | as above; 10 files, 63 tests | 0 | PASS |
| C05 | @borso-app/talos | as above; 25 files, 239 tests | 0 | PASS |
| C06 | scripts | `pnpm exec vitest run scripts/hooks/checks/screenshot-page-health.core.test.ts --reporter=verbose`; 33 tests | 0 | PASS |
| C07 | the five applications | e2e | not run: no api/ or domain/ file changed | PASS |
| C08 | the five applications | a sibling test for every `*.utils.ts` | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | G1, the undo comes back and can be pressed again | `it('gives the undo back when it is refused, with the punch still shown, and forgets the message on the next try')` at LL/components/organisms/PunchPanel.test.tsx:249; `expect(voidPunch).toHaveBeenCalledTimes(2)` | PASS |
| D02 | G1, unless the punch no longer exists | `it('does not offer to undo again a punch that no longer exists')` :259; `expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull()` | PASS |
| D03 | G2 | `it.each` `'says a sentence, and never the status, for an API failure it does not name'` at admin-errors.core.test.ts:43, and `'names the refusal %i %s'` :58 and :161; `key: 'registration.error.generic'` | PASS |
| D04 | G3, a punch and the cancelling of a punch | `it.each` `'says that %s failed on the tab opened since'` at LL/offline-writes.test.tsx:325; `expect(await readAlert()).toBe(NO_CONNECTION)` :338 | PASS |
| D05 | G4, the latest failure alone: race, punch and sign-out | `it('shows one failure at a time to an organiser, the latest')` :375 and `it('replaces the failure of a punch with the one of the sign-out that follows')` :391; `readAlert` uses `findByRole`, which throws on two alerts | PASS |
| D06 | G4, the latest failure alone: a tab that keeps its own failure | (none) No test refuses an action of the DNF tab, then another. The failing case is A04 | FAIL (blocking) |
| D07 | O2, a DNF refused after a change of tab | (none) D04 covers the punches only. The failing case is A05 | FAIL (blocking) |
| D08 | G5 | `it('5. breaks a name of one long word in the feed, and keeps it off the lines of the follow sheet')` at LL/screens-fit.test.tsx:777; `.toContain('break-words')`. The layout itself is routed to /visual-validation | PASS |
| D09 | G6, the follow sheet | `it('opens the follow sheet without the failure of a follow pressed in the list')` at LL/offline-writes.test.tsx:354; `expect(screen.queryByRole('alert')).toBeNull()` :362 | PASS |
| D10 | G6, the waiver under « Signer » and on another tab | `it('says beside « Signer » that the waiver was not signed, until the next try')` :402; `panel().findByRole('alert')` :416, then `readAlert()` on the other tab :419 | PASS |
| D11 | G7 | Browser layout | routed to /visual-validation |
| D12 | G8, the table moves from another phone | `it('takes the message away when another phone closes the round')` at SK/routes/RootPage.test.tsx:102; `expect(readFailure('footer')).toBeNull()` | PASS |
| D13 | G8, the table moves and comes back | (none) `table-place.core.test.ts` states the comparison, and no test returns to the same round and phase. The failing case is A08 | FAIL (blocking) |
| D14 | G8, the game is left | `it('forgets a refused round move once the game was left for home')` :156; `expect(readFailure('footer')).toBeNull()` | PASS |
| D15 | G8, another failure stays where it was made | `it('leaves the failure of a score on the results when the scores are opened')` :134, `it('leaves the failure of a correction in its sheet')` :143 and `it('leaves the failure of a pirate behind when the table goes back to the bids')` :233; the same assertion | PASS |
| D16 | G9, the kept pirate and the message | `it('draws again the pirate the table keeps once a change is refused, and keeps the message')` :176; `expect(drawPirate()).toBe(kept)` and `expect(readFailure('dialog')).toBe(FAILURE)` | PASS |
| D17 | G10 | `it('reads the name of each part of a pirate in full between its arrows')` at SK/narrow-window.test.tsx:56; `expect(longest * letter).toBeLessThanOrEqual(room)`. The drawing itself is routed to /visual-validation | PASS |
| D18 | G11, the sheet | `it('makes the message take its own room above the sheet, so it covers no control')` at TA/components/organisms/FocusTopicSheet.test.tsx:141; `contains('fixed')).toBe(false)` | PASS |
| D19 | G11, the quick form | `it('stands above the quick form of the tasks, by the same inset as the form')` at TA/components/organisms/ToastViewport.test.tsx:48; `.toBeGreaterThan(FORM_TOP_REM)` | PASS |
| D20 | G12, in a list and on the page of a task | `it('gives back the text and the date of a refused edit, to be sent again')` at FocusTopicSheet.test.tsx:150; `expect(getTextField().value).toBe('Relire tout le budget')`. `it('gives back the text of an edit the network refused')` at TodoDetail.test.tsx:179; `.toBe('Envoyer le devis signé')` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None on the server | Does the diff write to a database or keep state per process? | `git diff --name-only 3cbee9195260105b5e6d4f046810cbb5954ad5fa..HEAD` lists files under `apps/*/site`, `docs` and `scripts/hooks` only. The one new module-level value, `KEY_BY_REFUSAL_CODE`, is a constant `ReadonlyMap` in the browser | PASS |

## Blocking findings

- A04 — Last Loop: the DNF tab keeps a failure of its own, so the page of the organisers shows two messages.
- A05 — Last Loop: a DNF or a « Faire passer » refused after a change of tab says nothing anywhere.
- A08 — Skull King: the message of a refused move comes back when another phone moves the table on and then back.
- D06 — No test refuses an action of the DNF tab, then another action of the page.
- D07 — No test changes tab before a DNF is refused.
- D13 — No test brings the table back to the round and phase of the refused move.

## Non-blocking findings

- B03 — The blueprint text of `PunchPanel` still describes the `onError` the change replaced.

## Notes

- A05 is graded although its file is older than the fix and round 1 read it. It was found while checking G4 on the same panel, and it was measured. This is the second and last round, so the session decides how the fixes of A04, A05 and A08 are reviewed.
- When Bob is punched while the undo of Alice is on its way, `current ?? mark` keeps Bob's undo bar, and Alice's refused undo can only be tried again from the corrections. Is that wanted? The message still names the failure.
- `screenshot-page-health.core.ts` takes the first `dialog:modal` of the page. With two modals open, would the buttons of the upper one be skipped?

## Verdict: FAIL
