# A coach that makes me better at chess, one short session at a time

## Perspectives confronted

The operator answered on 2026-12-22, then asked for the whole feature in one night. Each call the agent took after that is marked "agent, reversible".

- [x] **Client / business.** The operator is the client. The coach exists to make him progress. Reaching 1500 is his own goal and not the coach's (his words, 2026-12-22).
- [x] **Product.** He listed the seven skills, the coach, the ratings, the import of his games, the points and the flames. He then accepted replayed blunders, the look before each move and basic endgames, and asked for time management only when a need is detected.
- [x] **Tech-lead.** He asked for everything at once with parallel agents. The agent keeps the event log, the scheduler, Stockfish and the decks, and adds no table and no dependency.
- [x] **Developer.** Every rule lands in a pure file with tests. The two game sites are replaced by recorded shapes in the tests, because Chess.com refused this environment's bulk read (measured, HTTP 403).
- [x] **Designer.** He asked for "high dopamine", then for several designs he can swap, and accepts that everything changes (2026-12-22). The designs ship in the app instead of as mock-ups, and he picks in the settings.

## Why

The operator plays about 1,300 in rapid and blitz and wants to progress. The app only drills openings, its home reads "0 due, 10 new, Start", and production holds no review at all (measured on 2026-12-22 through `scripts/db-read.sh`). Only 7 of his 535 losses ended before move 15 (measured in November, `opening-trainer/spec/spec.md`), so openings alone will not move his level.

- **Output metric.** His rapid and blitz ratings on Chess.com. They move over weeks and no gate asserts them.
- **Input metrics.** (a) He opens the app and starts the coach's first mission in one tap. (b) Each of the nine skills has a session that ends on a summary with points. (c) His games import, and a blunder found in one comes back as a card.
- **Field observation.** He plays bullet for fun (his words, 2026-12-22), so the coach never nags him about bullet.

## Result

Four tabs, each at least 44 px high. **Coach** is the home.

```
┌────────── 375 px ──────────┐  ┌────────────────────────────┐
│ Borsouvertures          ⚙  │  │ Tactics · 3/8     combo ×3 │
│ [coach]  "Two of your      │  │      [ board ]             │
│  blunders are waiting."    │  │ Black played Qb2           │
│ 🔥 6   today 60/100  Lv 4   │  │ Find the best move         │
│ ── Today's missions ────── │  │ ── after the answer ────── │
│ ☐ Replay your blunders 0/3 │  │ +10  why it works          │
│ ☐ Solve problems      0/8  │  │ [ Show ]          [ Next ] │
│ ☐ Name the opening    0/5  │  └────────────────────────────┘
│ [ Start the first mission ]│
├────────────────────────────┤
│ Coach Train Games Progress │
└────────────────────────────┘
```

- **Coach.** The drawn coach with one sentence chosen by rules, the flame, the level, the points and three daily missions.
- **Train.** One tile per skill with its rating, then *Opening decks* and *Explore*, which keep their screens unchanged.
- **Games.** Import, the list of games, the analysis of one game, and a way to the opening ratings, which live under Progress.
- **Progress.** The rating per skill, the opening ratings in games against in training, the streak, the points, then the retention and accuracy the Stats screen shows today.
- **Audience.** Public at `borsouvertures.borso.fr`, like today. Games stay on the device.

## Use cases / edge cases

```mermaid
flowchart LR
  G[Chess.com and Lichess] -->|browser, one request at a time| S[(games on the device)]
  S --> K[Stockfish in the browser] --> B[blunder cards]
  C[content files and Lichess problems] --> T[training cards]
  B --> T
  T -->|answer| E[(review events, synced)]
  E --> R[ratings, points, flame, missions]
  S --> R
  R --> A[coach's sentence and missions]
  A --> T
```

### Behaviours

