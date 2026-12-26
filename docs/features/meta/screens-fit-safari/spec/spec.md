# Every screen fits in Safari on a small phone

## Goal

Someone who opens a link to any application in Safari, on the smallest supported phone, sees the whole screen without scrolling. The operator asked for it for Mois des darons on 2026-12-24 and for every application on 2026-12-25. The change is the smallest one that gets there.

The operator then named six screens for every application, in another pull request (2026-12-25). `docs/standards/05-frontend-architecture.md` holds them. The smallest one that must fit is 375 by 553. This work was drawn at 375 by 540, 13 pixels stricter, so both sizes hold.

## Behaviours

1. On the four screens the standard marks *fits*, and at 375 by 540, no page, sheet, dialog or form scrolls, down or sideways. One list of the same elements and a long text opened on purpose in its viewer still may, as the standard says.
2. A list that scrolls shows at least two whole rows at 375 by 540, or all its rows when it has fewer. One whole row is enough when a row is taller than half the list. When the list is of cards that each hold rows, such as a setlist and its songs, the rows inside count.
3. Nothing visible or doable at 375 by 667 disappears at 375 by 540, and nothing is cut or covered. Decoration, spacing and the size of titles give the room.
4. Every button and link stays at least 44 pixels high, or keeps the size it has at 375 by 667 when that is smaller. No text is under 11 pixels.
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
| Borsouvertures | Coach 572 to 614, training 569 to 621, import 543 to 617, credits 555 to 657 | Spacing and the coach's size. The two lists of the library go from no visible row to two |
| borso-fr | the year of the 12 travaux 594, Mondrian 660, the page for the girls 592 | Spacing and the painting's size |
| Last Loop Lépin | the keypad, sign-up and organiser forms | Gaps that shrink only when the column is full, a tighter header and ticker |
| Mois des darons | the countdown 791 with eight members | The goals scroll alone, the poster gives up to 23 px |
| Pragma | the member home 541 to 579, other pages 586 to 595 with the install banner or the listening strip | Spacing and the size of titles. The one list of the home, the line-up, the order, the setlist tab and the gear screens scrolls alone |
| Talos | the offline settings, and one whole row in the lists of the day | Spacing, and a map that draws fewer neighbours |

Changes a reader sees at 375 by 667 or 1280 by 720:

- Last Loop Lépin: the steps of "M'alerter", and a new password for a runner, open in a sheet. The runner discs of the elevation chart are 24 px. Four screens cut at 667 are whole. The home page no longer says that no edition is announced before the server has answered.
- Mois des darons: the goals scroll in their own list before January, and at 1280 by 720 the poster is about 328 px high in place of 432.
- Skull King and Banana Rush: whole rows at the bottom of a list, and no text under 11 px.
- Talos: labels of the tabs and of the map at 11 px. A long offline settings page fits.
- Pragma: a name past 48 characters is cut in a list and keeps its full text as a title. The quick sign-in button of the login page says "Connexion rapide", because its longer label left the button at 375. On the home, the line-up, the order, the setlist tab of a session, and on a phone the gear and channel lists, the header stays and the list alone scrolls.
- borso-fr: the closed settings of Mondrian no longer take the keyboard focus.

## Out of scope

- A phone with its keyboard open.
