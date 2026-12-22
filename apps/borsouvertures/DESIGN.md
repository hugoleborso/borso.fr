---
name: Borsouvertures
description: A phone-first chess coach the reader dresses in one of four looks.
colors:
  page: "#123a30"
  primary: "#ffb05c"
---

# Design System: Borsouvertures

## Overview

The trainer is used on a phone, one-handed, in a few minutes on a metro ride. It is a game with a coach, and the reader picks how it looks. A **look** changes the colours, the fonts, the shapes, the board, the pieces, the scenery and the way things move. It never changes the structure of a screen or the place of an action, so a reader who switches finds every button where it was.

La Veillée is the default look (operator, 2026-12-22). Its flame pawn is the application's icon.

| Look | Idea | Light and dark | Coach | How it moves |
| --- | --- | --- | --- | --- |
| La Veillée | A wooden game box by the fire, at night | Always dark | Braise, a flame pawn | Things light up, sway and rise like embers |
| Arcade | A game cabinet in the evening | Always dark | Bagarre, a pawn with a headband | Hard hits, steps and shakes |
| Stickers | Everything is stuck on and peels off | Both | Majesté, a crowned pawn | Things are slapped on, tilt and peel |
| Grenadine | The day's points fill a glass of syrup | Both | Grenadine, a glass pawn with a straw | Things bob, slosh and bounce |

The signature move is the board mark. Once a card is answered, a badge lands on the square of the move, and the verdict sheet rises under the board with the coach.

## Colors

`site/src/styles/tokens.css` holds one block of tokens for La Veillée, which is the default, and one `[data-look]` block for each other look. A component reads a token and never asks which look is on.

- **Every look names the same roles.** A new role is a value in the four looks, or the component that reads it breaks in one of them.
- **Text reads at 4.5:1 or more** on the ground it sits on, in every look and scheme. `site/src/theme/looks.utils.test.ts` measures the pairs.
- **A card brings its own ink.** In La Veillée a card is cream on a green page, in Grenadine it is red on pink. `Card` sets the ink, rule and accent tokens again for what it holds, so what sits in it stays readable.
- **Evaluation white and black** mean the two sides of the game, so they are the same in every look and scheme.

## Typography

Each look has its own display and text fonts, bundled as WOFF2 subsets. The browser fetches only the fonts of the look in use, and the service worker keeps all of them for offline use.

| Look | Display | Text |
| --- | --- | --- |
| La Veillée | Caprasimo | Alegreya Sans |
| Arcade | Arcade Display | Rubik |
| Stickers | Bricolage Grotesque | Bricolage Grotesque |
| Grenadine | Shrikhand | Gabarito |

Sizes are fixed in rem. Counts use tabular figures. Move notation uses the system monospace.

## Layout

- **The fold rule (operator, 2026-11-13).** At 375 × 812, minus the tab bar and the safe area, a screen shows one section at a time when its sections would not all fit without scrolling. Split them with the `SectionTabs` segmented control inside the screen. One list that scrolls inside a tab is fine. Two different sections stacked past the fold are not. A deck page, Games, Progress and Credits use it, and an opened line replaces the deck header and its tabs, as a drill-down with its own back button. Explore needs no tabs: the opening name and the moves played sit above the board, the side toggle beside them, and the book moves below it in the one list that scrolls, its height set from the board width so the page never scrolls. Back, start over and *Add to my deck* sit in `ActionBar`, and the notice of an add sits at the top of the list.
- **The review session fits one screen.** Top bar, progress row, board, prompt line, the idea and the action bar must be visible together at 375 × 812, including a name card's four choices. The space the result band gave back goes to the idea, three lines on a phone instead of two. Every card kind uses the same board width, so the board never changes size from one card to the next; a name card's four choices still fit, each choice at least 60 px tall so a two-line name does not resize its row (measured 13 px of room at 375 × 812).
- **Thumb bar.** The screen's main actions (Start, Show the move and Next, Review this deck, New game and Leave the game, Explore's back, start over and *Add to my deck*) sit in `ActionBar`, fixed above the tab bar on a phone and inline from 601 px.
- **Board width.** Full viewport width under 601 px, viewport minus 48 px up to 1023 px, half the viewport from 1024 px, capped at 560 px.
- The shell is one column with a 16 px gutter, 24 px from 601 px, at most 1024 px wide. The four tabs (Coach, Train, Games, Progress) are fixed at the bottom with the safe-area inset. Each is an `Icon` glyph over a label on one line. Both states keep the same box, so nothing moves when a tab becomes current. From 1024 px the review session and the deck game put the board left and the card column right.

