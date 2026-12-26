---
name: Borsouvertures
description: A phone-first chess coach dressed as a wooden game box by the fire.
colors:
  page: "#123a30"
  primary: "#ffb05c"
---

# Design System: Borsouvertures

## Overview

The trainer is used on a phone, one-handed, in a few minutes on a metro ride. It is a game with a coach, and it has one look, La Veillée: a wooden game box by the fire, at night. It is always dark, and things light up, sway and rise like embers.

The reader picks the coach, the board and the pieces in the settings. The rest is the same for everyone (operator, 2026-12-22).

The signature move is the board mark. Once a card is answered, a badge lands on the square of the move, and the verdict sheet rises under the board with the coach.

## Colors

`site/src/styles/tokens.css` holds the tokens, and a component reads a token, never a colour.

- **Text reads at 4.5:1 or more** on the ground it sits on. `site/src/styles/tokens.test.ts` measures the pairs.
- **A card brings its own ink.** A card is cream on a green page. `Card` sets the ink, rule and accent tokens again for what it holds, so what sits in it stays readable.
- **Evaluation white and black** mean the two sides of the game, so they never take a colour of the palette.

## Typography

Titles use Caprasimo and text uses Alegreya Sans, bundled as WOFF2 subsets and kept by the service worker for offline use.

Sizes are fixed in rem. Counts use tabular figures. Move notation uses the system monospace.

## Layout

- **The fold rule (operator, 2026-11-13).** At 375 × 812, minus the tab bar and the safe area, a screen shows one section at a time when its sections would not all fit without scrolling. Split them with the `SectionTabs` segmented control inside the screen. One list that scrolls inside a tab is fine. Two different sections stacked past the fold are not. The opening decks, a deck page, Games, Progress, Credits, the settings sheet and the summary of a training with a missed card use it, and an opened line replaces the deck header and its tabs, as a drill-down with its own back button. A board screen holds everything at once and follows the next rule instead.
- **A board screen is the screen.** Training, the analysis of a card, review, a game against Stockfish, an opened line, Explore and a game of the reader mount `BoardStage`, which takes a header, a board and a panel. It is exactly as high as the screen, insets included, and nothing in it scrolls. While one is mounted the shell hides the brand bar, the tab bar and the bands, so each header starts with a way out. The verdict covers the panel and never the board. What does not fit in the panel opens in a `Modal` behind *Read all* or *All moves*. A sheet scrolls only through one list, such as *All moves*, or as a text viewer marked `data-text-viewer`.
- **Coach and Train never scroll on a phone (operator, 2026-12-22).** They hold whole above the tab bar at 375 × 553, with three missions and the longest sentence of the coach, which takes two lines at most. The `short` variant tightens Coach at 720 px or less between the insets and `tight` again at 624 px, the `sideways` variant puts its missions beside the scene on a phone held sideways, a band takes the place of the coach's sentence, and the nine tiles of Train share the height left. Games with no game yet holds no list, so it fits by the `short` and `sideways` variants. Lists scroll.
- **The smallest phone in Safari, 375 × 540.** The `shorter` variant, at 666 px or less, takes its room from spacing, pictures and titles, never from what is read or done. On *Tes parties* the title stands beside the tabs and the analysis beside the results, so two whole games show under them. `site/src/styles/shorter-screen.test.ts` holds it.
- **An arrow is a move to play.** `BoardView` takes moves, not arrows, and colours them all with the arrow of the board theme, so no screen can pass a colour.
- **Thumb bar.** The main actions of a screen with no board (Start, Review this deck) sit in `ActionBar`, held above the tab bar on a phone and inline from 601 px. The summary of a training with a missed card and the *Lines* tab of a deck page hold it at the bottom at every width, because a list of any length stands above it. On a phone held sideways the *Lines* tab puts it on the row of the counter, so a whole line shows under it. A board screen keeps its actions at the foot of its panel, in `StageActions`.
- **Moves to imagine stand alone.** `TrainingHiddenMoves` writes them on a line of their own above the question and larger than it, under *In your head*. The board plays them only after the answer, and the verdict keeps them above the explanation.
- **A card's analysis covers its verdict.** The verdict stays mounted and hidden under `CardAnalysisScreen`, so coming back replays no entrance and no celebration. Each of the two boards has its own `boardId`.
- **Board width.** `BoardStage` computes one variable, `--board-size`, from the screen, its insets, the header and a panel of at least 15 rem. The board spans the phone and gives up width only when the panel would fall under 15 rem. An opening to name asks for a higher panel on a phone narrower than 375 px, because its four names take more lines there, so its board gives up more width (232 px at 320 × 568). It stops at 35 rem. When the screen is wider than high, the panel stands beside the board. No JavaScript measures it.
- The shell is one column with a 16 px gutter, 24 px from 601 px, at most 1024 px wide. The four tabs (Coach, Train, Games, Progress) stay at the bottom with the safe-area inset. Each is an `Icon` glyph over a label on one line. Both states keep the same box, so nothing moves when a tab becomes current.

