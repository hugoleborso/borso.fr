# Every Archipel screen fits, with no unnecessary text

## Goal

A player opens any screen of Archipel and sees it whole, on a phone and on a desktop. Only one list of the same elements may scroll, and no sentence explains the interface. The rules are the *Product invariants* of `docs/standards/05-frontend-architecture.md`.

This spec is the smallest change that makes each existing screen conform. It changes no API, no data and no action. It also repairs one defect found on the way: an offer of a Cities game now shows its commodities.

## Measured today

Measured on 2026-12-23 on the local dev server, in French, with six players named with 24 characters, 24 finished games and 13 groups. The measure is `SCROLL_SCAN` of `scripts/hooks/checks/screen-fits.core.ts` with the raw height. Heights are pixels of content over pixels of view. "Fits" means no overflow. 73 screens and states were measured. The 11 below break the scroll rule.

| Screen | 375 x 667 | 1280 x 720 | What overflows |
|---|---|---|---|
| « Réglages », « Règles du jeu » open | 1077 / 667 | 997 / 720 | The page, by seven rule texts. Closed, it ends at 479 |
| « Groupes », create form open | 1335 / 667 | 1335 / 720 | The page: a form above the list of groups |
| One group, « Classement » | 1020 / 667 | 1020 / 720 | The page: the ranking, then « Dernières parties ». The replay button is pushed out |
| One group, « Inviter » open | 1729 / 667 | 1709 / 720 | The page: invitation, members, leave, then the tab |
| Summary of a game, group form open | 676 / 667 | Fits | The page |
| Summary of a game, ten key moments (mocked answer) | 884 / 667 | 884 / 720 | The page: a board of 230 px, then the moments |
| Guest sign-up, with the Google button | 697 / 667 | Fits | The page |
| Sign-up refused, e-mail not sent, without Google | 729 / 667 | 729 / 720 | The page, by the notice |
| Sign-up refused, address taken, with Google | 758 / 667 | 738 / 720 | The same |
| Profile, address not confirmed | 729 / 667 | Fits | The page |
| Profile, one notice, then two | 805, then 890 / 667 | 733, then 818 / 720 | The page, by the stacked notices |
| « Journal » sheet, 200 lines and more | 14211 / 500 | Same cause | The dialog scrolls into blank under the panel |

The two rows of a refused sign-up count once. The scan answers nothing for « Journal ». Its sentences for a screen reader are positioned `absolute` inside a list that is not positioned, so they stretch the dialog instead of the list. The raw height shows it.

One defect was found on the way. In « Groupes », twelve member discs leave 45 px to the name of the group on the phone, which reads « Gro… », and 118 px on the desktop.

## Behaviours

The heights marked "prototype" were measured by changing the live page. The others are inferred, and the implementation measures them again.

In each *Video path* the site is `http://localhost:5181`, the player is the host of the audit data, and `<group>` is the group the fill script writes in `state.json`. The data comes from `make.mjs`, `make2.mjs`, then `clone.mjs`. Each path is filmed at both sizes, before and after, with the same gestures.

1. **The rules open in a text viewer.** In « Réglages », « Règles du jeu » opens a full screen that holds the title, the seven rules and the close button, and nothing else. Only the text scrolls. It carries `data-text-viewer`. The rule texts do not change. `SettingsScreen.test.tsx` reads `settings.rules.title` and `settings.rules.goal`.
   *Video path*: `/settings`, tap « Règles du jeu », scroll the text, close.

2. **A group is created in a sheet.** « Créer un groupe » opens the form in `SheetPanel`, as the end of a game already does. The list of groups stays alone on the page.
   *Video path*: `/groups`, tap « Créer un groupe », try to scroll, close, scroll the list.

3. **« Classement » holds the ranking alone.** The block « Dernières parties » leaves this tab. Its three rows are already the first three of « Parties ». The header, the tabs and the replay button stay in place on both tabs, and only the list between them scrolls.
   *Video path*: `/groups/<group>`, scroll the ranking with the button in view, tap « Parties », scroll.