### Touch and stability (operator, 2026-11-13)

- **A swipe never grabs the wrong piece.** `BoardView` takes a `mover` (`white`, `black`, `both` or `none`) and lets only the pieces of the side to move drag, when that side may move: the reader's side in a review and in the deck game, both sides in Explore, nobody in the line stepper. The chessboard library puts `touch-action: none` on every piece, so the other pieces get `touch-action: manipulation` back and a swipe that starts on them is the browser's.
- **The shell never rubber-bands.** `overscroll-behavior: none` on the root and the body. Inner lists keep `overscroll-behavior: contain`.
- **No long-press selection on the board.** The board turns off text selection and the iOS callout.
- **Nothing resizes with its content in place.** Counts use tabular figures (the body sets `proportional-nums`, which a `tabular-nums` class overrides; the former `font-feature-settings: 'tnum' 0` beat every `tabular-nums` class). Explore's opening name holds two lines whether it needs one or two, a book move row holds two lines of names, the deck game keeps the line of the last reply even before the first one, and the book move list is rebuilt for each position instead of reusing rows across positions.

## Elevation & Depth

Depth belongs to the look. La Veillée and Arcade give a button a thick lower edge that the press pushes in, Stickers cuts a white border around everything, and Grenadine is flat. Shadows are `--cast-*` tokens, so a look changes them without a class.

## Shapes

The board has square corners and spans the phone edge to edge. Radii, border widths and small tilts are tokens of the look.

## Logo

The flame pawn of La Veillée is the icon of the application (operator, 2026-12-22): `favicon.svg`, the installed icons and the maskable icon, whose drawing stays inside the central circle of 80% that Android keeps. In the application, the top bar shows the pawn of the look in use.

## Motion

- **Motion rewards.** A right answer, a combo, the points, the goal reached and a pressed button each have a motion in every look. Its keyframes and its duration are tokens (`--animate-*`, `--motion-*`).
- **The goal screen plays in four beats.** The coach arrives, the number lands, the title comes letter by letter, then the streak and the button.
- **Reduced motion is calm.** Under `prefers-reduced-motion` things fade in place, nothing flies, and the scenery stands still.
- **Motion never holds the reader.** Every action works before its animation ends.

## Components

### Buttons

Primary is the strongest colour of the look, default is quieter, quiet is underlined text. All are at least 48 px tall. A press pushes the face down on its edge, or squashes it, by the look.

### Coach

`CoachAvatar` draws the character with a mood. The character follows the look until the reader picks another in the settings. It speaks on the Coach screen (`CoachScene`), asks the training questions, reacts in the verdict sheet and celebrates in the summary.

### Section tabs

`SectionTabs` and `TabPanel` atoms: a segmented control on a surface track with `role="tablist"`. Hidden panels keep their state and stay in the DOM with `hidden`.

### Mini boards

- **The preview rule (operator, 2026-11-13).** Wherever an opening, deck, line or variation is named, a small board shows its position beside the name: deck rows, the deck page header, each line, Progress rows and each book move in Explore, which shows the position after the move from the side he plays. A name card's choices show none, because the preview would give the answer away.
- A deck row reads the deck's side and counts, then its retention over the last 30 days.
- `MiniBoard` is a static 8 × 8 grid of squares and the bundled piece SVGs, 56 px on a phone and 64 px from 601 px, never a live chessboard. A deck shows its first line after six plies, a line shows its last position, both from the reader's side.

