# A table playing with the expansion counts its cards

## Perspectives confronted

- [x] **Client / business** — the operator set the success figure, one finished game with the expansion within 30 days (2027-01-01).
- [x] **Product** — the operator chose how a table says it plays with the expansion (2027-01-01).
- [x] **Tech-lead** — the operator lifted the limit of eight players, which the deck size now drives (2027-01-01).
- [x] **Developer** — the operator ruled what happens when the deck runs out, ten rounds with the highest card count repeated (2027-01-01).
- [x] **Designer** — the operator picked the place of the switch on a mockup that also showed the ten cards (2027-01-01).

## Why

A table that adds the Skull King expansion to its deck cannot enter its bonuses
today, so its scores are wrong. The smallest change that meets it: one switch on
the home screen, and four more bonus kinds in the games that turned it on.

- **Output metric:** the table uses the app for its expansion games, read by the
  *Success* figure.
- **Input metrics:** a table turns the switch on, enters each of the four cards
  in one tap, and closes round 10 with the right total.

## Result

Home, results and correction sheet, as on the mockup the operator saw on
2027-01-01 (a picture sent in the chat). Anyone who opens the app sees it.

- **Home.** A square left of `Jouer`, with the Lucide `compass` and the word
  "Extension", off on a new phone. `aria-pressed` carries its state.
- **Results and correction.** The 8, the 7, First Mate Con and Davy Jones follow
  the loot, only in a game with the expansion. They behave as the six others.
  The badge of the 7 reads `−5`, then `2×−5`.
- **Scores.** The ranking scrolls in its tab above eight players.

## Behaviours

1. A game created with the switch on is a game with the expansion for ever, on
   every phone. The switch cannot change once the game exists.
2. The phone remembers the last choice for the next game it creates.
3. A rematch keeps the expansion of the game it follows.
4. In a game with the expansion each of the four kinds adds its points on a made
   bid, and nothing on a missed one.
5. A game without the expansion shows six cards, scores as before, and the API
   refuses one of the four kinds, or a seventh pirate, with `value-out-of-range`.
6. A table seats three players or more, with or without the expansion, up to one
   card each: 70 without, 93 with. The home screen stops adding at that number.
7. Round N deals `min(N, floor(deck / players))` cards, where the deck is 70
   without the expansion and 93 with it. Ten rounds are always played.
8. Above eight players the colours repeat in the order of `PLAYER_COLORS`. The
   pirate and the name tell two players of one colour apart.
9. Every game stored before the change reads as a game without the expansion.
10. Two phones counting two different cards of one player at the same instant
    both land, so a bonus write carries only the kind it changes.

## Rules

Source: the publisher's [expansion rulebook](https://cdn.shopify.com/s/files/1/0565/3230/4053/files/Skull_King_Expansion_Rulebook_Web.pdf), read 2027-01-01.
Maximum counts are derived from the pack contents it lists.

| Card | Points | Maximum per round | Rulebook |
| --- | --- | --- | --- |
| Expansion 8 captured | +5 | 4 | p. 4 |
| Expansion 7 captured | -5 | 4 | p. 4 |
| First Mate Con taken by the Skull King or a Mermaid | +30 | 1 | p. 7 |
| Sea Monster captured by Davy Jones | +20 | 3 (Kraken, White Whale, Spotted Stingray) | p. 9 |

- All of them, the -5 included, count only on a made bid (p. 10).
- A 0/14 earns nothing when captured (p. 5), so it has no button.
- Mary Thorne is a pirate (p. 6), so the pirate-by-Skull-King maximum goes from
  6 to 7 in a game with the expansion.
- With every expansion card, up to nine players play the full ten rounds (p. 3),
  so eight players are dealt 10 cards in round 10 instead of 8.
- The full deck with the expansion is 93 cards, 74 of the base game (70, the
  Kraken, the White Whale and two loots) and the 19 playable ones of the pack.
  `floor(93 / 9)` is 10, which agrees with the rulebook's nine players. Ten
  players reach 9 cards, twelve reach 7. Above nine players, the rulebook still
  plays ten rounds and repeats the highest card count (p. 3).
- A trick holding only non-winning special cards is discarded (p. 11). The
  existing discard toggle removes that trick.

## Questions, Options and Decisions