### Touch and stability (operator, 2026-11-13)

- **A swipe never grabs the wrong piece.** `BoardView` takes a `mover` (`white`, `black`, `both` or `none`) and lets only the pieces of the side to move drag, when that side may move: the reader's side in a review and in the deck game, both sides in Explore and in the analysis of a card, nobody in the line stepper. The chessboard library puts `touch-action: none` on every piece, so the other pieces get `touch-action: manipulation` back and a swipe that starts on them is the browser's.
- **The page never scrolls, the shell does.** `#root` is exactly the screen, the shell inside it (`data-app-scroll`) scrolls, the tab bar is `sticky` in the shell, and each other bar, sheet and full screen is `absolute` in the root, never `fixed` (the unseen strip of `index.html` and the points in flight aside): iOS lays a fixed element out late after a turn, so it shows at the size of the other orientation.
- **The shell never rubber-bands.** `overscroll-behavior: none` on the root, the body and the shell. Inner lists keep `overscroll-behavior: contain`.
- **No long-press selection on the board.** The board turns off text selection and the iOS callout.
- **Nothing resizes with its content in place.** Counts use tabular figures (the body sets `proportional-nums`, which a `tabular-nums` class overrides; the former `font-feature-settings: 'tnum' 0` beat every `tabular-nums` class). Explore's opening name holds two lines whether it needs one or two, a book move row holds two lines of names, the deck game keeps the line of the last reply even before the first one, and the list of all book moves is rebuilt for each position instead of reusing rows across positions.

## Elevation & Depth

A button has a thick lower edge that the press pushes in. Shadows are `--shadow-*` tokens.

## Shapes

The board has square corners and spans the phone edge to edge. Radii are tokens.

## Logo

The flame pawn of La Veillée is the icon of the application (operator, 2026-12-22): `favicon.svg`, the installed icons and the maskable icon, whose drawing stays inside the central circle of 80% that Android keeps. The top bar shows it too.

## Motion

- **Motion rewards.** A right answer, a combo, the points, the goal reached and a pressed button each have a motion. Its keyframes and its duration are tokens (`--animate-*`, `--motion-*`).
- **The goal screen plays in four beats.** The coach arrives, the number lands, the title comes letter by letter, then the streak and the button.
- **A piece moves plainly (operator, 2026-12-25).** A piece that changes square slides straight to it over `--motion-board-move`, on every board, and nothing else moves. It does not grow, hop or bounce. A dropped piece does not animate. A wrong answer never tilts the board.
- **Reduced motion is calm.** Under `prefers-reduced-motion` things fade in place, nothing flies, and the scenery stands still.
- **Motion never holds the reader.** Every action works before its animation ends.

## Components

### Buttons

Primary is the strongest colour, default is quieter, quiet is underlined text. All are at least 48 px tall. A press pushes the face down on its edge.

### Coach

`CoachAvatar` draws the character with a mood. Braise, the flame pawn, is the coach until the reader picks another in the settings. It speaks on the Coach screen (`CoachScene`), asks the training questions, reacts in the verdict sheet and celebrates in the summary.

### Section tabs

`SectionTabs` and `TabPanel` atoms: a segmented control on a surface track with `role="tablist"`. Hidden panels keep their state and stay in the DOM with `hidden`.

### Mini boards

- **The preview rule (operator, 2026-11-13).** Wherever an opening, deck, line or variation is named, a small board shows its position beside the name: deck rows, the deck page header, each line, Progress rows and each book move in Explore, which shows the position after the move from the side he plays. A name card's choices show none, because the preview would give the answer away.
- A deck row reads the deck's side, except when it only asks names, and how many of its lines are learned, or its card counts when it has no line, then its retention over the last 30 days. On the deck page a check marks each learned line, and the one button under the list is *Learn* until every line is learned, then *Review*.
- A line session names the line, then the pass and the reader's move count (*Guided · 4/8*). The guided pass keeps the last move and its idea on screen while the opponent moves. Its board leads on by itself, so it has no button.
- `MiniBoard` is a static 8 × 8 grid of squares and the bundled piece SVGs, 56 px on a phone and 64 px from 601 px, never a live chessboard. A deck shows its first line after six plies, a line shows its last position, both from the reader's side.