### Board (operator, 2026-11-14)

The operator plays on Chess.com every day and asked for the board to behave like that one. `BoardView` copies the interaction model that strong chess sites share, and keeps the app's own boards, pieces and colours. Every board that takes a move has it, in the review, the deck game and Explore. The line stepper takes no move, so it keeps only the highlights and the right click.

- **Tap to move.** A tap on a movable piece selects it and gives its square the theme highlight. Each legal empty square gets a dot and each legal capture a ring, both in ink at 26%. A tap on a target plays. A tap on the piece again, or on a square it cannot reach, deselects. A tap on another movable piece switches to it. The rule that only the side to move drags still holds, and a tap on the other side's pieces selects nothing.
- **Drag to move.** The piece lifts under the finger. On a touch screen it grows 1.7 times and rises by 65% of a square, so the finger does not hide it. Under a mouse it grows 1.15 times. A translucent white disc, two squares wide, marks the legal square a drop would take. A drag shows the same dots and rings. A drop on an illegal square or off the board puts the piece back. A drop on its own square leaves it selected.
- **Last move and check.** The two squares of the move that led to the position take the theme highlight on every board, the opponent's reply included. `BoardView` finds that move by comparing the position with the one before it, so a jump of several moves highlights nothing. A king in check gets a red glow under it.
- **Promotion.** A pawn reaching the last rank opens a column of queen, knight, rook and bishop over the promotion square, on the page colour, over a scrim. Nothing is picked for the reader. A tap outside the column cancels and the pawn stays.
- **Coordinates and orientation.** Files and ranks sit inside the edge squares, 11 px bold, in the colour of the opposite square. The board turns for Black.
- **Desktop.** The mouse does the same as the finger. A right click marks a square in the mark colour of the theme, a right drag draws an arrow, and a left click clears both. A square is marked when the right button is pressed and released on it, because Chromium on Linux sends `contextmenu` on the press and would mark the start of every arrow.
- **A move played early waits.** A move played before the opponent has answered is queued, so a quick reader never loses one. One move waits at a time, its two squares are tinted blue, and it plays once the answer has landed. While it waits the board shows no legal square, because the answer can change them. A piece may be sent to any square its kind of move reaches, and the king put on its own rook castles, as on the reader's own turn. A pawn that promotes becomes a queen. Choosing another piece drops the queued move, and so does an answer that makes it illegal: the piece stays where it stood.
- **Move sound, off by default.** The settings sheet turns it on. It is a click of 70 ms synthesised with the Web Audio API, lower and 110 ms long for a capture, so nothing is fetched and it works offline. Only the reader's own moves click, because the opponent's reply arrives from a machine outside any event handler and the app has no effect to hang a sound on.

### Evaluation bar (operator, 2026-11-14)

- **Where.** A 24 px vertical bar on the left of the board in Explore, the line stepper and the deck game. The board gives up those 24 px, so board and bar take the room the board alone took, and the layout does not move when a reading arrives.
- **What it shows.** White's share fills from White's side, from the bottom when White is at the bottom and from the top when the board is turned for Black. The share is the winning chance of the centipawn reading (`50 + 50 × (2 / (1 + e^(−0.00368 × cp)) − 1)`), and a mate fills it whole. The text sits at the leading side's end on that side's colour, 9 px bold, as `+0.6`, `-1.2`, `0.0`, `+14` from ten pawns up, `M3` and `-M3` for a mate, `1-0` and `0-1` for a mate on the board. Its accessible name says it in words (*Evaluation: White is better by 0.6*).
- **Motion.** The fill slides to its new share over 500 ms with the quick ease-out, and jumps under `prefers-reduced-motion`.
- **Not in the review.** A review card asks the reader to recall the book move. A bar before the answer gives it away, since a swing after the opponent's move tells him something is to be taken. A bar after the answer would need its 24 px kept on every card, which breaks the rule that the board never changes size from one card to the next, for a number the outcome does not use. Explore, the line stepper and the game are where the reader studies a position, so the bar lives there.
- **Stockfish budget.** Each position is searched to depth 14, stopped at 500 ms. Measured on this sandbox's desktop CPU, five Explore positions took 44 to 139 ms and the game positions up to 247 ms. A phone is slower, so the 500 ms limit is the bound. The reading is cached by position key for 30 minutes, so a position seen again costs nothing, and a search whose position is left is stopped.
- **One worker.** The bar uses the same vendored worker as the deck game's opponent, through one queue. A second instance measured about 52 MB more renderer memory each, and two searches at once would double the heat. The opponent's search is asked first after the reader's move, so it runs first. Each evaluation lifts the strength limit before it searches, and each opponent search sets its strength again.
- **Waiting and failing.** Until the first reading arrives the bar sits at half with no text, and later readings keep the previous one until the new one lands. When the worker cannot load, offline before its first download for example, the bar turns invisible in its place and nothing is reported.
- **Setting.** *Evaluation bar: Hidden / Shown* in the settings sheet, shown by default. Hidden gives the 24 px back to the board.