4. **The members of a group open in a sheet.** « Inviter » opens a sheet with the invitation button, the members and « Quitter le groupe ». Only the list of members scrolls. The sentence « Toute personne qui s’assoit à une partie du groupe le rejoint. » is deleted. `GroupScreen.test.tsx` reads `invite.open`.
   *Video path*: `/groups/<group>`, tap « Inviter », scroll the members, close.

5. **Keeping a group from a summary opens the same sheet.** The form no longer unfolds inside the page.
   *Video path*: `/history/HHA2C`, tap « Créer un groupe avec cette table », try to scroll, close.

6. **The key moments scroll alone.** The board, the winner and the buttons of the summary stay in place. The list of moments takes the height left and scrolls.
   *Video path*: `/history/HHA2C` with the answer of ten moments of `sum.mjs`, scroll the moments.

7. **Sign-up fits with its notices.** Three things leave the sign-up form: the sentence « Tes parties restent sur ce téléphone. Garde-les en te connectant. », the heading « Créer un compte » that repeats the button, and the separator « ou ». The page measures 616 with the Google button (prototype), and about 650 with a notice of two lines (inferred). « Tes parties… » also leaves the guest sign-in. `AccountScreen.test.tsx` and `i18n-names.test.ts` read it.
   *Video path*: `/account` as a guest, tap « Pas de compte ? En créer un », fill an address already taken, tap « Créer le compte », try to scroll.

8. **The profile fits.** The six colours sit on one row of discs of 44 px or more. Their names are no longer drawn and stay for a screen reader, as in the lobby. With tighter gaps the page measures 618 (prototype).
   *Video path*: `/account` signed in, tap a colour, try to scroll.

   The sign-in and the sign-up show one notice at a time too, that of the way tried last. The notice of a Google button that did not load leaves once another way is tried.
9. **The profile shows one notice at a time.** « Profil enregistré », the welcome after sign-up, the added access key and a refusal share one place, and the latest replaces the one before.
   *Video path*: `/account`, tap « Enregistrer », add an access key, try to scroll.

10. **« Journal » stops at its last line.** The list becomes the positioned parent of its screen reader sentences, so the dialog no longer scrolls into blank. The same holds for the lists behaviours 3, 4 and 6 create.
    *Video path*: `/JE88L`, open the menu, open « Journal », swipe the panel down to its end.

11. **A group shows its name.** The row of « Groupes » draws only the discs that fit, with the option `HistoryRow` already uses on the same stack.
    *Video path*: `/groups`, read the names.

12. **The scroll areas say which list they hold.** `CreateRulesScreen`, `CreateSeatsScreen` and `JoinScreen` fit at both sizes and lose their own scroll area. `LobbyScreen`, `LogSheet` and `VictoryScreen` each hold one list, and say so on the line that disables `borso/no-vertical-scroll-container`. `ScreenView` and `SheetPanel` keep theirs for phones shorter than 667 px, with that reason on the line. `.oxlintrc.json` then lists none of the eight files.
    *Video path*: `/new`, try to scroll, tap « Sièges », add seats up to six, try to scroll.

13. **No text passes 80 characters outside the viewer.** The texts of the table are shortened, and the two empty states under it.

