# Learn an opening line by line

Tier 2, one application, no table, no dependency.

## Perspectives confronted

The operator answered on 2026-12-25. Each call the agent took is marked "agent, reversible".

- [x] **Client / business.** The operator is the only reader. « Les reconnaître ça va mais l'apprentissage des lignes ne fonctionne pas agréablement » (his words).
- [x] **Product.** He chose a guided pass, then a pass from memory, then reviews of whole lines. He keeps traps and names in the daily review.
- [x] **Tech-lead.** The review log, the card ids and the scheduler stay as they are, so no past answer is lost (agent, reversible).
- [x] **Developer.** What a line owes, and when it is learned, are pure rules read from the log (agent, reversible).
- [x] **Designer.** The board screen and the deck page of today carry it, with no new look (agent, reversible).

## Why

He wants to know his openings when he plays. Today a line is never taught.

- **Output metric.** The share of deck moves recalled on the first try, on days after the line was learned. *Progrès* already shows it per deck. No gate asserts it.
- **Input metrics.** (a) From a deck page, one tap starts the next line to learn. (b) A line goes from its first move to its last with no tap between two moves but his own. (c) A move is never asked before it has been shown.
- **Field observation**, seen in the local app on 2026-12-25 with a new reader at 375×812:
  - The first card asks for a move he was never shown. *Montrer* marks it with a red cross and stores a miss.
  - Each move is a card of its own. He taps *Suivant* after each, and after four cards the session leaves the line for a name of another opening.
  - The Scandinavian deck says 105 new cards and « plus de nouvelle carte aujourd'hui », with its button disabled. The ten new cards of the day all belong to the first deck of the list.
  - The *Lignes* tab replays a line without asking anything, and nothing leads from it to the review.
  - The production review log is empty (read on 2026-12-25 through `scripts/db-read.sh`), so no synced progress can be lost by the change.

## Result

```
Deck page                      Guided pass                 From memory
┌──────────────────────┐  ┌──────────────────────┐  ┌──────────────────────┐
│ ‹ Contre-gambit Albin│  │ ✕ Lasker Trap    4/8 │  │ ✕ Lasker Trap    4/8 │
│ [Lignes][Pièges][Jouer] │ [board, arrow d5-d4] │  │ [board]              │
│ 3 / 13 apprises      │  │ 3... d4              │  │ À toi                │
│ ✓ Main line 5. g3    │  │ Pion noir en d5 va…  │  │ Les Blancs ont joué… │
│ ✓ Main line 5. a3    │  │ IDÉE  …              │  │                      │
│   Lasker Trap      › │  │                      │  │ [ Montrer ]          │
│ [ Apprendre ]        │  │                      │  │                      │
└──────────────────────┘  └──────────────────────┘  └──────────────────────┘
```

**Audience:** the operator, in the app.

## Behaviours

### The deck page

1. The page opens on *Lignes*. Each line shows whether it is learned. The page says how many are, out of how many.
2. *Apprendre* starts the first line of the deck that is not learned. A tap on any line starts that one. Neither depends on the number of new cards per day or on another deck, so every deck can always start.
3. When every line is learned, the button is *Réviser* and plays the lines due in this deck, or the one played longest ago when none is due.
4. The deck's traps start from this page too. *Jouer* stays. The line stepper stays reachable from the line's session, as *Revoir la ligne* on its last screen. A line he added from Explore keeps *Retirer* in the header of its session. *Noms d'ouvertures* has no line, so its page is one *Réviser* button with no tab. (agent, reversible)

### The guided pass

5. A line that is not learned starts with the guided pass. The opponent's moves play alone. At each of his turns an arrow shows the move, with its notation and its idea, and he plays it on the board. His move leads to the next turn with no other tap.
6. Any other move goes back to its square, the arrow stays, and nothing is counted against him. The guided pass writes nothing to the review log and gives no point.
7. The guided pass leads by itself to the pass from memory, on the starting position of the same line. The screen says which pass he is in.