### Board (operator, 2026-11-14)

The operator plays on Chess.com every day and asked for the board to behave like that one. `BoardView` copies the interaction model that strong chess sites share, and keeps the app's own boards, pieces and colours. Every board that takes a move has it, in the review, the deck game, Explore and the analysis of a card. The line stepper takes no move, so it keeps only the highlights and the right click.

- **Tap to move.** A tap on a movable piece selects it and gives its square the theme highlight. Each legal empty square gets a dot and each legal capture a ring, both in ink at 26%. A tap on a target plays. A tap on the piece again, or on a square it cannot reach, deselects. A tap on another movable piece switches to it. The rule that only the side to move drags still holds, and a tap on the other side's pieces selects nothing.
- **Drag to move.** The piece lifts under the finger. On a touch screen it grows 1.7 times and rises by 65% of a square, so the finger does not hide it. Under a mouse it grows 1.15 times. A translucent white disc, two squares wide, marks the legal square a drop would take. A drag shows the same dots and rings. A drop on an illegal square or off the board puts the piece back. A drop on its own square leaves it selected.
- **Last move and check.** The two squares of the move that led to the position take the theme highlight on every board, the opponent's reply included. `BoardView` finds that move by comparing the position with the one before it, so a jump of several moves highlights nothing. A king in check gets a red glow under it.
- **Promotion.** A pawn reaching the last rank opens a column of queen, knight, rook and bishop over the promotion square, on the page colour, over a scrim. Nothing is picked for the reader. A tap outside the column cancels and the pawn stays.
- **Coordinates and orientation.** Files and ranks sit inside the edge squares, 11 px bold, in the colour of the opposite square. The board turns for Black.
- **Desktop.** The mouse does the same as the finger. A right click marks a square in the mark colour of the theme, a right drag draws an arrow, and a left click clears both. A square is marked when the right button is pressed and released on it, because Chromium on Linux sends `contextmenu` on the press and would mark the start of every arrow.
- **A move played early waits.** A move played before the opponent has answered is queued, so a quick reader never loses one. One move waits at a time, its two squares are tinted blue, and it plays once the answer has landed. While it waits the board shows no legal square, because the answer can change them. A piece may be sent to any square its kind of move reaches, and the king put on its own rook castles, as on the reader's own turn. A pawn that promotes becomes a queen. Where the answer takes another piece, that queen is no miss and the move is asked again, because the reader chose no piece. Choosing another piece drops the queued move, and so does an answer that makes it illegal: the piece stays where it stood.
- **Move sound, off by default.** The settings sheet turns it on. It is a click of 70 ms synthesised with the Web Audio API, lower and 110 ms long for a capture, so nothing is fetched and it works offline. Only the reader's own moves click, because the opponent's reply arrives from a machine outside any event handler and the app has no effect to hang a sound on.

### Evaluation bar (operator, 2026-11-14)

- **Where.** A 12 px vertical bar (operator, 2026-12-25: 24 px was too wide) on the left of the board in Explore, the line stepper, the deck game and the analysis of a card. The board gives up those 12 px, so board and bar take the room the board alone took, and the layout does not move when a reading arrives.
- **What it shows.** White's share fills from White's side, from the bottom when White is at the bottom and from the top when the board is turned for Black. The share is the winning chance of the centipawn reading (`50 + 50 × (2 / (1 + e^(−0.00368 × cp)) − 1)`), and a mate fills it whole. The text sits at the leading side's end on that side's colour, 9 px bold, turned to read along the bar from bottom to top, as `+0.6`, `-1.2`, `0.0`, `+14` from ten pawns up, `M3` and `-M3` for a mate, `1-0` and `0-1` for a mate on the board. Its accessible name says it in words (*Evaluation: White is better by 0.6*).
- **Motion.** The fill slides to its new share over 500 ms with the quick ease-out, and jumps under `prefers-reduced-motion`.
- **Not on a question, nor on its verdict.** A review card asks the reader to recall the book move. A bar before the answer gives it away, since a swing after the opponent's move tells him something is to be taken. A bar after the answer would need its 12 px kept on every card, which breaks the rule that the board never changes size from one card to the next, for a number the outcome does not use. Explore, the line stepper, the game and the analysis of a card are where the reader studies a position, so the bar lives there.
- **Stockfish budget.** Each position is searched to depth 14, stopped at 500 ms. Measured on this sandbox's desktop CPU, five Explore positions took 44 to 139 ms and the game positions up to 247 ms. A phone is slower, so the 500 ms limit is the bound. The reading is cached by position key for 30 minutes, so a position seen again costs nothing, and a search whose position is left is stopped.
- **One worker for the board.** The bar uses the same vendored worker as the deck game's opponent, through one queue. A second instance measured about 52 MB more renderer memory each, and two searches at once would double the heat. The opponent's search is asked first after the reader's move, so it runs first. Each evaluation lifts the strength limit before it searches, and each opponent search sets its strength again. The analysis of the games is the one exception: it runs on a worker of its own, started for the analysis and stopped after it. The memory one search leaves changes the next evaluation, so a search of the bar in the middle of a game would change its grades.
- **Waiting and failing.** Until the first reading arrives the bar sits at half with no text, and later readings keep the previous one until the new one lands. When the worker cannot load, offline before its first download for example, the bar turns invisible in its place and nothing is reported.
- **Setting.** *Evaluation bar: Hidden / Shown* in the settings sheet, shown by default. Hidden gives the 12 px back to the board.