| Key | French | English |
|---|---|---|
| `cities:progress.help.forced-exchange` | Échange une ressource par joueur, la plus nombreuse, contre une marchandise. | Trades one resource per player, the most plentiful, for one commodity. |
| `cities:progress.help.take-from-leader` | Regarde la main d’un joueur qui a plus de points et prends-lui 2 cartes. | Look at the hand of a player with more points and take 2 cards. |
| `cities:progress.help.place-merchant` | Pose le marchand près de toi : 1 point, et sa ressource à 2 contre 1. | Puts the merchant near you: 1 point, and its resource at 2 for 1. |
| `cities:progress.help.resource-levy` | Chaque autre joueur te donne une carte de la ressource choisie. | Each other player gives you one card of the chosen resource. |
| `cities:progress.help.commodity-levy` | Chaque autre joueur te donne une carte de la marchandise choisie. | Each other player gives you one card of the chosen commodity. |
| `cities:progress.help.desert-defender` | Un joueur choisi retire un chevalier. Tu en poses un du même niveau. | A chosen player removes a knight. You place one of the same level. |
| `cities:progress.help.remove-road` | Retire une route en bout de chaîne, ou déplace une des tiennes. | Removes a road at the end of a chain, or moves one of yours. |
| `cities:progress.help.displace-defender` | Chasse un chevalier adverse de ton réseau. Son joueur le replace. | Chases an opponent’s knight off your network. Its player moves it. |
| `cities:progress.help.sabotage` | Qui a au moins autant de points que toi défausse la moitié de sa main. | Players with at least as many points as you discard half of their hand. |
| `game:development.help.knight` | Déplace le Voleur, vole une carte et compte pour la plus grande armée. | Moves the Robber, steals a card and counts toward the largest army. |
| `game:development.help.monopoly` | Prend à tous les autres leurs cartes d’une ressource de ton choix. | Takes every card of one resource of your choice from the others. |
| `groups:list.emptyWithoutSession` | Aucun groupe. « Garder ce groupe » en crée un en fin de partie. | No groups yet. “Keep this group” makes one at the end of a game. |
| `groups:refused.howToJoin` | Demande à un membre le lien d’une partie du groupe. | Ask a member for the link of a group game. |
| `groups:list.empty` | Aucun groupe. | No groups yet. |
| `history:empty` | Aucune partie. | No games yet. |

`card-help.test.ts`, `DevelopmentCardSheet.test.tsx`, `ProgressCardSheet.test.tsx` and `GroupsScreen.test.tsx` read the others through their keys.
    *Video path*: `/groups` as a guest, then `/SSALL`, open « Cartes progrès », read a card.

14. **Every button is round or pill-shaped inside a brass rim, and every text is readable.** The two large tiles of the home screen keep rounded corners instead. A disabled button is flat and has no rim. An icon sits in a round ivory button and a label in an ivory pill. The main action is green and a destructive one is red. A chosen option is filled with brass. A tile, a row and a panel are rounded and carry a brass rim only when chosen. A field is rounded too and shows a mark when focused. No button keeps a square corner, and the board keeps one frame. The titles, the codes, the points, the seconds of a turn in « Nouvelle partie » and the number tokens are in Fraunces, and every other text is in Figtree, whose figures share one width. Points without a coin, in a column or on a chart line, stay in Figtree for that reason. A label reads at 4.5 to 1 or more on its button, enabled or disabled, and the rim of a chosen option at 3 to 1 or more. A chosen card has a dark rim, which shows on the wood of the table and on a sheet. The pile of progress cards is disabled when it is empty, because it would open an empty sheet. A chosen colour shows a ring and a check. « Continuer avec Google » is Google's white pill, in the language of the app, with « Clé d’accès » at the same height, width and centre. A change of language in « Réglages » changes that button the next time « Compte » opens. No text runs into the curved end of its field. No screen gains a scroll or a cut title, in French and in English. `CREDITS.md` names the two fonts, and « Réglages » does not, because their licence asks for no line in the app. `brass-rimmed-look.test.ts`, `raised-button.variants.test.ts`, `GameBottomRow.test.tsx`, `CreateRulesScreen.test.tsx`, `HomeScreen.test.tsx`, `screen-title.core.test.ts`, `StealSheet.test.tsx`, `ProgressCardSheet.test.tsx`, `GroupRow.test.tsx`, `AccountField.test.tsx`, `AccountScreen.test.tsx`, `GoogleButton.test.tsx` and `google-identity.adapter.test.ts` hold it.
    *Video path*: `/account` as a guest, `/settings`, tap « Langue », open « Compte », back, tap « Langue » again. Then `/account` signed in, tap a colour. Then `/new`, tap « Rush », tap « Sièges », tap a robot level. Then `/JE88L`, open « Journal », tap a filter, close.