### Board mark

`BoardView` draws the mark over the board after the answer and keeps it until *Next*. It is an overlay, so the layout does not move. It carries the `img` role and is named *Recalled* or *Missed*. It sits on the top right corner of the square the move lands on, and stays inside the board on the edge squares. A name card draws no move, so a miss sits in the board's top right corner and a right answer in the centre.

### Prompt line

`PromptLine`, two fixed lines under the board, no fill: the lead in bold on a 24 px line, the detail in muted ink on a 20 px line under it, each cut with an ellipsis. Neither line ever wraps or moves sideways, so a new card or an answer replaces the text without moving anything (measured CLS 0). While the card asks it reads the question and what the opponent played (*Your move*, then *White played 1. d4*). Once answered it reads the book move in notation and in words, the way the line stepper does (*2... e5 · black pawn on e7 goes to e5*), a trap's whole solution, or a name card's moves and name. The live region around it also carries the outcome sentence for screen readers, visually hidden (*Missed. The book move is 2... e5.*).

### Boards and pieces

The settings offer the board and the pieces apart from the look, each with a small preview (operator, 2026-12-22). *From the look* is the default of both. A choice survives a change of look. The pieces are custom properties on the document (`--piece-wK` and the others), so a change of set repaints every board at once. The sets of the four looks are precached, and another set is kept from the first time it is drawn.

A new set must have a licence that allows changes and commercial use, and must tell black from white at 40 px on every board.

### Status band

`StatusBand`, under the board of the deck game only. It names the move source and the game status.

### Settings sheet

The gear in the top bar opens a bottom sheet (`Modal`) holding the look, the coach, the board, the pieces, the language, the Stockfish strength, the evaluation bar and the move sound switches, Credits and the account. The top bar is 48 px and holds only the pawn of the look, the name and that button. The sign-in link stays in the sheet (operator delegation, 2026-11-13). When the API answers 401, a signal band under the top bar says the session expired, and its *Sign in* button opens the sheet on the sign-in form. This band and the sync-paused band show only on the screens that draw no board, so a board screen keeps its fit at 375 × 812.

### Source credits

Wherever an excerpt of a Wikipedia-based idea shows, its credit shows beside it: a short *Wikipedia, CC BY-SA* link in the idea header on a phone, the full credit under the text from 601 px and in the *Read all* sheet, and one full credit per source under a deck line's ideas.

## Do's and Don'ts

- Do keep the board edge to edge on a phone and the actions under it.
- Do split a screen into tabs before it scrolls past the fold with two sections.
- Do show a mini board beside every opening name, except where it gives the answer away.
- Don't test which look is on inside a component. Add a token, or a table by look id for scenery.
- Don't move or resize an action from one look to another.
- Don't load a font or an asset from a CDN; the trainer is used offline.
- Don't add an emoji or a Unicode glyph as an icon; add it to `Icon`.
- Don't let a tab label wrap; give the tab a short label and keep the full name as its accessible name.