### Board mark

`BoardView` draws the mark over the board after the answer and keeps it until *Next*, except in a line, where it leaves with the wrong move after one second. It is an overlay, so the layout does not move. It carries the `img` role and is named *Recalled* or *Missed*. It sits on the top right corner of the square the move lands on, and stays inside the board on the edge squares. A name card draws no move, so a miss sits in the board's top right corner and a right answer in the centre. On a graded game the same badge names the grade of the move shown, with one sign per grade (`grade-look.core.ts`) and no ring.

### Prompt line

`PromptLine`, two fixed lines under the board, no fill: the lead in bold on a 24 px line, the detail in muted ink on a 20 px line under it, each cut with an ellipsis. Neither line ever wraps or moves sideways, so a new card or an answer replaces the text without moving anything (measured CLS 0). While the card asks it reads the question and what the opponent played (*Your move*, then *White played 1. d4*). In a line it names the opponent's move only while the reader has the move, and stays empty under a wrong mark and after the last move. Once answered it reads the book move in notation and in words, the way the line stepper does (*2... e5 · black pawn on e7 goes to e5*), a trap's whole solution, or a name card's moves and name. The live region around it also carries the outcome sentence for screen readers, visually hidden (*Missed. The book move is 2... e5.*).

### Boards and pieces

The settings offer the board and the pieces, each with a small preview (operator, 2026-12-22). *La Veillée* is the default of both. The pieces are custom properties on the document (`--piece-wK` and the others), so a change of set repaints every board at once. The default set is precached, and another set is kept from the first time it is drawn.

A new set must have a licence that allows changes and commercial use, and must tell black from white at 40 px on every board.

### Status band

`StatusBand`, under the board of the deck game only. It names the move source and the game status. Under it, the undo button of Explore takes back the reader's last move with its answer, beside *New game*.

### Settings sheet

The gear in the top bar opens a bottom sheet (`Modal`) with three tabs, and none of them scrolls. *Look* holds the coach and the board, *Pieces* the pieces, *General* the language, the daily goal, the Stockfish strength, the evaluation bar and the move sound switches, Credits and the account. The tabs share one height, so the sheet does not move under the finger. On a wide and low screen the sheet widens and *Look* and *General* take two columns (`sideways` variant). The top bar is 48 px and holds only the flame pawn, the name and that button. The sign-in link stays in the sheet (operator delegation, 2026-11-13), and its form takes the place of *General* until *Close*. When the API answers 401, a signal band under the top bar says the session expired, and its *Sign in* button opens the sheet on the sign-in form. This band and the sync-paused band show only on the screens that draw no board, so a board screen keeps its fit at 375 × 812.

### Credits

Each source has its tab. The artwork credits are one list. The SHA-256 digests of Stockfish open in a text viewer behind a button.

### Source credits

An idea with a source always offers *Read all*, even when its three lines are not cut. The sheet it opens holds the whole text and the full credit, which links to the source. The panel itself shows no credit, so a board screen keeps its fit.

## Do's and Don'ts

- Do keep the board edge to edge on a phone and the actions under it.
- Do split a screen into tabs before it scrolls past the fold with two sections.
- Do show a mini board beside every opening name, except where it gives the answer away.
- Don't load a font or an asset from a CDN; the trainer is used offline.
- Don't add an emoji or a Unicode glyph as an icon; add it to `Icon`.
- Don't let a tab label wrap; give the tab a short label and keep the full name as its accessible name.
