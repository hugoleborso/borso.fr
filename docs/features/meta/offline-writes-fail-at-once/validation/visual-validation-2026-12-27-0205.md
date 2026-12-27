# Visual validation — An action made offline fails at once, and says so (Archipel and Banana Rush)

- Spec: [`../spec/spec.md`](../spec/spec.md)
- App: archipel, at http://localhost:5181/, and banana-rush, at http://localhost:5175/, both built from `3cbee9195`
- Rows checked: O1 to O4 for these two applications, A1 to A4, B1 and B2
- Run at: 2026-12-27T02:40:00Z
- Tooling: agent-browser 0.45.1

Offline means `agent-browser set offline on`: `navigator.onLine` reads `false` and `fetch` rejects with `TypeError: Failed to fetch`. A log placed on `window.fetch` recorded each write, its time and its answer. As a control, the version before the change (`f8802f83f`) was served beside this one. There, two rolls of the dice pressed offline showed no message and left by themselves when the network came back.

## Test data

| Field, list or state | Bound, as the line of code that sets it, pasted with its `path:line` | Values |
|---|---|---|
| Archipel nickname | `export const MAXIMUM_NICKNAME_LENGTH = 24;` at `apps/archipel/domain/game-settings.types.ts:54` | 24 W, 24 M, « Abracadabrantesquementxy », « Jean de la Fontaine Fils », « Zoe » |
| Archipel seats | `export const SEAT_COUNT_BOUNDS = { minimum: 2, maximum: 6 } as const;` at `apps/archipel/domain/game-settings.types.ts:27` | A lobby of 4 with 1 seated, a lobby of 6 full, a table of 4, a table of 6 |
| Archipel group name | `export const MAXIMUM_GROUP_NAME_LENGTH = 40;` at `apps/archipel/domain/group.types.ts:2` | 40 W, « The Builders » |
| Archipel password | `export const MINIMUM_PASSWORD_LENGTH = 10;` at `apps/archipel/domain/account.types.ts:2` | « a long password » |
| Archipel decision sheets | the kinds of `apps/archipel/domain/game-state.types.ts:155-178` and `apps/archipel/domain/cities/cities.types.ts:125` | steal with 5 victims, discard 8, gold, take a progress card (4 cards), choose a progress deck, take cards, give a commodity |
| Archipel table states | none, set in the local database | own turn before and after the roll, an offer received, an own offer accepted, a seat taken over, a finished game |
| Banana Rush nickname | `export const NICKNAME_MAX_LENGTH = 16;` at `apps/banana-rush/domain/monkey.core.ts:14` | 16 W, 16 M, « Abracadabrantesq », « Jean de la Font. », « ⚽ » × 8, « Zo » |
| Banana Rush seats | `export const MAXIMUM_SEATS = 8;` at `apps/banana-rush/domain/game-setup.core.ts:2` | 2, 3 and 8 players |
| Banana Rush round timer | `export const FLASH_ROUND_SECONDS = 5;` at `apps/banana-rush/domain/game-setup.core.ts:9` | 5 s, 60 s, no limit |
| Messages | the locales `fr` and `en` of each application | every message in both languages in Banana Rush, and in Archipel the lobby, steal, reaction, seat and offer. The rest of Archipel in English |

