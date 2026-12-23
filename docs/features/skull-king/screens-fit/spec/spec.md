# Every Skull King screen fits

## Goal

The players around the table see each screen of Skull King whole, on a phone and on a desktop. Only one list of the same elements may scroll. The rules are the *Product invariants* of `docs/standards/05-frontend-architecture.md`.

This spec is the smallest change that makes each existing screen conform. It changes no API, no data and no action. No text of the catalogue passes 80 characters, and no sentence explains the interface, so no text is cut.

## Measured today

Measured on 2026-12-23 on the local dev server, in French, with eight players (the most the rules allow), names of 16 characters (the longest the form takes) and games up to round 10. The measure is `SCROLL_SCAN` of `scripts/hooks/checks/screen-fits.core.ts` with the raw height. Heights are pixels of content over pixels of view. "Fits" means no overflow. 23 screens and states were measured, and these break the rule.

| Screen | 375 x 667 | 1280 x 720 | What overflows |
|---|---|---|---|
| Home, signed in, eight players seated | 702 / 667 | Fits | The page: players, « Mes parties » sliding sideways, two forms. The code field is cut |
| Home, signed in, eight known players not yet seated | 782 / 667 | 782 / 720 | The same, with a third row of players |
| Home, sixteen known players, then naming a new one | 1168, then 1252 / 667 | 1168, then 1252 / 720 | The page. « Jouer » is pushed out |
| « Mon pirate », from home and from the invitation | 797 / 599 | 737 / 647 | The sheet: colours, skin tones and ten pairs of arrows |
| Bids, eight players | 700 / 667 | Fits | The page |
| Bids, refused by the server | 770 / 667 | Not measured | The page, by the error under the players |
| Results of a round, eight players | 2689 / 667 | 2103 / 720 | The page: one card per player, not marked as a list |
| Results of a round, bonuses and missed bids | 2504 / 667 | 2086 / 720 | The same |
| « Scores », round 9 of 10 | 1089 / 667 | 1089 / 720 | The page: the ranking, then the table of rounds |
| « Scores », game finished | 1302 / 667 | 1302 / 720 | The page: the winner, the ranking, then the table |

These are six screens in several states: home, « Mon pirate », bids, results, « Scores » during a game and « Scores » at the end.

The scan answers nothing for home, because it discounts the list of players and does not see the sections around it. The raw height shows them.

One defect was found on the way. In every sheet, a text without a colour of its own is black on the dark wood. In the correction sheet « Manche 1 » and the numbers between − and + cannot be read. The browser gives black to a `dialog`, and `Sheet` never sets the colour. « Manche 1 » measures `rgb(0, 0, 0)`.

## Behaviours

The heights marked "prototype" were measured by changing the live page. The others are inferred, and the implementation measures them again.

In each *Video path* the site is `http://localhost:5178`. The codes are those the fill script `seed.mjs` writes in `state.json`: `<bidding>`, `<scoring>`, `<scoringFull>` and `<finished>`. The signed-in account and its twelve games are the answers `run.mjs` mocks. Each path is filmed at both sizes, before and after, with the same gestures.

1. **Home keeps its buttons in view.** « Jouer », the code field and its buttons stay at the bottom, and the title at the top. The players between them are the one list, and scroll alone when they are more than fit. They sit behind a ship's window: a rounded brass rim with bolts, dark inside, lit from the top left. A row cut at the top or at the bottom goes into the shadow of the rim. The window is there with one player or sixteen. It is as tall as its players, up to the room left, and « + » is inside it. The four portraits of a row keep their 64 px at 375 px. The name field sits under the list and does not move the buttons. An error on « Jouer » takes the place of the name field, and « + » brings the field back with what was typed. Confirming a name clears the error. So the page holds on a phone 550 px high.
   *Video path*: `/` with sixteen known players, scroll the players to the middle and to the end, tap « + », try to scroll the page. Then `/` with three known players, tap each.

2. **« Mes parties » opens in a sheet.** The strip that slides sideways leaves home. When signed in, a button named « Mes parties » takes the place of the key button beside the code field, which only a signed-out player sees. It opens a sheet with the same cards in two columns, newest first, and only the cards scroll. The button is not drawn without a game.
   *Video path*: `/` signed in, tap « Mes parties », scroll, tap a game (before: slide the strip).