## Product choices

- **The rules open on their own screen.** You read them in one go and come back with one tap. Rejected: shortening them until they fit under the settings. Seven rules in 188 px would no longer explain the game.
- **« Dernières parties » leaves the ranking.** You see your recent games one tap away, in « Parties ». Rejected: a third tab, which would show three rows the second one already shows.
- **The members move to a sheet.** You see who is in the group after a tap on « Inviter », as today, and the ranking no longer slides down. Rejected: a tab « Membres ». It would leave three narrow tabs at 375 px.
- **The colour names are no longer written on the profile.** You choose a colour by its disc, as in the lobby. Rejected: moving the colours to a sheet, one tap further for the same six discs.
- **One notice at a time on the profile.** After « Enregistrer » you see « Profil enregistré » where the welcome was. Rejected: stacking them, which pushes the buttons out of the screen.
- **« Tes parties restent sur ce téléphone… » disappears.** A guest no longer reads why to sign in. The buttons still offer it. Rejected: keeping it on sign-in only, where it is as unnecessary.
- **The card texts drop their exceptions.** You no longer read « s’il en a » or « si tu peux ». The game applies them. Rejected: a viewer for a card text of two lines.

- **The buttons are ivory with a brass rim, in Fraunces and Figtree.** You see round and pill-shaped buttons on every screen, and Google's white pill beside them. Rejected: « Jetons de bois », brown wooden buttons that weigh as much as the main green one, beside a black Google button. Rejected: « Galets », soft rectangles without a rim, whose shape is not Google's pill.

## Out of scope

These screens conform and do not change, apart from the texts of behaviour 13 and the cut names below.

The title of a group beside its button takes one line up to 13 characters, two smaller lines up to 28 and three small lines past that. A title too wide for its size takes the next smaller one, down to four lines. A title that still needs one more line makes the header taller, and the list under it shorter, so no sign it holds can cut it. Once a counter-offer arrives, one's own offer is written on one line, so the board keeps its room above the counters. A counter-offer with more than four kinds on one side puts its two sides one above the other, so an answer never passes four lines of cards. An answer reads like one's own offer: what one receives comes first, after a green arrow, and what one gives second, after a red one. A name too long for its line wraps and is never cut, « Voler une carte » writes every name at 12 px when three cards share a row and at 14 px otherwise. A word wider than its card breaks there, and the fact beside it (points, « t’invite », what happened) stays whole. This reaches the ranking, the end of a game, the summary, the invitation, the log of the replay, « Journal », « Voler une carte », the lobby, the card of a seat, the members of a group and the account. The row of seats and a received offer write the whole name. The answers to an offer write it on two lines of 11 px at least, and on one more rather than cut it. The one-line log cuts a name only when its line is full ([lagoon-look](../../lagoon-look/spec/spec.md), which replaced the ten letters of the first version). Every sheet dims the whole screen, and on a desktop it keeps the width of the page under it. The rules open as a modal dialog, which keeps the keyboard inside and gives the focus back on closing.

- Home, with and without a game to resume, the join sheet, the creation of a game (classic, Rush, seats), and the lobby in every state with its sheets.
- The board in classic, Cities and Rush, for a player, a waiting player and a spectator. Its sheets reach 472 px of the 567 they may take.
- The end of a game with its group sheet, « Historique », which scrolls one list, the statistics and the replay.
- Sign-in, forgotten password, new password, a missing game and an unknown page.

Three states were not reached. The two sheets that choose a progress card to discard or to take did not open on the edited games. They use the component of the reward sheet, which measures 208 of 567. The real Google button was replaced by its placeholder. A profile with a passkey needs a device.

Some targets are under 44 px and were not asked for: the robot disc of the lobby (40 x 40), the text fields (40 high), the Cities track buttons (36 high), and the hand in Cities (cards 37 wide).

## Questions

None. Behaviours 3 to 9 move data or say it once, and remove no action.
