# Every board screen fits in one glance

The operator asked for this pass on 2026-12-22, after he watched the video of the coach (`../../coach/spec/spec.md`). It is a Tier 1. He named each change, and the calls the agent took are marked "agent, reversible".

## Who it is for and what changes

The operator, on his phone, in the installed app. He sees the whole board and everything he can do with it without moving the page, and he reads only what he does not already know.

## Evidence

Measured on 2026-12-22 on the merged app, in Chromium, at 375×667 with a 20 px top inset and at 390×844 with 47 px and 34 px insets.

| Screen | What was measured or seen |
| --- | --- |
| Game page | Scrolls by 347 px at 375×667 and 246 px at 390×844. The move buttons sit under *Rejouer mes gaffes*. |
| Explorer | A list of 302 px more than its box scrolls inside the page (201 px at 390×844). At 375×667 no candidate move is visible. |
| Deck line | Scrolls by 93 px. The idea is under the buttons. |
| Game against Stockfish | Scrolls by 123 px and 22 px. The bottom rank is under the buttons. |
| Deck review | Scrolls by 160 px and 59 px. On a name card the four names are under the buttons. |
| Training, answers in a column | Scrolls by 18 px to 84 px at 375×667 in Openings, Strategy, Words and Reflex. The fourth answer is off the screen. |
| Training, after the answer | The verdict covers one to five ranks of the board it explains at 375×667. |
| Coach | Scrolls by 21 px at 375×667, which cuts *C'est parti !*. |
| Train | Scrolls by 90 px at 375×667. |
| Installed iPhone app | The operator reports on 2026-12-22 that the latest Safari makes installed apps smaller. Developers measure the page one status bar short of the screen, such as 812 px of 874 ([WebKit 301994](https://bugs.webkit.org/show_bug.cgi?id=301994)). No page gives the inset iOS reports then, so both cases are covered. |
| Game page arrows | A red and a green arrow with a white outline, which no other screen draws. |

## Behaviours

### The look

1. The app has one look, La Veillée. The settings no longer offer a style, and the code, the tokens and the drawings that only served the three other looks are gone.
2. A device that had stored another look opens in La Veillée, and keeps its board, its pieces, its coach and its other settings. A coach that came with that look stays too.
3. The settings still offer every board, every set of pieces and every coach. The board and the pieces that were called *Du style* are called *La Veillée*. (agent, reversible: he did not speak of the coach, so its choice stays.)

### The arrows

4. Every arrow on every board has the colour, the opacity and the shape the chosen board gives to arrows. No screen passes a colour of its own.
5. An arrow always means a move to play. On the game page the board shows the better move with one arrow, and the text names the move he played.

### The board screens

A *board screen* shows a board he plays or reads on: a training question and its verdict, a deck review, a line of a deck, a running game against Stockfish, the explorer, a game of his.

6. A board screen is exactly as high as the screen. Nothing scrolls on it, neither the page nor a box inside it, at 375×667, 375×812, 390×844, 430×932, 844×390, 768×1024 and 1280×800, insets included. The same holds on an installed iPhone app that iOS makes shorter than the screen by its status bar: 375×647, 375×762, 402×812 and 440×894, with the top inset at 0 and also with the inset still counted.
7. The brand bar, the tab bar and the bands leave a board screen. Each has a way out at its top left.
8. From top to bottom, a board screen holds one header row, the board, and a panel of at least 15rem. The board is as wide as the screen, up to 35rem, and gives up width only when the panel would otherwise fall under 15rem. It keeps one size for the whole session. When the screen is wider than it is high, the panel is beside the board.
9. Nothing covers the board during a session. The verdict takes the place of the question and the answers inside the panel. The promotion choice, the mark on a square and the animations stay on the board.
10. All the answers of a question are visible at once and each is at least 44 px high.
11. What does not fit in the panel opens in the app's sheet, over the board screen, and a sheet may scroll, because it holds only text or a list. This is the case of the explanation of an answer, the idea of a move and the full list of the explorer. A text with a source always offers its sheet, which holds the credit.
12. **Training.** The verdict shows the coach, right or wrong, the points, the answer and up to three lines of explanation. *Tout lire* appears when the explanation is longer or has a source, and the source is in the sheet.
13. **Explorer.** The panel shows the first three candidate moves and *Tous les coups (n)* when the book knows more than three, which opens the grouped list. A move tapped there is played and closes the sheet. Undo, restart and *Ajouter* stay in the panel. The name of the opening and the side switch stay visible.
14. **A game of his.** The panel holds the move buttons, two buttons that jump to the previous and the next blunder, one line that says what he played and what was better, the state of the analysis with its progress, and the main action. The list of blunders under the board is gone, since the jumps reach each one. The link to the site is kept, in the header, as the site's name.
15. **Deck review.** A name card shows its four names while he looks for the answer. After the answer, the name and the moves take their place, with the idea when the deck wrote one.
16. **Game against Stockfish.** A running game is a board screen of its own, with *Quitter la partie* at the top left and no section tabs above it.
17. The band that warns that this browser keeps no progress is not on a board screen. It is on the coach, and on the summary that ends a session.

### The other screens

18. The coach and the train screens do not scroll at 375×667 with the 20 px inset, with three missions, a flame at risk and the longest sentence of the coach. *C'est parti !* is wholly visible. A band that warns him, such as a paused sync, is wholly readable and does not change that. The band takes the place of the coach's sentence, so one voice speaks at a time, and the coach fades in without its jump. (agent, reversible) The same holds with two bands at once, and at the four heights of an installed iPhone app in behaviour 6.
19. The lists (games, decks, lines of a deck, progress, credits, settings) scroll, because they show nothing else.

### The words

20. A prompt gives only what the screen does not already say. The skill is known and the board is there, so no prompt says to touch, to play or to look. A screen reader still hears a full sentence where the short one would be ambiguous.
21. A prompt of at most three characters, such as a square, is drawn at display size.
22. Whose turn it is is said once, by a disc and *Aux Blancs* or *Aux Noirs*. On a screen with at most 720 px between its insets, a question that also has a prompt and answers keeps the disc alone, and a screen reader still hears the words. (agent, reversible)
23. The texts below replace the current ones, in French and in English. Any other text of the app that repeats a title, an icon or the button beside it goes by the same rule. (agent, reversible)

| Where | Today | Becomes |
| --- | --- | --- |
| Vision, a square to find | Touche la case a6 | a6 |
| Vision, a square to name | Sur quelle case est le cavalier blanc ? | Quelle case ? |
| Vision, a colour | De quelle couleur est la case a6 ? | a6, claire ou foncée ? |
| Vision, a knight | Un cavalier peut-il aller de a1 à b3 en un coup ? | Cavalier a1 → b3 ? |
| Vision, a bishop | Échiquier vide. Un fou peut-il aller de a1 à h8 en un coup ? | Fou a1 → h8 ? |
| Vision, a route | Échiquier vide. En combien de coups au minimum un cavalier va-t-il de a1 à b3 ? | Cavalier a1 → b3, combien de coups ? |
| Vision, a crossing | Un cavalier va de a1 à c5 en deux coups. Touche la case par où il passe. | Cavalier a1 → c5, par où ? |
| Vision, moves in the head | Joue ces coups dans ta tête : 1. e4 e5. Où est la dame blanche maintenant ? | 1. e4 e5. Où est la dame blanche ? |
| Problems, endgames | Les blancs jouent. Trouve le meilleur coup. + Trait aux Blancs | Aux Blancs |
| Reflex, checks | Combien d'échecs peux-tu donner ? | Tes échecs ? |
| Reflex, captures | Combien de prises peux-tu faire ? Compte chaque coup qui prend quelque chose, même un mauvais. | Tes prises ? |
| Reflex, danger | Combien de tes pièces et de tes pions sont en danger ? En danger veut dire… | Tes pièces en danger ? |
| Reflex, the move | Tu as tout regardé. Joue maintenant le meilleur coup. | Et maintenant ? |
| Blunders | Le coup que tu as joué ici n'est pas la réponse. Trouve mieux. | Trouve mieux |
| Openings | Quelle est cette ouverture ? | Quelle ouverture ? |
| Structures | Quel est ce type de position ? | Quelle structure ? |
| Openings, the verdict | C'est Caro-Kann Defense. Coups : 1. e4 c6. | 1. e4 c6 |
| Vision, the verdict of a square | b8 est au croisement de la colonne b et de la rangée 8. | nothing, the board shows it |
| Train, a skill with no rating | pas encore connu | nothing |
| Games, all analysed | Toutes tes parties sont analysées. | nothing |

What a reflex question counts, and what *en danger* means, is said in its verdict.

### The missions

24. Only a right answer moves a mission (his words, 2026-12-22). A card missed then found the same day counts once, when it is found, also when it comes back in the same session. Points, flame, ratings and the scheduler do not change, so a find on the return of a card is remembered on the device for the day and never enters the review log. (agent, reversible)

## Out of scope

- The content of the cards, the scheduler, the ratings and the points.
- The drawings and the colours of La Veillée.
- The import of games.