3. **« Mon pirate » is two tabs.** « Couleurs » holds the eight colours and the skin tones. « Traits » holds the ten parts, each on one line with its name between its two arrows, 44 px wide each. « Couleur des cheveux » becomes « Teinte », beside « Cheveux », and « Boucle d’oreille » becomes « Boucle », because the longer names took two and three lines at 375 px. The portrait, the name, the bin and « Terminé » stay in place on both. « Traits » measures 517 of 599 before the row of tabs (prototype), and about 577 with it. The names `pirate.previous` and `pirate.next` stay for a screen reader.
   *Video path*: `/?game=<bidding>&view=invite`, tap a player, try to scroll, change the hat, tap « Couleurs », change the colour.

4. **Eight bids fit on the phone.** The gap between two players goes from 14 px to 8, and the page measures 667 of 667 (prototype). The rows become a list. An error shows in the footer, as in « Scores », and the list then scrolls under it instead of the page.
   *Video path*: `/?game=<bidding>`, try to scroll, tap + on the last player.

5. **The results are one list.** The cards of the players become the items of one list, the only thing that scrolls. The cards do not change. The scan then answers nothing (prototype). An error shows in the footer.
   *Video path*: `/?game=<scoringFull>`, scroll to the last player, tap a bonus.

6. **« Scores » is two tabs.** « Classement » holds the tiles of the players, and « Manches » the table. « Classement » opens first. The title, the tabs and the button at the bottom stay in place. In « Manches » the rounds scroll under the row of players, which stays visible. The table still fits sideways with eight players (375 of 375). When a closed round does not add up, « Manches » carries the round's dot, with its name for a screen reader, because that round blocks the button. The tiles take 324 of about 425 px left on the phone.
   *Video path*: `/?game=<scoringFull>&view=scores`, try to scroll, tap « Manches », scroll to the last round, tap a score.

7. **The crown sits on the winner's tile.** At the end of the game the large portrait above the ranking leaves, and the crown shows on the tile of each winner, which already has the gold ring. The tile says « Vainqueur » to a screen reader.
   *Video path*: `/?game=<finished>`, read the winner, tap « Manches ».

8. **The sheets are readable.** `Sheet` sets the text colour of the app, so « Manche 1 » and the counts of the correction sheet show in cream.
   *Video path*: `/?game=<finished>`, tap « Manches » (before: scroll down to the table), tap a score.

9. **A player just named shows in the list.** Home's list scrolls to them and the focus lands on them, even when more known players than fit are below.
   *Video path*: `/` with sixteen known players, tap « + », type a name, confirm.

10. **The header stays under the status bar of an installed iPhone app.** The bids, the results, « Scores » and the invitation keep their 16 px, or the height of the status bar when it is larger.
   *Video path*: `/?game=<bidding>` at 375 x 812 with safe area insets of 50 and 34 px.

The names `common.scores`, `common.done`, `account.openGame` and `scores.cell` do not change.

## Product choices

- **Your games move behind a button.** You no longer see your last two games on opening the app. You see them all at once after one tap. Rejected: keeping the strip and shrinking the title. It fits with eight players seated, and overflows as soon as a third row of players shows.
- **The players of home are behind a brass window.** You see a cut row go behind the rim, instead of stopping on the bare wood. Rejected: a stern window in dark wood with brass corners. It reads as a picture frame, and its straight corners are not the round brass the portraits already wear. Rejected: a full circle, which leaves no room for four columns.
- **Only home has the window.** « Mes parties », the results and « Manches » keep their edges, because their cards and their table already have a frame of their own. Rejected: the window around « Mes parties ». It would be a frame inside the sheet, and would narrow the two columns.
- **« Scores » opens on the ranking.** You see who leads first, and the detail of the rounds after one tap. Rejected: opening on the table, which has no total.
- **The winner is crowned on the tile.** You no longer see the large portrait at the end. Rejected: keeping it above the tiles. It takes 156 px where about 100 are left, and a tie of three winners takes a second row.
- **The parts of the pirate come first.** The sheet opens on « Traits », because the colour already differs for each player. Rejected: one tab without the names of the parts, where you would guess what an arrow changes.
- **The results keep one card per player.** You scroll eight cards, as today. Rejected: one player at a time. The table announces its results in any order.

## Out of scope

These screens conform and do not change, apart from the colour of behaviour 8.

- Home signed out with eight players or fewer, and with an error on « Jouer ».
- The invitation with eight players, which measures 667 of 667.
- The three states of the account sheet.
- The correction sheet, which measures 488 with every bonus.
- A game that does not exist.

Long names are cut with « … » on every screen. The full name shows in « Mon pirate ».

The passkey prompts were not reached, because they need a device. The signed-in states were measured with mocked answers. Loading and the crash screen were read in the code only.

## Questions

None. No behaviour removes data or an action.
