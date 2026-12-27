# Technical validation — Friction inventory of PR #606

- Spec: [`../inventory.md`](../inventory.md), and through its row 01 [`offline-writes-fail-at-once`](../../offline-writes-fail-at-once/spec/spec.md)
- Plan: none (kaizen sweep)
- Branch: claude/pensive-ptolemy-ardt4u
- Base: c21544896464afeabe0866aa670ae40bf7c601e2
- Run at: 2026-12-27T02:12:32Z
- Round: 2
- Reviewed: 3cbee9195260105b5e6d4f046810cbb5954ad5fa
- Touched workspaces: `@borso-app/mois-des-darons`, `@borso-app/archipel`, `@borso-app/banana-rush`, `@borso-app/borsouvertures`, `@borso-app/last-loop-lepin`, `@borso-app/skull-king`, `@borso-app/talos` (sites only), `docs/`, `CLAUDE.md`

This round reads only `c2154489..3cbee919`. The other rows stand in `technical-validation-2026-12-27-0125.md`. The fix commits carry new scope, the same change rolled out to six more applications, so categories A and D are walked for the files round 1 never read, against the behaviours O1 to F2 of the offline spec. No commit message dismisses a round-1 finding.

3 claims routed to /visual-validation, each with a D row; their rendering is out of scope for this report.