| Question | Options, and why each refused one was refused | Decision (date) | Decided by |
| --- | --- | --- | --- |
| How does the app know the table plays with the expansion? | Always shown: ten bonus cards for every table, and a wrong card count at eight players. A switch during the round: one more button on a dense screen, and the card count could change mid-game. | A switch on the home screen, before `Jouer`. The phone remembers it for the next game (2027-01-01) | operator |
| How many players can sit at the table? | Stay at eight. Nine with the expansion only. | As many as the table wants, and the app computes the most rounds that table can play (2027-01-01). The card count is the part computed, see the next row. | operator |
| What happens when the deck runs out before ten growing rounds? | Stop at the last growing round, such as 7 rounds at twelve players: it leaves the rulebook, and shortens today's eight-player game from 10 rounds to 8. | Ten rounds, as the rulebook: the highest card count repeats. Twelve players with the expansion play rounds 7 to 10 at 7 cards (2027-01-01) | operator |
| Where does the switch sit on the home screen? | A full-width row above `Jouer`: clearer the first time, but it takes a row from the player list. | A square with a compass and the word "Extension", left of `Jouer`, lit in gold when on (2027-01-01, on a mockup at 375 px) | operator |
| Where do the four new cards sit on a player's results card? | A second strip or a sheet: both lengthen the card or hide the bonuses. | After the loot, in the row the sixth bonus already opens. At 375 px ten cards fill two rows of five and the card keeps its height (measured on the mockup) | session, shown to the operator |
| What does the ranking do above eight players? | Leave it: at twelve players `Rejouer` is cut at 375x667 (measured). | The ranking becomes the one scrolling list of its tab, with the footer always in view | session |
| Which deck size when a table leaves some optional cards out? | Ask which cards were added: a second setting for a case that changes one round at nine players or more. | 93, every playable card of the pack | session, shown to the operator |

**Out of scope:** the pirate powers, Mary Thorne's included, which never change a
score; the two-player rules; a choice of individual expansion cards.

## Needs from the operator

None. No secret, console, right or dispatch: the change is one migration and the usual deploy of skull-king.

## Go

Not given.

## Decided after the go

| Decision | Refused option | Why |
| --- | --- | --- |

## Architectural choices

None. No dependency, no secret, no column an external service drives.

## Changes

### Types / domain model

```ts
type BonusKind = /* the six of today */
  | 'expansionEight' | 'expansionSeven' | 'firstMateCaptured' | 'seaMonsterByDavyJones';

// GameView gains
hasExpansion: boolean;
// POST /api/games gains
hasExpansion?: boolean; // missing reads as false
```

### Database changes

Every column is nullable, because DSQL adds no column with a constraint. `null`
reads as no expansion, and as no card. Every insert writes the value.

```sql
ALTER TABLE game ADD COLUMN has_expansion boolean;
ALTER TABLE round_entry ADD COLUMN expansion_eight integer;
ALTER TABLE round_entry ADD COLUMN expansion_seven integer;
ALTER TABLE round_entry ADD COLUMN first_mate_captured integer;
ALTER TABLE round_entry ADD COLUMN sea_monster_by_davy_jones integer;
```

### Records

No new table.

### Card images

First Mate Con and Davy Jones come from the publisher's expansion rulebook, pages
7 and 9, 187 px wide and drawn at 44 px. It shows no picture of a 7 or an 8, so
the app draws those two as a number on a coloured card. `CREDITS.md` names the
source.

### Test strategy

- **Unit tests.** One per behaviour 2 and 4 to 9 on the domain and site cores.
- **API tests.** Behaviours 1, 3, 5, 9 and 10, in `games.controller.test.ts`.
- **Screen walk.** `pnpm screens skull-king` gains a home with the switch on, and
  results, correction and scores at twelve players with the expansion.
- **Visual validation.** Each bullet of *Result*. It proves no output metric.

## Production strategy

### Analytics

The wide event of a game's creation carries `hasExpansion` and the player count.

### Success

| What people do | Query | Baseline (value, date) | Threshold | Checked how many days after production |
| --- | --- | --- | --- | --- |
| Finish a game with the expansion | `SELECT count(*) FROM game WHERE has_expansion AND phase = 'finished'` | 0 (2027-01-01, run with an empty stand-in, and production holds no game at all) | 1 | 30 |

### Zero-defect strategy

A refused bonus answers the existing `value-out-of-range`. Unexpected errors reach
the app's existing error reporting. No new alert.
