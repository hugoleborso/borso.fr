# Every screen fits in Safari on a small phone

## Goal

Someone who opens a link to any application in Safari, on the smallest supported phone, sees the whole screen without scrolling. The operator asked for it for Mois des darons on 2026-12-24 and for every application on 2026-12-25. The change is the smallest one that gets there.

The operator then named six screens for every application, in another pull request (2026-12-25). `docs/standards/05-frontend-architecture.md` holds them. The smallest one that must fit is 375 by 553. This work was drawn at 375 by 540, 13 pixels stricter, so both sizes hold.

## Behaviours

1. On the four screens the standard marks *fits*, and at 375 by 540, no page, sheet, dialog or form scrolls, down or sideways. One list of the same elements and a long text opened on purpose in its viewer still may, as the standard says.
2. A list that scrolls shows at least two whole rows at 375 by 540, or all its rows when it has fewer. One whole row is enough when a row is taller than half the list. When the list is of cards that each hold rows, such as a setlist and its songs, the rows inside count. A row taller than the whole list, such as a challenge of the 12 travaux with its photos, starts whole at its title.
3. Nothing visible or doable at 375 by 667 disappears at 375 by 540, but for what a row below says, and nothing is cut or covered. Decoration, spacing and the size of titles give the room. The trade tray of Archipel lies over the top of the board, as it does at 375 by 667, and covers no more of it than before this change.
4. Every button and link stays at least 44 pixels high, or keeps the size it has at 375 by 667 when that is smaller. The board of Borsouvertures keeps one size from screen to screen, the one PR #589 gave it, and a piece is as large as its square. No text is under 11 pixels.
5. A screen looks the same as before at 375 by 667 and at 1280 by 720, unless a row below says otherwise.
6. The concert ticket of Pragma's public landing is unchanged.
7. At 320 by 568 and at 667 by 375, every control and every text can be reached, by scrolling the page when needed.

## Measured before, and what gives the room

Heights are the page's own, in pixels, in Chromium at 375 wide. A page over 540 scrolled.

| Application | Before | What gives the room |
| --- | --- | --- |
| Archipel | the trade tray covered the button that ends the turn | A smaller board under 667 high, one row of opponents with 5 or 6 players, names cut sooner in a replay. A port sign moves when it covers a number |
| Banana Rush | bidding 577 to 667, create 554 to 628, ranking 570 to 638 | Tighter cards. Texts of 8 and 10 px become 11 px at every size |
| Skull King | sheets of 560 in 485, one player cut in the results | Ability cards beside the bonuses, card pictures of 53 px in place of 61 |
| Borsouvertures | training 569 to 621, import 565 to 639, credits 555 to 657 at 553 high, once PR #589 had fitted Coach | Spacing, and the title beside the tabs on the games. The list of games goes from no whole row to two |
| borso-fr | the year of the 12 travaux 594, Mondrian 660, the page for the girls 592 | Spacing and the painting's size |
| Last Loop Lépin | the keypad, sign-up and organiser forms | Gaps that shrink only when the column is full, a tighter header and ticker |
| Mois des darons | the countdown 791 with eight members | The goals scroll alone, the poster gives up to 23 px |
| Pragma | the member home 541 to 579, other pages 586 to 595 with the install banner or the listening strip | Spacing and the size of titles. The one list of the home, the line-up, the order, the setlist tab and the gear screens scrolls alone |
| Talos | the offline settings, and one whole row in the lists of the day | Spacing, and a map that draws fewer neighbours |

Changes a reader sees at 375 by 667 or 1280 by 720:

- Last Loop Lépin: the steps of "M'alerter", and a new password for a runner, open in a sheet. In the archives, the year and the date share a line and the buttons join the card, so an edition is whole, and on a phone the title of the page is 24 px in place of 32. On the page that joins a team, the gaps shrink before the list of places does, so the fourth place is whole at 1280 by 720. On a phone the birth date calendar sits at the bottom of the window. The runner discs of the elevation chart are 24 px, and its altitudes 11 px at every size, where they followed the width of the chart. They stand on the left of the chart when it leaves room there, so the curve never runs into them. The labels of 10 px are 11 px. Four screens cut at 667 are whole. The home page no longer says that no edition is announced before the server has answered.
- Mois des darons: the goals scroll in their own list before January, and at 1280 by 720 the poster is about 328 px high in place of 432.
- Banana Rush: whole rows at the bottom of a list.
- Skull King and Banana Rush: no text under 11 px.
- Skull King: in the results of a round, the ability cards stand beside the bonuses, so a player's result is whole beside an error message. The six bonus cards are 44 px wide in place of 48 to leave them the room.
- Talos: labels of the tabs and of the map at 11 px. A long offline settings page fits. The subjects of the week are tighter offline or after a failed load, so two show whole.
- Borsouvertures: the Wikipedia text of the credits is shorter and holds in two lines, and the label of the evaluation bar is 11 px in place of 9. In a game, the name of the opening and the line under it sit together, a little higher above the buttons. PR #589 owns the new look of its screens.
- Pragma: a name past 48 characters is cut in a list and keeps its full text as a title. The quick sign-in button of the login page says "Connexion rapide", because its longer label left the button at 375. On the home, the line-up, the order, the setlist tab of a session, and on a phone the gear and channel lists, the header stays and the list alone scrolls. At 1280 by 720 the stage of the gear screen is whole, and what fills a page stops 20 px above the buttons at its foot, so the notes and the chords of a song are 24 px shorter. A name past 48 characters is cut in a list on a computer too. The title of a page past 48 characters takes two lines on a phone and keeps its full text as a title. On a phone, a notice of the setlist page takes the place of the number of songs and of the button of the songs missing from Spotify, for the time it shows, 5 seconds for an export and 2 for a copied order. The offer to install the application waits while the phone is offline. The count of the songs missing from Spotify shows on the "Morceaux" tab only. On a phone, scrolling the line-up folds its header down to the title, on one line, and the tabs, and the back link, the number of songs and the vote come back once the list is at its top (operator, 2026-12-26). Choosing another tab brings them back too, and tapping the tab already chosen changes nothing. A line-up too short to stay scrolled once the header has folded never folds it. A phone on its side, turned with a folded header or not, keeps its header whole, and the header leaves the screen with the page. Under a banner on a low phone, a song with source tracks shows its back arrow beside a smaller cover, without the name of the page it leads to. An unknown address leads home. The buttons over the stage are light on dark, and the pressed ones dark on light.
- borso-fr: the closed settings of Mondrian no longer take the keyboard focus.

## Out of scope

- A phone with its keyboard open.
- The time axis of a sketch in Pragma, which scrolls sideways along the time, as `docs/features/meta/refused-writes/spec/spec.md` says.
- The insets of a notch at 375 by 553. The phone of that size has none.