The probes named below were temporary tests or source edits, removed after each run.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | O1 | Every mutation has `networkMode: 'always'`, in the six applications | `apps/*/site/src/lib/query-client.setup.ts` | `mutations: { retry: 0, networkMode: 'always' }` in Archipel :12, Banana Rush :8, Borsouvertures :7, Skull King :8, Talos :33, and `mutations: { networkMode: 'always' }` in Last Loop :17. The only overrides are the two of B1 | PASS |
| A02 | A1 | A move or an exchange says that it failed, readable over a sheet | `apps/archipel/site/src/lib/game-send.hook.ts:19`, `components/organisms/GameScreenSheets.tsx:90` | `usePlayAction(code, token, failure.show)`; `{failure.isShown ? <FailedSendNotice /> : null}`. The notice is `z-40`, the sheet `z-30`. Exchanges go through the same `send` | PASS |
| A03 | A2 | Taking the seat back says inside its sheet that it failed | `apps/archipel/site/src/components/organisms/GameSheets.tsx:179` | `{props.hasResumeFailed ? (<p role="alert" …>` | PASS |
| A04 | A3 | A failed reaction says so, and the `.catch` is gone | `apps/archipel/site/src/lib/queries/game.queries.ts` (`useSendReaction`) | `await refuseUnlessAccepted(response);` and `onError`, with no `.catch` left | PASS |
| A05 | A4 | The failure of a colour or of the bots shows in its own sheet | `apps/archipel/site/src/components/organisms/LobbyScreen.tsx` | `{hasBotsFailed ? failure : null}` and `{hasColourFailed ? failure : null}`, each inside its `SheetPanel` | PASS |
| A06 | B1 | The two automatic writes keep waiting for the network, alone | `apps/banana-rush/site/src/lib/queries/game.queries.ts:186`, `:212` | `networkMode: 'online'` twice, and nowhere else in the six sites | PASS |
| A07 | B2 | A refused automatic write waits at least one second, and goes on | `apps/banana-rush/site/src/routes/GamePage.tsx:30-33`, `:79`, `:96` | `WAIT_AFTER_REFUSAL_MS = 1_000`; `setTimeout(closeRound, readWaitAfter(closingFailure))`. A changed `mutationKey` resets the observer, read in the installed `mutationObserver.ts` | PASS |
| A08 | C1 | Signing out says that it failed | `apps/borsouvertures/site/src/components/organisms/SettingsSheet.tsx:94` | `{signOut.isError ? <FailureMessage message={t('account.refusal.unavailable')} /> : null}` | PASS |
| A09 | D1 | Signing out says that it failed, runner and organiser | `apps/last-loop-lepin/site/src/components/organisms/AccountMenu.tsx:102`, `routes/AdminPage.tsx:138` | `<Show when={signOut.isError}>` then `<ErrorText>{t('registration.error.generic')}</ErrorText>` | PASS |
| A10 | D2 | The race-day screens print the existing sentence for a missing connection | `apps/last-loop-lepin/site/src/components/organisms/admin-errors.core.ts:54` | `if (error instanceof TypeError) return buildMessage('self-punch.no-connection');`, in the fallback that the edition, runner and punch errors all end in | PASS |
| A11 | D3, O2 | "Starting a race … say that they failed, though the optimistic write removes the form that was pressed"; the message shows "on the screen that replaced theirs when theirs is gone" | `apps/last-loop-lepin/site/src/components/organisms/SetupPanel.tsx:27` | `const [failure, setFailure] = useState<AdminErrorMessage \| null>(null);` lives in the panel of one tab. **Failing case:** on a slow line the organiser opens the setup tab and starts the race. The screen shows it live at once, so they open the punch tab. The network then refuses the start. The race goes back to `setup` and **nothing says so**, neither on the punch tab nor after returning to the setup tab. Reproduced by two probes: `expected 'SILENT' to be 'Pas de connexion. Réessaie.'`. A deletion holds its failure in the same state. The failure of a finish does survive a change of tab, because `AdminPage.tsx:81` holds it | FAIL (blocking) |
| A12 | D3 | Finishing a race and deleting an edition say that they failed, when the organiser stays on the tab | `AdminPage.tsx:146`, `SetupPanel.tsx`, `lib/queries/editions.ts` | `onFailure(error);` runs in the hook's `onError`, after the rollback, so it outlives the form | PASS |
| A13 | O3 | The message of a finish goes away when the finish is tried again | `apps/last-loop-lepin/site/src/routes/AdminPage.tsx:81` | **Failing case:** the finish fails from the prompt. The organiser finishes the race from the card of the setup tab, which clears its own `failure` and not `finishFailure`. They reopen it: the prompt returns with « Pas de connexion. Réessaie. », though the finish had worked. A probe that wrote `finished` then `live` in the cache reproduced the old message | FAIL (non-blocking) |
| A14 | D4 | A failed follow says so inside the sheet | `apps/last-loop-lepin/site/src/components/organisms/FollowSheet.tsx:186` | `<Show when={hasFollowFailed}>` inside the `dialog` | PASS |
| A15 | E1 | Closing a round, starting to play and going back to the bids say that they failed, on the screen then shown | `apps/skull-king/site/src/lib/queries/game.queries.ts:149-154` | `failures.at(-1) ?? null` over the writes of the game, read by the bidding, scoring and scores screens | PASS |
| A16 | E2 | Choosing another pirate says inside its sheet that it failed | `apps/skull-king/site/src/components/organisms/InviteScreen.tsx`, `PirateSheet.tsx` | `failureCode={isEditedChangedLast ? readRejectionCode(changePlayer.error) : null}`, rendered through the sheet's `notice` | PASS |
| A17 | F1 | Changing or deleting a task from the focus sheet says that it failed, inside it | `apps/talos/site/src/components/organisms/ToastViewport.tsx:30`, `:53` | `isFailureToast(toast) ? dialogMakingPageInert : null` then `createPortal(viewport, failureHost)`. The three dialogs of the site all open through `openAsModalDialog` | PASS |
| A18 | F2 | A task that could not be saved comes back in the field, unless something was typed since | `apps/talos/site/src/components/organisms/TodoQuickAdd.tsx:24` | `if (typedSince.text !== '' \|\| typedSince.dueDate !== '') return;` before the two `setFieldValue` | PASS |
| A19 | *Behaviours by application* | "An action not listed already shows its message" | every hook holding a `useMutation` in the six sites | Each hook was listed with its callers. Each caller reads `error` or `isError`, passes `onError`, or catches, and each Talos hook that does not calls `toasts.fail`, but for the two passkey hooks whose `AuthPanel` shows the failure | PASS |
| A20 | Rows 01, 17, 18, 19 | The inventory and the dantotsu say what was done | `docs/dantotsus/the-proposal-that-left-after-its-author-gave-it-up.md`, `CLAUDE.md:83` | "Every brief asks for short commands, one or two reads per Bash call." Rows 17 and 18 each say "with a test that fails without it", checked under R01 and D02 | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A04, a list read in flight reopened the question | `0bc749b52` apps/mois-des-darons/site/src/lib/queries/assistant-grants.queries.ts:48, `await queryClient.cancelQueries({ queryKey: assistantGrantsKeys.all });`. With that line removed, `it('leaves the question closed when a list read before the disconnection answers after it')` at `MePage.test.tsx:263` fails | PASS |
| R02 | D04, no test that the question closes | `0bc749b52` `MePage.test.tsx:227`, `expect(screen.queryByRole('dialog')).toBeNull();`. With `leaving` read from a copy that outlives the disconnection, it fails | PASS |
| R03 | D05, no test that a late answer leaves the other question | `0bc749b52` `MePage.test.tsx:236`, `expect(screen.getByRole('dialog', { name: 'Déconnecter Raycast ?' })).toBeTruthy();`. With the component and the queries put back to the base, it fails | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <every application file changed since the reviewed SHA>` | exit 0, nothing printed | PASS |
| B02 | Only `as const` and `as unknown`, no `any` | grep on the added lines | Only `as const`, `expect.any(Number)` and words in test titles | PASS |
| B03 | Standards checklist | The changed source was read against every `reviewer` bullet, for the files round 1 never read, with the blueprints `atom-plain`, `hook-stateful-helper`, `organism-query-owning` and `ref-callback-browser-api` | No finding beyond A11 and A13. No `VOCABULARY.md`, `INVARIANTS.md` or catalogue changed | PASS |
| B04 | Dantotsu front matter | `pnpm exec tsx scripts/quality/check-dantotsu-front-matter.ts` | exit 0, "499 dantotsus carry a complete, resolvable front matter" | PASS |

## C. Tests pass

Each command is `pnpm --filter <pkg> run test:core --changed c21544896464afeabe0866aa670ae40bf7c601e2 --coverage --reporter=verbose`.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/mois-des-darons | as above | 0; 4 files, 44 tests, `MePage` among them | PASS |
| C02 | @borso-app/archipel | as above | 0; 22 files, 422 tests, `GameScreen`, `LobbyScreen`, `failed-send.hook`, `game-send.hook` and `query-client.setup` among them | PASS |
| C03 | @borso-app/banana-rush | as above | 0; 4 files, 26 tests, `game-page-writes` and `query-client.setup` among them | PASS |
| C04 | @borso-app/borsouvertures | as above | 0; 35 files, 179 tests, `TopBar`, `OpeningTrainerPage.turn` and `query-client.setup` among them | PASS |
| C05 | @borso-app/last-loop-lepin | as above | 0; 13 files, 161 tests, `offline-writes`, `admin-errors.core` and `query-client.setup` among them | PASS |
| C06 | @borso-app/skull-king | as above | 0; 10 files, 51 tests, `RootPage`, `small-window` and `query-client.setup` among them | PASS |
| C07 | @borso-app/talos | as above | 0; 35 files, 282 tests, `FocusTopicSheet`, `TodoQuickAdd`, `AuthPanel`, `toast.hook`, `modal-dialog.adapter` and `query-client.setup` among them | PASS |
| C08 | the seven | e2e | not run: no api/ or domain/ file changed | PASS |
| C09 | the seven | A sibling test for every `*.utils.ts` | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | O1: refused at once and never sent later, in each application | `query-client.setup.test.ts` of each site, after `onlineManager.setOnline(false)`. Archipel :19, Banana Rush :25 and Talos :61 count the sends once the network is back. Borsouvertures, Last Loop and Skull King :17 assert `expect(write.state.isPaused).toBe(false)` on a write already rejected, and only a paused write is resumed | PASS |
| D02 | Item 4 of *What a member can check*: an assistant disconnected elsewhere leaves the list, and the question closes | `it('takes away an assistant that was already disconnected elsewhere')` at `apps/mois-des-darons/site/src/routes/MePage.test.tsx:253`; `Aucun assistant connecté`, then no `dialog`. Fails with the `invalidateQueries` removed | PASS |
| D03 | A1: a move, with a decision sheet open, until the next try | `it('says above the open decision sheet that the move failed, until it is tried again')` at `apps/archipel/site/src/components/organisms/GameScreen.test.tsx:558`; `expect(readNotice()).toBe(failed)` :567, `.toBeNull()` :573 | PASS |
| D04 | A1: an exchange | `it('says that the answer to an exchange failed, and keeps the offer')` :576; `expect(readNotice()).toBe(failed)` :590 | PASS |
| D05 | A2: the seat, inside its sheet | `it('says inside its sheet that taking the seat back failed, until it is tried again')` :613; `'[role=dialog] [role=alert]'` :626 | PASS |
| D06 | A3: a reaction, by the network and by the server | :594 and :605; `expect(readNotice()).toBe(failed)` :598, :610 | PASS |
| D07 | A4: the colour and the bots, each in its sheet | `LobbyScreen.test.tsx:296`, `:322`, `:343`; `expect(document.querySelector('[role=dialog] [role=alert]')?.textContent)` :314, :334, and `.toBeNull()` in the other sheet :357 | PASS |
| D08 | B1: the end of a round and the next seat wait for the network | `apps/banana-rush/site/src/routes/game-page-writes.test.tsx:198`, `:210`; `toBe(0)` offline, then `toBe(1)` | PASS |
| D09 | B2: one second between two tries, for both writes, and the tries go on | `:163` and `:220`; `expect(countSent('/resolve')).toBe(1)` after 900 ms :168, `toBe(2)` :170, `toBe(3)` :174; `/seat` :223, :232 | PASS |
| D10 | C1 and O3: signing out | `apps/borsouvertures/site/src/components/organisms/TopBar.test.tsx:226`; the sentence :233, gone on the next try :238 | PASS |
| D11 | D1 and O3: signing out, runner and organiser | `apps/last-loop-lepin/site/src/offline-writes.test.tsx:161`; `expect(await readAlert()).toBe(GENERIC_FAILURE)` :170 | PASS |
| D12 | D2: the sentence instead of « Failed to fetch » | `it('names a missing connection instead of the text of the browser')` at `admin-errors.core.test.ts:52`; `key: 'self-punch.no-connection'` :55 | PASS |
| D13 | D3: start, delete and finish, staying on the tab | `offline-writes.test.tsx:176`, `:193`, `:209`; `expect(await readAlert()).toBe(NO_CONNECTION)` :188, :206, :221 | PASS |
| D14 | D3 and O2: a start that fails once the organiser has left the setup tab | (none) The three tests above all stay on the tab they pressed in. The case is A11 | FAIL (blocking) |
| D15 | D4: a follow, inside the sheet | `:226`; `expect((await sheet.findByRole('alert')).textContent).toBe(french.follow.failed)` :234 | PASS |
| D16 | E1: closing, starting to play, going back to the bids, until the next try | `apps/skull-king/site/src/routes/RootPage.test.tsx:36`, `:43`, `:50`, `:57`; `expect(readFailure('footer')).toBe(FAILURE)` :40, :47, :54, and `.toBeNull()` :64 | PASS |
| D17 | E2: the pirate, inside its sheet | `:74`, `:85`; `expect(readFailure('dialog')).toBe(FAILURE)` :79 | PASS |
| D18 | A score typed offline goes back, with the message | `:67`; `aria-pressed` back to `'false'` :70, the message :71 | PASS |
| D19 | F1: changing and deleting from the focus sheet | `apps/talos/site/src/components/organisms/FocusTopicSheet.test.tsx:95`, `:106`; `within(getFocusSheet()).findByRole('alert')`, then `toContain(FAILURE)` :99, :115 | PASS |
| D20 | F2: the task comes back, unless something was typed | `TodoQuickAdd.test.tsx:57`, `:62`, `:69`; `toEqual(['Appeler le notaire', '2026-12-30'])` :59, `toEqual(['Autre chose', ''])` :66 | PASS |
| D21 | O3 in Talos: the failure leaves when an action starts | `query-client.setup.test.ts`, `it('goes away as soon as an action is tried again, before its answer')`; `toHaveBeenCalledExactlyOnceWith(null)` | PASS |
| D22 | O2: the notice of Archipel can be read above an open sheet | the browser draws it | routed to /visual-validation |
| D23 | O2: the message of Talos and of Skull King can be read in its sheet, at the top of a phone | the browser draws it | routed to /visual-validation |
| D24 | O4: no other layout moves | the browser draws it | routed to /visual-validation |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None on the server | Does the diff write to a database or keep state per process? | `git diff --name-only <reviewed-sha>..HEAD` over `apps/*/api`, `apps/*/domain`, `*.service.ts`, `*.repository.ts`, `infra` and `packages` prints nothing. The module-level state added is `const openDialogs = new Set<HTMLDialogElement>()` and `const dialogListeners = new Set<() => void>()` in `apps/talos/site/src/lib/modal-dialog.adapter.ts`, which belongs to one browser page | PASS |

## Blocking findings

- A11 — In Last Loop, a race start refused after the organiser has left the setup tab goes back to `setup` with no message anywhere. `AdminPage` already holds the failure of a finish, and `SetupPanel` holds this one.
- D14 — No test covers a start that fails once its tab is left.

## Non-blocking findings

- A13 — In Last Loop, an old failure of the finish prompt comes back after the race was finished from the setup tab and reopened.

## Notes

- Should a sign-out say that it failed once its place was closed? In Borsouvertures the message lives in the general section of the settings sheet, and in Last Loop in the account menu. Read in the code, not run: closing either before the refusal loses the message. The application still shows the person signed in, so this was not graded.
- Should two tasks typed one after the other in Talos both come back? When both are refused, the first returns to the field and the second finds it full, so the second is lost. The spec's "as long as nothing else was typed" can be read as allowing it.
- In Skull King the bids, results and scores show the last failed write of the game, whatever it was. A pirate refused on the invitation is still announced on the bids after `Manche 9`. It follows O2, and lasts until the next write.
- `TypeError` stands for a missing connection in Last Loop. A programming error of that type raised inside a write would show the same sentence.

## Verdict: FAIL