### From memory

8. He plays the whole line in one go with no arrow. The opponent answers alone.
9. A wrong move is marked, then the right one is shown with its idea. He plays it himself and the line goes on. *Montrer* does the same, and counts as a miss too. The move he missed is asked again from its position at the end of the line.
10. The line is learned once each of his moves has been answered in a pass from memory. A line left halfway keeps the answers given, is not learned, and starts again at its first move.
11. The end of the line says how many moves he knew, and offers the next line to learn, or the next one *Réviser* would play once all are learned. Leaving is always one tap.

### The daily review

12. *Aujourd'hui* plays the learned lines that hold a due move, each from its first move in one go, under the rules of the pass from memory. A move of a line that is not learned never comes in the daily review. One pass covers every due move the line holds, and a line whose due moves were all played earlier that day is not asked.
13. A line he added from Explore comes back the day after, as today. When he has not learned it yet, it starts with the guided pass.
14. After the lines come the traps and the names, due ones first, then new ones within *Nouvelles cartes par jour*. That number no longer counts moves. A deck's traps enter the daily review once he has learned one of its lines. (agent, reversible)
15. *Aujourd'hui* counts the lines to review, and the cards, which are the traps and names due plus the new ones. The list of decks says how many lines are learned out of how many, and the summary of a session says what comes back tomorrow in lines and cards. (agent, reversible) With nothing left it says so and offers a line to learn.

### The log

16. A pass from memory stores the first answer each move gets that day, and every miss. A move already answered that day stores nothing more when he knows it, so the first moves that many lines share count once a day. (agent, reversible: storing only due moves made the review about two and a half times as heavy in a simulation with the app's scheduler, 193 to 223 moves a day against 69 to 79. The reader is modelled, so only the ratio is trusted.)
17. Card ids and events keep their shape. Answers stored before this change still count, and a line whose moves all have one is learned.

### Everywhere

18. Every session screen is a board screen under behaviours 6 to 11 of [one-glance-screens](../../one-glance-screens/spec/spec.md), at each size listed there, in French and in English. The notation follows the language.
19. No evaluation bar shows during a pass, since it would give the move away.

### Edge and error cases

- Two lines that share their first moves: the guided pass still shows them, because the line is learned as a whole.
- Leaving during the opponent's move plays nothing afterwards.
- A browser store that cannot open keeps the session in memory, with the banner of today.
- A deck he empties, or a line he removes, leaves the counts and the review without an error.

## Questions, Options and Decisions

| Question | Options | Decision (date) |
| --- | --- | --- |
| How is a line learned? | (a) Guided, then from memory. (b) From memory at once. (c) One move per card, repaired. | **(a), operator, 2026-12-25.** |
| Do traps and names stay in the daily review? | (a) Out of it. (b) Still mixed in, after the lines, within the daily number. | **(b), operator, 2026-12-25.** |
| Is "learned" stored? | (a) A new record. (b) Read from the review events. | **(b), agent, reversible.** The log already syncs and merges by id. |

**Out of scope:** translating the names of the lines, new lines or decks, changing the scheduler, the *Ouvertures* training, the game against Stockfish.

## Architectural choices

None. No dependency, secret or column is added, and the log keeps the shape its ADRs give it.

## Changes

- **Types.** A line pass is `{ deckId, line, mode: 'guided' | 'memory', ply, missedMoves }`, in memory only. Whether a line is learned or due is a projection of the review events.
- **Database.** None.
- **Vocabulary.** *Learned line*, *guided pass* and *pass from memory* enter `VOCABULARY.md`. `DESIGN.md` follows the deck page and the session.

### Test strategy

Each behaviour has a test that fails when it is false, on the pure rules first. `/visual-validation` walks behaviours 1 to 15 and 18 at the listed sizes. No manual sweep.

## Production strategy

The existing product events stay. One is added when a line is learned, with its deck. Errors keep today's classes and tags.