1. **Home.** The app opens on Coach. The coach says one sentence. Three missions show their progress. The main button starts what the coach just proposed, and otherwise the first unfinished mission.
2. **Session.** A session asks up to its card count. Each card has one or more steps: play moves on the board, choose one answer, or tap squares. A card is recalled only when every step is right the first time. The right answer and its explanation show after each card. For a chess word the definition is the explanation.
3. **Spaced return.** A missed card comes back once later in the same session, and again on the day the scheduler sets. Due cards come before unseen ones.
4. **Problems.** Lichess problems picked near the reader's problem rating, by themes.
5. **Endgames.** Lichess endgame problems, plus basic positions with the rule to remember (opposition, square of the pawn, Lucena, Philidor, basic mates).
6. **Openings.** A position is shown, the reader picks its name among four. The full book is used, common openings first. The answer shares its card with the name cards of today.
7. **Position types.** A position is shown, the reader picks its type among four (isolated queen pawn, minority attack, opposite castling, and so on), then sees the typical plans.
8. **Strategy.** A position is shown. The reader picks the best plan among several, then why among several reasons. The why is asked even when the plan was wrong, after the right plan is shown.
9. **Words.** A chess word or its definition, four choices, with a board when the word can be drawn.
10. **Vision.** Name a square, tap a square, say its colour, knight routes, and find a move after two moves played without seeing them on the board.
11. **The look before a move.** On a real position, count the checks, count the captures, count your pieces in danger, then play the move.
12. **Import.** The reader types his Chess.com or Lichess name. Games arrive newest first, month by month, with visible progress, and he can stop and resume. A later visit reads only what is new.
13. **Analysis.** Stockfish reads a game in the browser and marks the reader's blunders. All cadences are read, newest first, and a rapid or blitz game goes ahead of a bullet game of the same week. The reader sees the count and opens each position.
14. **Blunder cards.** Each blunder becomes a card: the position before it, and the best move to find. Any move about as good as the best is accepted.
15. **Ratings.** Each skill has a training rating replayed from the answers. Each opening has a game rating (performance over his games) and a training rating, each with its number of games or answers. Views: all openings, one opening, the last 20 games.
16. **Gap.** When an opening does much better in training than in games, or the reverse, the coach gives an advice or congratulates.
17. **Looks.** The settings offer several complete designs of the app and several coach characters. A choice applies at once on every screen, and the device keeps it. The board and the pieces are two more choices, independent of the look, which brings its own by default.
18. **Clock.** When rapid or blitz games show a time problem, the coach says so with the figure. Otherwise nothing about time shows.
19. **Reward.** A right answer gives points and grows a combo. A day keeps the flame when its points reach the daily goal, about 10 minutes of work, and Coach and the session summary show the points against it. The goal reached, a finished mission and a new level each get one short celebration. Points come only from right answers and from games whose blunders were all replayed.

20. **Logo.** The browser tab, the installed icon and the top bar show the new mark.
21. **Board.** On a phone, a tap or a drag plays a move at once, without a jump, a flash or a lost piece, in every place the board appears. A move played during an animation is never lost.

### Edge cases

- No game imported. The missions use the other skills, and the game ratings invite to import.
- Fewer than 5 games in an opening. The rating shows as not known yet, with the count.
- A skill with fewer than 5 answers shows its rating as provisional.
- A blunder card synced from another device whose game is not on this one is skipped.
- Offline. Every drill works. Import says it needs the network.
- A game with no clock data, a variant or a game under 10 moves is kept out of what it cannot feed. A game under 10 moves counts neither in an opening's rating nor in the clock advice.
- `prefers-reduced-motion`. Celebrations show without motion.

### Error cases

- Unknown player name. The screen says so and keeps the field.
- The site refuses or limits (403, 429). The import stops, keeps what it has, says when to retry and never retries by itself.
- Stockfish cannot load. The game stays not analysed, with a retry button.
- The browser store cannot open. The existing "progress not kept" banner shows.

## Questions, Options and Decisions