Games and players were created through each application's API. The states no route writes (a pending decision, a seat taken over, a finished game, a round opened later) were set with `psql` on the local database.

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| O1a | O1 | Banana Rush: « An action made offline is refused at once and is never sent later. » | Offline, create, join, start, bid and rematch, then online for 4 s | One `Failed to fetch` per press, and no write added in the 4 s online. The next write is the one of the next press | PASS |
| O1b | O1 | Archipel: the same | Offline, press each action of rows A1 to A4 and O2b, then online for 3 s | No write added in the 3 s online, for any of them | PASS |
| O2a | O2 | Banana Rush: each action shows a message when the network refuses it, where it can be read | Create, join, start, bid, rematch, offline | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0205/O2-br-bid-offline.png`, « Something slipped on a banana peel. » above the screen, in the existing display. Same for `O2-br-create-offline.png`, `O2-br-join-offline.png`, `O2-br-start-offline.png`, `O2-br-rematch-offline.png` | PASS |
| O2b | O2 | Archipel, the actions the spec does not list: quick solo, open the lobby, join, ready, start, leave, rematch, make a group, start a group game, leave a group, sign in, passkey, sign up, forgotten password, new password, save the profile, add a passkey, sign out | Each pressed offline | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0205/O2-ar-en-group-leave-offline.png` and the other `O2-ar-en-*` files. Each shows one `role=alert`, inside the sheet when one is open. For ready and new password, `role=alert` present, read in the page | PASS |
| O3a | O3 | Banana Rush: « The message of an action goes away when the action is tried again. » | Online, press again after each failure | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0205/O3-br-bid-sent.png`, no `role=alert` left | PASS |
| O3b | O3 | Archipel, game, lobby, group, victory, sign-in, sign-up and forgotten password: the same | Online with the answer held 2.5 s, press again, read the page 0.7 s later. In the lobby sheets, read once the answer came | No message of the retried action left | PASS |
| O3c | O3 | Archipel, profile: the same for « Save », « Add a passkey » and « Sign out » | Sign up, go offline, press « Save », go online with the answer held 3 s, press « Save » again, read the page 1 s later. Same for the two others | [O3-en-profile-save-message-stays-during-retry.png](https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/pensive-ptolemy-ardt4u/docs/features/meta/offline-writes-fail-at-once/validation/visual-validation-2026-12-27-0205/O3-en-profile-save-message-stays-during-retry.png), « Something went wrong. Try again. » stays while the button is busy | FAIL |
| O4a | O4 | Archipel: « Nothing else a person sees changes: no layout, no other text. » | The same rows shown by the version before and this one, at 375 × 812 and 1280 × 720: home, seats, account, lobby, colour sheet, bots sheet, table, reactions, steal, seat taken over, victory | Text equal and 0 pixels differing, but for the running clock of the seat sheet (264 and 298 pixels) | PASS |
| O4b | O4 | Banana Rush: the same | Home, create, lobby, playing, final | Text equal and 0 pixels differing, but for the port in the lobby's address (32 and 33 pixels) | PASS |
| A1a | A1 | « A move in the game (`usePlayAction`), an exchange included, says that it failed. » | Offline, roll, end the turn, build a road, buy a card, play a card, offer a trade, accept, refuse and confirm one | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0205/A1-en-roll-offline.png`, `A1-en-road-offline.png`, `A1-en-offer-refuse-offline.png`, « That did not work. Try again. » for each. It leaves by itself within 4.8 s | PASS |
| A1b | A1 | « The notice can be read with a decision sheet open. » | Offline, answer each of the seven decision sheets at the six sizes | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0205/A1-en-steal-offline.png`. The notice ends at 36 px and the highest sheet starts at 38 px (steal, 667 × 375). With insets of 50 and 34 px, measured on steal, it ends at 86 px and the sheet starts at 106 px or lower on the five other sizes. At 667 × 375 it stays readable, over the handle and the title icon of the sheet and above its first button | PASS |
| A2 | A2 | « Taking one's seat back (`useResumeSeat`) says inside its sheet that it failed. » | Seat taken over, offline, press « Take back control » | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0205/A2-en-resume-offline.png`, the alert is inside the dialog. Online, a second press closes the sheet | PASS |
| A3 | A3 | « A reaction (`useSendReaction`) that fails says so. » | Offline, open the reactions, press « Cheers » | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0205/A3-en-reaction-offline.png` | PASS |
| A4a | A4 | « In the lobby, the failure of a colour […] shows inside the sheet it was pressed in. » | Offline, open the colours, press blue | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0205/A4-en-colour-offline.png`, the alert is inside the dialog, and nowhere else | PASS |
| A4b | A4 | The same « of the bots » | Offline, open the bots, press « Save » | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0205/A4-en-bots-offline.png`, the alert is inside the dialog, and nowhere else | PASS |
| B1a | B1 | The end of a round « keeps waiting for the network » | Round of 5 s, offline before its end, wait 8 s, then online | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0205/B1-round-over-offline.png`, « Time is up », no request and no message. Online, one `POST /resolve -> 200` | PASS |
| B1b | B1 | « the seat at the next table » does too | Game finished, guest offline, the host starts a rematch, wait 3 s, then online | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0205/B1-seat-waits-offline.png`, no request and no message. Online, one `POST /seat -> 201` and the page of the next table | PASS |
| B2a | B2 | End of a round: « the next attempt waits at least one second […] The retries go on » | The server's round opened 6 s later than the phone believes, so it answers 409 | Six 409 sent 1,023, 1,033, 1,033, 1,022 and 1,030 ms apart, then `200` 1,035 ms after the last | PASS |
| B2b | B2 | Seat at the next table: the same | The seat made unclaimable, so the server answers 401, then given back | Five 401 sent 1,024, 1,025, 1,020 and 1,025 ms apart, then `201` 1,025 ms after the last | PASS |
| R1 | Reachability | Each screen that lists a record offers a way to create one | Create a game in both applications, make a group from a finished game | A game opened from « Start the game » and « Open the lobby », a group made from « Keep this group » | PASS |
| I1 | Invariant | Banana Rush, no scroll but one list: create, join, lobby of 8, playing with 8, final with 8, each with its message | `scripts/browser/screens.ts` in French and in English | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0205/six-br-fr-playing/375x553.png`, « scrolls nowhere but through one list » on the four sizes that must fit. No part out of reach at 320 × 568 and 667 × 375, and none past the right edge | PASS |
| I2 | Invariant | Archipel, no scroll but one list: seats, join, lobby of 4 and of 6, colour sheet, bots sheet of 4 and of 6, victory, group, profile, each with its message | The same script | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0205/six-ar-en-bots-sheet-full/375x553.png`, nothing reported on the four sizes that must fit. Every control reached on all six, no control or text past the right edge | PASS |
| I3 | Invariant | Archipel table, with the notice: roll, steal, discard, offer, seat sheet | The same six sizes, pressed again at each one because the notice lasts 4 s, and the shots read | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0205/six-ar-en-steal/375x553.png`, no part of a sheet cut on the four sizes that must fit | PASS |
| I4 | Invariant | No unnecessary or long text among the messages the change shows | Read each in both languages | « That did not work. Try again. », « Ça n’a pas marché. Réessaie. », « Something slipped on a banana peel. », « Quelque chose a glissé sur une peau de banane. », two lines at most. Every other text is unchanged (O4a, O4b) | PASS |

## Notes

- **O3c.** On the profile of Archipel, the message of a failed action stays on the screen while the same action is on its way again. « Something went wrong. Try again. » was still there 1 s into the second « Save », with the button greyed, and 1 s into the second « Sign out ». For « Add a passkey » it was there 0.7 s into the retry. It leaves only when the answer comes. The seen cause is in `apps/archipel/site/src/components/organisms/account/ProfilePanel.tsx`: the notice is kept in `latest`, which only `onSuccess` and `onError` write, so a new press does not clear it. The other forms of the account read the error of the request, and theirs goes away at once.
- Not driven: the offers of the rush mode and the play of a progress card. `GameScreen.tsx` passes both to the same `send` as the moves of A1a.
- The two halves of O1 on the code, `networkMode: 'always'` and a test in each application, are for `/technical-validation`.
- The names cut with « … » beside the bananas are ratified by `docs/features/banana-rush/screens-fit/spec/spec.md:54`.
- Question: on a phone, the notice of a failed move lies over the names and the card counts of the opponents, for about 4 s (`https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0205/six-ar-en-roll/375x553.png`). The panels under it stay pressable. Is that the place wanted, or should it lie over the sea at the top of the board?

## Verdict: FAIL
