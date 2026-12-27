# Technical validation — An action made offline fails at once, and says so

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none
- Branch: claude/pensive-ptolemy-ardt4u
- Base: 3ab955a835e5fdebc70883d6492a1dd71b6b609f
- Run at: 2026-12-27T02:15:40Z
- Round: 1
- Reviewed: 3cbee9195260105b5e6d4f046810cbb5954ad5fa
- Touched workspaces: `@borso-app/archipel`, `@borso-app/banana-rush`, `@borso-app/borsouvertures`, `@borso-app/last-loop-lepin`, `@borso-app/skull-king`, `@borso-app/talos`, and `@borso-app/mois-des-darons` (another feature, see Notes)

Short-form spec: the rows come from its behaviour bullets, and the files from the diff. 3 use cases routed to /visual-validation; out of scope for this report. They are the notice of A1 read above a sheet, the place of the Talos message in F1, and the unchanged layout of O4.

In the tables, `AR` is `apps/archipel/site/src`, `BR` is `apps/banana-rush/site/src`, `BO` is `apps/borsouvertures/site/src`, `LL` is `apps/last-loop-lepin/site/src`, `SK` is `apps/skull-king/site/src` and `TA` is `apps/talos/site/src`. The probes named below were temporary tests, removed after their run.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | O1 | Every mutation of the six clients uses `networkMode: 'always'` | `lib/query-client.setup.ts` of AR:12, BR:8, BO:7, LL:17, SK:8, TA:33 | `mutations: { retry: 0, networkMode: 'always' }`; Last Loop has no `retry`, whose default for a mutation is 0 | PASS |
| A02 | O2 | Each action shows a message when the network refuses it | every `.mutate(` and `.mutateAsync(` call of the six sites, listed with `grep` | Each call found has a failure display, by `isError`, `error`, an `onError` or a toast, except the waiver chained after a registration, which the spec leaves out | PASS |
| A03 | O3 | The message goes away when the action is tried again: Last Loop, the corrections of an organiser | LL/components/organisms/CorrectionPanel.tsx:76, :122, :204, :231 | `onFailure(selectPunchError(error, runner.displayName))` is the only writer of `failure`, and nothing sets it back to `null`. **Failing case:** offline, an organiser cancels a punch and reads « No connection. Try again. ». Back online they press the same button, and the `DELETE` succeeds. The punch leaves the list and the message **stays**, saying that the connection is missing. Probe output: `rows left: 0 alert after success: No connection. Try again.` Correcting a time takes the same path at :76 | FAIL (blocking) |
| A04 | O3 | The same: Archipel, the profile | AR/components/organisms/account/ProfilePanel.tsx:65, :68-88, :148 | `refuse` stores the failure in `latest`, and no action clears it before it is sent. **Failing case:** offline, a player presses `Se déconnecter` and reads the failure. They press it again on a slow network, and the old failure stays on screen while the second request is in flight. Probe output: `calls 2 alert while retrying: Something went wrong. Try again.` Saving the profile and adding a passkey share the state. The same defect was fixed in Talos by this branch, in `AuthPanel.tsx` | FAIL (blocking) |
| A05 | O4 | No other text | `git diff --name-only` | No translation catalogue changed. The other edits to existing messages add `role="alert"` | PASS |
| A06 | A1 | A move or an exchange says that it failed, above a sheet | AR/lib/game-send.hook.ts:19-20, AR/components/organisms/GameScreenSheets.tsx:90 | `usePlayAction(code, token, failure.show)`; `{failure.isShown ? <FailedSendNotice /> : null}`. `useTradeDesk` sends through the same `send`. The notice is `z-40` and `SheetPanel` is `z-30` | PASS |
| A07 | A2 | Taking the seat back says inside its sheet that it failed | AR/components/organisms/GameSheets.tsx:179 | `{props.hasResumeFailed ? (<p role="alert" …>{translateLobby('failed')}` | PASS |
| A08 | A3 | A reaction that fails says so, and the `.catch` is gone | AR/lib/queries/game.queries.ts:221-232 | `await refuseUnlessAccepted(response);` then `onError,` | PASS |
| A09 | A4 | The failure of a colour or of the bots shows inside its sheet | AR/components/organisms/LobbyScreen.tsx:270, :302 | `{hasBotsFailed ? failure : null}`, `{hasColourFailed ? failure : null}` | PASS |
| A10 | B1 | Only the two automatic writes keep waiting | BR/lib/queries/game.queries.ts:186, :212 | `networkMode: 'online'` on `useResolveRound` and `useClaimRematchSeat`, and nowhere else in the app | PASS |
| A11 | B2 | The next attempt waits at least one second, and the retries go on | BR/routes/GamePage.tsx:30-33, :79, :96 | `return failure === null ? 0 : WAIT_AFTER_REFUSAL_MS;`, used by both `setTimeout` | PASS |
| A12 | C1 | Signing out says that it failed | BO/components/organisms/SettingsSheet.tsx:94 | `{signOut.isError ? <FailureMessage message={t('account.refusal.unavailable')} /> : null}` | PASS |
| A13 | D1 | Signing out says that it failed, for a runner and an organiser | LL/components/organisms/AccountMenu.tsx:102, LL/routes/AdminPage.tsx:138 | `<Show when={signOut.isError}><ErrorText>{t('registration.error.generic')}</ErrorText>` | PASS |
| A14 | D2 | The race-day screens print the sentence for a missing connection | LL/components/organisms/admin-errors.core.ts:54 | `if (error instanceof TypeError) return buildMessage('self-punch.no-connection');`, reached by the edition, runner and punch selectors | PASS |
| A15 | D3 | Starting, finishing and deleting say that they failed, though the form is removed | LL/lib/queries/editions.ts:170, :208; SetupPanel.tsx:27; AdminPage.tsx:81 | `onFailure(error);` runs from the options of the hook, and the state lives in the parent that stays mounted | PASS |
| A16 | D4 | Following from the sheet says inside the sheet that it failed | LL/components/organisms/FollowSheet.tsx:186 | `<Show when={hasFollowFailed}><ErrorText>{t('follow.failed')}</ErrorText>` | PASS |
| A17 | E1 | The three phase changes say that they failed, on the screen the person is then on | SK/lib/queries/game.queries.ts:149; BiddingScreen.tsx:93; ScoringScreen.tsx:158; ScoresScreen.tsx:120 | `filters: { mutationKey: gameKeys.writes(joinCode) }` read by each of the three screens | PASS |
| A18 | E2 | Choosing another pirate says inside its sheet that it failed | SK/components/organisms/InviteScreen.tsx:82 | `failureCode={isEditedChangedLast ? readRejectionCode(changePlayer.error) : null}` | PASS |
| A19 | Skull King, last bullet | A score typed offline goes back, with the message | SK/lib/queries/game.queries.ts, `useOptimisticGameWrite` | `onSettled` runs `dropPendingEdit(cache, pending)`; ScoringScreen.tsx:158 shows `writeEntry.error` | PASS |
| A20 | F1 | A failure can be read with the focus sheet open | TA/components/organisms/ToastViewport.tsx:53 | `return failureHost === null ? viewport : createPortal(viewport, failureHost);` | PASS |
| A21 | F2 | A task comes back in the field unless something else was typed | TA/components/organisms/TodoQuickAdd.tsx:24-29 | `if (typedSince.text !== '' \|\| typedSince.dueDate !== '') return;` then two `setFieldValue` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <every changed file under apps/>` | exit 0, nothing printed | PASS |
| B02 | Only `as const` and `as unknown`, no `any` | `grep -nwE "any\|as"` on the same files | Words in test titles, and `expect.any(Number)` in one test | PASS |
| B03 | Standards checklist: "a prop set has not grown a family of booleans where one variant string belongs" (05) | read in full | `readonly hasResumeFailed: boolean;` beside `readonly isResuming: boolean;` at AR/components/organisms/GameSheets.tsx:49, two states of one mutation that never hold together. The same pair, `isFollowPending` and `hasFollowFailed`, at LL/components/organisms/FollowSheet.tsx:34-35. Introduced: this branch; Fix size: 2 call sites | FAIL (non-blocking) |
| B04 | Standards checklist, the other bullets | the changed source files read against them | No other finding. No `VOCABULARY.md`, `INVARIANTS.md`, API, domain or database file changed. The two effects of `GamePage.tsx` each name the external system they follow | PASS |
| B05 | Dantotsu front matter | `pnpm exec tsx scripts/quality/check-dantotsu-front-matter.ts` | exit 0, "499 dantotsus carry a complete, resolvable front matter" | PASS |

## C. Tests pass

Each command is `pnpm --filter <workspace> run test:core --changed 3ab955a835e5fdebc70883d6492a1dd71b6b609f --coverage --reporter=verbose`.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/archipel | as above; 22 files, 422 tests, `GameScreen` among them | 0 | PASS |
| C02 | @borso-app/banana-rush | as above; 4 files, 26 tests | 0 | PASS |
| C03 | @borso-app/borsouvertures | as above; 35 files, 179 tests | 0 | PASS |
| C04 | @borso-app/last-loop-lepin | as above; 13 files, 161 tests | 0 | PASS |
| C05 | @borso-app/skull-king | as above; 10 files, 51 tests | 0 | PASS |
| C06 | @borso-app/talos | as above; 35 files, 282 tests | 0 | PASS |
| C07 | @borso-app/mois-des-darons | as above; 19 files, 182 tests | 0 | PASS |
| C08 | all seven | e2e | not run: no api/ or domain/ file changed | PASS |
| C09 | all seven | a sibling test for every `*.utils.ts` | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | O1, refused at once, in each application | `it('fails a write at once while the phone is offline, and never sends it later')` at line 11 of `query-client.setup.test.ts` in AR, BR, BO, LL and SK, `expect(write.state.isPaused).toBe(false)`; `it('is refused at once, and is never sent once the network is back')` at TA/lib/query-client.setup.test.ts:48, `expect(write.state.status).toBe('error')` | PASS |
| D02 | O1, never sent later | AR, BR and TA go back online and count the sends, `expect(send).toHaveBeenCalledOnce()`. **structural:** in BO, LL and SK the test never goes back online. The write has settled with `isPaused` false, and the library resumes paused writes only | PASS |
| D03 | O3, the corrections of Last Loop | (none) `CorrectionPanel.test.tsx` replaces both mutations with `vi.fn()`. The failing case is A03 | FAIL (blocking) |
| D04 | O3, the profile of Archipel | (none) No test in `AccountScreen.test.tsx` retries a refused profile action. The failing case is A04 | FAIL (blocking) |
| D05 | A1, a move with a decision sheet open, until the retry | `it('says above the open decision sheet that the move failed, until it is tried again')` at AR/components/organisms/GameScreen.test.tsx:558; `expect(readNotice()).toBe(failed)` :567, `.toBeNull()` :573 | PASS |
| D06 | A1, an exchange | `it('says that the answer to an exchange failed, and keeps the offer')` :576; `expect(readNotice()).toBe(failed)` :590 | PASS |
| D07 | A2 | `it('says inside its sheet that taking the seat back failed, until it is tried again')` :613; `'[role=dialog] [role=alert]'` `.toBe(failed)` :626 | PASS |
| D08 | A3, by the network and by the server | `it('says that a reaction failed, until another one is tried')` :594 and `it('says that a reaction failed when the server turns it down')` :605; `expect(readNotice()).toBe(failed)` :598, :610 | PASS |
| D09 | A4, the colour | `it('says inside the colour sheet that the colour failed, and on the lobby once the sheet is closed')` at LobbyScreen.test.tsx:296; `'[role=dialog] [role=alert]'` `.toBe(translate('failed'))` | PASS |
| D10 | A4, the bots | `it('says inside the robots sheet that the robots failed, until they are saved again')` :322; the same assertion, then `.toBeNull()` | PASS |
| D11 | B1, the end of a round waits | `it('closes the round once the network is back, when it ended offline')` at BR/routes/game-page-writes.test.tsx:198; `expect(countSent('/resolve')).toBe(0)`, then `.toBe(1)` | PASS |
| D12 | B1, the seat waits | `it('claims the seat at the next table once the network is back')` :210; `expect(countSent('/seat')).toBe(0)`, then `.toBe(1)` | PASS |
| D13 | B2, one second after a refused round, and again | `it('asks again for a round the server refuses to close, one second after each refusal')` :163; one request after 800 ms, two after 300 more, three after the next second | PASS |
| D14 | B2, one second after a refused seat | `it('claims a refused seat again after one second, then opens the next table')` :220; `expect(countSent('/seat')).toBe(1)` after 800 ms, `.toBe(2)` after 400 more | PASS |
| D15 | C1 | `it('says the sign-out failed when the network refuses it, and takes the message away on the next try')` at BO/components/organisms/TopBar.test.tsx:226; `'The server cannot be reached. Try again later.'` :233, `.toBeNull()` :238 | PASS |
| D16 | D1, a runner and an organiser | `it.each` `'tells %s that signing out failed, until the next try'` at LL/offline-writes.test.tsx:161; `expect(await readAlert()).toBe(GENERIC_FAILURE)` | PASS |
| D17 | D2, the edition screens | `it('names a missing connection instead of the text of the browser')` at admin-errors.core.test.ts:52; `key: 'self-punch.no-connection'` | PASS |
| D18 | D2, the punch screens | (none) `selectPunchError` is tested with `new Error('offline')` only, at admin-errors.core.test.ts:133. **Failing case:** a `selectPunchError` that sends a `TypeError` to `common.error-detail` prints « Failed to fetch » on the punch screen, and no assertion on that selector sees it. The code is right today, through the shared `fallbackMessage` | FAIL (non-blocking) |
| D19 | D3, starting | `it('says that the race did not start, on the form that comes back, until the next try')` :176; `expect(await readAlert()).toBe(NO_CONNECTION)` | PASS |
| D20 | D3, deleting | `it('says that the edition was not deleted, on the form that comes back')` :193; same assertion | PASS |
| D21 | D3, finishing | `it('says that the race did not finish, on the prompt that comes back, until the next try')` :209; same assertion | PASS |
| D22 | D4 | `it('says inside the follow sheet that a runner is not followed, until the next try')` :226; `sheet.findByRole('alert')` `.toBe(french.follow.failed)` | PASS |
| D23 | E1, closing a round | `it('says on the scores that the round could not be closed')` at SK/routes/RootPage.test.tsx:36; `expect(readFailure('footer')).toBe(FAILURE)` | PASS |
| D24 | E1, starting to play | `it('says on the bids that the round could not start')` :43; same assertion | PASS |
| D25 | E1, going back to the bids | `it('says on the results that the table could not go back to the bids')` :50; same assertion | PASS |
| D26 | E2 | `it('says inside the sheet that the pirate could not be changed, until it is tried again')` :74; `expect(readFailure('dialog')).toBe(FAILURE)` | PASS |
| D27 | Skull King, a score goes back | `it('puts a score back and says so')` :67; `getAttribute('aria-pressed')).toBe('false')` and `readFailure('footer')).toBe(FAILURE)` | PASS |
| D28 | F1, changing | `it('says inside the sheet that a ticked task was not saved, …')` at TA/components/organisms/FocusTopicSheet.test.tsx:95; `within(getFocusSheet()).findByRole('alert')` contains `FAILURE` | PASS |
| D29 | F1, deleting | `it('says inside the sheet that a task deleted from its menu was not')` :106; same assertion | PASS |
| D30 | F2, the task comes back | `it('gives the task and its due date back')` at TA/components/organisms/TodoQuickAdd.test.tsx:57; `.toEqual(['Appeler le notaire', '2026-12-30'])` | PASS |
| D31 | F2, unless something else was typed | `it('keeps what was typed since')` :62; `.toEqual(['Autre chose', ''])` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None on the server | Does the diff write to a database or keep state per process? | `git diff --name-only <base>...HEAD` limited to services, repositories, controllers, `apps/*/api`, `apps/*/domain`, `infra` and `packages` prints nothing. The module-level `openDialogs` and `dialogListeners` at TA/lib/modal-dialog.adapter.ts:1-2 live in one browser tab and hold no application rule | PASS |

## Blocking findings

- A03 — Last Loop: the failure of a correction or a cancelled punch is never cleared, and still says there is no connection after the retry succeeded.
- A04 — Archipel: the failure of a profile action stays on screen while the action is tried again.
- D03 — No test retries a refused correction in Last Loop.
- D04 — No test retries a refused profile action in Archipel.

## Non-blocking findings

- B03 — Two pairs of booleans, pending and failed, describe one mutation in `GameSheets` and `FollowSheet`.
- D18 — No test gives `selectPunchError` the `TypeError` of a refused `fetch`.

## Notes

- A03 and A04 are in code older than this branch, in files the diff does not touch. They are blocking because O3 covers every application.
- Skull King: `useLatestGameWriteFailure` reads every write of the game, not the phase changes alone. From the code, a pirate change refused on the invitation screen is announced again in the footer of the bids once the person moves on. Is that wanted?
- The diff also carries Mois des darons, which belongs to `docs/features/meta/lessons-from-pr-606`. Its report 0125 failed on A04, D04 and D05. The later commits `0bc749b52` and `3826030b4` touch those points, and `MePage.test.tsx` now has tests for them. I read that code and ran its tests, but this report does not stand in for the second round of that one.

## Verdict: FAIL