| Question | Options | Decision (date) |
| --- | --- | --- |
| Start from zero? | (a) Rewrite. (b) Keep the engine, replace the home. | **(b), proposed to the operator 2026-12-22, who asked for the whole of it.** |
| Which goal does the coach follow? | (a) 1500 by the 31st. (b) Progress. | **(b), operator, 2026-12-22.** No countdown and no target rating appear. |
| What is "my opening rating"? | (a) Games. (b) Training. (c) Both. | **(c), operator, 2026-12-22**, with an advice or a congratulation on a large gap. |
| How are the two compared, when bullet games sit 300 points below? | (a) Raw numbers. (b) Each against its own average. | **(b), agent, reversible.** The game side is the performance minus his own rating in the same games. The training side is the opening's rating minus his overall opening rating. A gap of 100 with 8 games and 8 answers speaks. |
| How is a game performance computed? | (a) Linear formula. (b) Glicko. | **(a), agent, reversible.** Average opponent rating plus 400 × (wins − losses) ÷ (games + 4). The four extra games count as draws, so five wins in a row do not read as a 400 point lead. It is readable and needs no state. |
| What is a training rating? | (a) Percent. (b) Elo against the card's difficulty. | **(b), agent, reversible.** Start 1200, K 40 for the first 20 answers then 20. The first answer to a card on a day counts. |
| Do bullet games count? | (a) Yes, for openings and blunders. (b) Rapid and blitz only. | **(a), operator, 2026-12-22.** A blunder played with under 10 seconds left makes no card. The 10 seconds are the agent's guess. |
| What is a blunder? | (a) Fixed centipawns. (b) A drop in winning chances. | **(b), agent, reversible.** 15 points of winning percentage or more, from a position not already lost (20% or more). |
| Is there an anti-tilt? | (a) A message when he opens this app. (b) A push notification, which needs a server polling Chess.com. (c) None. | **(c), operator, 2026-12-22.** |
| Which cadences trigger clock advice? | All, or rapid and blitz. | **Rapid and blitz, agent**, because bullet is his leisure (operator, 2026-12-22). |
| How fast may the import read? | Parallel, or one request at a time. | **One at a time, 4 s apart, agent.** Chess.com refused a fast series of 13 requests (measured 2026-12-22). 4 s is a guess. Finished months are read once. |
| Where do answers go? | A new table, or the review event log. | **The log, agent.** See the ADR below. |
| Who writes strategy, position types, words and basic endgames? | A paid model at runtime, or content files. | **Content files, agent**, in French and English. A gate checks legality and Stockfish checks every strategy answer that is a move. |
| What keeps the flame? | (a) One answer, no change. (b) A daily goal in points. | **(b), operator, 2026-12-22**, sized for 10 minutes. The three missions together reach it. A new rating or a new formula never changes the points of a past day. An answer that a second device sends late still counts on the day it was given, and a card or a game it had already finished pays on that earlier day. |
| Is the logo part of it? | (a) Keep it. (b) Redraw it. | **(b), operator, 2026-12-22.** The pawn of the default look, for the browser tab and the home screen icon, readable at 16 px. The top bar shows the pawn of the look in use. |
| Which design? | (a) One chosen on a mock-up. (b) Several complete looks in the app, swapped in the settings. | **(b), operator, 2026-12-22.** The four are Arcade, Autocollants, La Veillée (default, his choice) and Grenadine. The red, black and white poster is dropped, at his word. Each look brings its pawn, who is the coach and the mark. A look changes tokens and decoration, never the content or the place of an action. |

**Out of scope:** anti-tilt, push notifications, playing a full game against the coach beyond the deck game, a language model, synced games, sign-up, leagues against other people, chess variants.

## Architectural choices

| ADR | Decision | What it constrains downstream |
|---|---|---|
| [ADR-2026-12-22T0107](../../../../adr/2026-12-22T0107-borsouvertures-training-answers-are-review-events.md) | Every training answer is a review event with a new card kind. Ratings, points, levels and missions are replayed | No table, no migration. A card id is permanent. |
| [ADR-2026-12-22T0108](../../../../adr/2026-12-22T0108-games-are-fetched-by-the-browser-and-stay-on-the-device.md) | The browser reads Chess.com and Lichess, and games stay on the device | No server job. Each device imports for itself. |

## Changes

### Types / domain model

The plan holds the shared types. The names are **training card** (one question of a session), **step** (one thing asked inside it), **skill** (what it trains), **training rating**, **game rating**, **mission**, **points**, **level**, **combo**, **played game**, **blunder**.

Values shown before anyone touches them: a new reader sees level 1, 0 points, a flame of 0 and ratings marked as unknown, "not known yet" on Train and "?" with "no answer yet" on Progress. The name fields are empty.

### Database changes

None.

### Records

No table is created.

### Test strategy

- **Unit tests.** Every rule sits in a `*.core.ts` or `*.utils.ts` file, under the existing coverage and mutation gates.
- **Content gate.** A test loads every content file. It fails on an illegal position, a missing language, a choice list without exactly one right answer, or a duplicate id.
- **Visual validation** walks behaviours 1 to 21 at 375 × 812, with games served from recorded shapes. It drives input metrics only.
- **Technical validation** reads the diff against this spec.
- **Gap.** The import against the live Chess.com cannot be tried from here, because the site refuses this environment.

## Production strategy

### Analytics

**Input metrics**, as product events: `training_session_started`, `training_session_completed`, `mission_completed`, `games_imported`, `game_analysed`. Success is one completed session a day over a rolling week, read from `review_event`.

**Output metric.** His rapid and blitz ratings, read on Chess.com by hand each month.

### Zero-defect strategy

- `GameImportFailedError`, tagged with the site and the HTTP status, on a refusal or an unreadable answer. An unknown player is not reported.
- `StockfishLoadFailedError` exists and keeps its tags.
- Alerting stays the application's existing Sentry rule.
