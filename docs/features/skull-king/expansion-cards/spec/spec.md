# A table playing with the expansion counts its cards

Page: https://claude.ai/artifact/Lhv6LqAcXQWepBJ7B3qEhZ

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

Mockups: https://claude.ai/artifact/Lhv6LqAcXQWepBJ7B3qEhZ, tab "Résultat". Home with the switch on, and a
results card with the four cards lit. Anyone who opens the app sees the result.

- **Home.** A square left of `Jouer`, with the Lucide `compass` and the word
  "Extension", off on a new phone. `aria-pressed` carries its state.
- **Results and correction.** The 8, the 7, First Mate Con and Davy Jones follow
  the loot, only in a game with the expansion. They behave as the six others.
  The badge of the 7 reads `−5`, then `2×−5`. Lit, each has the `−` button under
  it, which the mockup leaves out. The 8 is green and the 7 red. The ten cards
  take two rows at every width, 320 px included (measured).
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
    both land. Today they do not: the site sends all six counts
    (`bonus-count.core.ts`, `ScoringScreen.tsx`, `EntryCorrectionSheet.tsx`), so
    the later write erases the other. A bonus write now carries only its kind.
11. Two phones changing the same card of one player at the same instant: the
    first lands, the second is refused and its author is told. A bonus write
    carries the count its author saw, and a mismatch answers a new error code
    with its French and English text. Tests play both orders.
12. The expansion is remembered on the tap. Turned off with more players seated
    than the base deck holds, it keeps them and disables `Jouer`; the API refuses
    that game too. The phone remembers at least the whole last table.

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
  White Whale toggle removes that trick. When such a trick and a White Whale
  discard both happen in one round, the Kraken toggle removes the second.

## Questions, Options and Decisions

| Question | Options, and why each refused one was refused | Decision (date) | Decided by |
| --- | --- | --- | --- |
| How does the app know the table plays with the expansion? | Always shown: ten bonus cards for every table, and a wrong card count at eight players. A switch during the round: one more button on a dense screen, and the card count could change mid-game. | A switch on the home screen, before `Jouer`. The phone remembers it for the next game (2027-01-01) | operator |
| How many players can sit at the table? | Stay at eight. Nine with the expansion only. | As many as the table wants, and the app computes the most rounds that table can play (2027-01-01). The card count is the part computed, see the next row. | operator |
| What happens when the deck runs out before ten growing rounds? | Stop at the last growing round, such as 7 rounds at twelve players: it leaves the rulebook, and shortens today's eight-player game from 10 rounds to 8. | Ten rounds, as the rulebook: the highest card count repeats. Twelve players with the expansion play rounds 7 to 10 at 7 cards (2027-01-01) | operator |
| Where does the switch sit on the home screen? | A full-width row above `Jouer`: clearer the first time, but it takes a row from the player list. | A square with a compass and the word "Extension", left of `Jouer`, lit in gold when on (2027-01-01, on a mockup at 375 px) | operator |
| Where do the four new cards sit on a player's results card? | A second strip or a sheet: both lengthen the card or hide the bonuses. | After the loot, in the row the sixth bonus already opens. At 375 px ten cards fill two rows of five and the card keeps its height (measured on the mockup) | session, shown to the operator |
| What does the ranking do above eight players? | Leave it: at twelve players `Rejouer` is cut at 375x667 (measured). | The ranking becomes the one scrolling list of its tab, with the footer always in view. The invite screen's players get the same treatment. The round grid keeps its sideways scroll, with the round number held in view | session |
| Which deck size when a table leaves some optional cards out? | Ask which cards were added: a second setting for a case that changes one round at nine players or more. | 93, every playable card of the pack | session, shown to the operator |

**Out of scope:** the pirate powers, Mary Thorne's included, which never change a
score; the two-player rules; a choice of individual expansion cards.

## Needs from the operator

None. No secret, console, right or dispatch: the change is one migration and the usual deploy of skull-king.

## Go

« Oui go » (operator, 2027-01-01), to: « Go ? Je construis, je merge la pull
request, je déploie Skull King en production, je lance le kaizen dans une autre
session et je programme la vérification du succès 30 jours après, sans te
reparler. »

## Decided after the go

| Decision | Refused option | Why |
| --- | --- | --- |
| A bonus write carries `seenBonuses`, the count its author saw for each kind it writes. A mismatch answers 409 `bonus-changed`: « Un autre téléphone a changé cette carte. », "Another phone changed this card." | The revision of the game as the thing seen | A revision changes at every write, so two phones on two different cards would refuse each other, against behaviour 10 |
| `bonuses: null` needs the count seen of every kind of that game. A kind written without one answers `value-out-of-range` | Let `null` clear without a count seen | It would erase another phone's card in silence. The site never sends `null` |
| From 32,000 bytes, the socket sends a short notice and each phone reads the game again | Send the whole view whatever its size. Cap the table below 35 players | Behaviour 6 seats up to 93. The view measures 132,660 bytes at 35 players on a stub, over the 128 KB a message may weigh, so the write would be stored and its author told it failed. A cap would undo the operator's choice. 32,000 stays under the 32 KB of one frame |
| A refused write stays shown until the next tap, and the phone reads the game again. It also shows once the correction sheet is closed | Show the error of the last tap only | Two quick taps hide the refusal of the first, and behaviour 11 says its author is told |
| A refused round write also shows when it lands after the player left the results, such as a card tapped just before the round is validated. Opening another screen or another score counts as the next tap | Keep the refusal in the screen that sent the write | The results close at that tap, so the refusal would be dropped and behaviour 11 says its author is told |
| Above eight players the round grid keeps the column width it has at eight, and scrolls sideways | Leave the grid as it is | The spec says it keeps its sideways scroll, but its columns shrink to fit instead (read in `ScoreGrid.tsx`): 29 px each at twelve players on 375 px, computed |
| In the correction of an expansion game, the two ability cards sit right of the bonuses at every height, and an open one shows its two buttons under them | Keep the abilities on a row of their own | With ten cards lit and an ability open, the sheet ran 17 px over at 375x553 and 14 px over at 375x667 (measured). The ten cards always take two rows, which leaves that column free |
| A refused correction shows above the sheet, in every game, as it does on the pirate sheet | Leave it inside the sheet | Ten lit cards leave it no room inside on the smallest phone |
| Every other bonus maximum stays as it is with the expansion | Raise others with the pirate one | The rulebook adds one pirate and no mermaid or Skull King |
| Above `Jouer`, a line says why it is disabled: « 3 joueurs minimum » or « 70 joueurs maximum » | Disable it with no reason shown | The data fetching standard asks for that line beside a disabled submit. It leaves once the table can play |
| A bid, tricks, a missed mark and an ability also carry what their author saw, `seen`. Another value stored meanwhile answers 409 `bid-changed`, `tricks-changed` or `ability-changed`, in the same footer as `bonus-changed` | Leave the last write win on those cells, as before this feature | The concurrency rule of the backend standard wins over a spec that says otherwise, and the technical validation found the defect |
| Two phones writing the same bid or tricks both land | Refuse the second, as for a card | Both want the same value, so nothing is lost. Two taps on one card are two cards, so there the second is refused |
| Tricks set to the bid also compare the bid and Harry's adjustment, and a bid or an adjustment on a made bid also compares the missed mark. An explicit count and a bid stay independent | Compare only the cells a write names | A made bid stores no count, its tricks are read from the bid. Bid 2 corrected to 3 on one phone and the tricks to 2 on another stored 3 tricks for +60 instead of -10, and nobody was told |
| A refusal names the player and what was typed: « Hugo, annonce 3 : trop tard », "Hugo, bid 3: too late". It replaces « Un autre téléphone a changé cette carte. » and its three variants | Keep the sentence that names neither. Add what changed, such as « annonce changée » | The concurrency rule asks for the name of the thing and the value typed. With a name of 16 letters, « annonce changée » runs 13 px over one line at 375 px (measured) and « trop tard » fits |
| A change to a player writes only the field changed, with the name, colour and pirate its author saw. Two fields both land. One field changed meanwhile to another value answers 409 `player-changed` | Keep the last write, as before this feature. Compare the pirate part by part | The concurrency rule has no exception for players, and each change rewrote the name, the colour and the pirate together. The pirate is stored as one value |
| The refusal of a player change stays until the next tap, on the next screen too | Show it on the invitation only | « Manche 1 » tapped right after a rename closes the invitation before the answer, so its author would not be told |
| The open pirate sheet shows what another phone changed as soon as its own change is answered | Keep its own copy until it closes | The old copy hid the other change, so the next tap on that field was refused though its author never saw that change |
| On a phone held sideways, home puts the code beside `Jouer`, on one line, and hides its title while a name is typed or a refusal shows | Keep the two rows and let the page scroll | The line above `Jouer` made home 20 px taller sideways. It takes 372 px and Safari on an iPhone 17 leaves about 339 (read on the simulator), so the code was cut. It now fits in 330 (measured). The layout starts at 600 px wide. Narrower phones held sideways, such as 568x320, are outside the six sizes every app covers and still scroll there. The code would fit from 568 px with 1.7 px to spare, measured in Chromium and not in Safari |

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

- `selectCardCount` requires `hasExpansion`, so the compiler finds every caller,
  the account's list of games included.
- The site's view schema reads a missing `hasExpansion` as false and a missing
  count as 0, and a broadcast test holds the new fields.
- The request schema allows seven pirates. `refuseEntryWrite` refuses what the
  game does not allow, and `bonuses: null` clears only the kinds of that game.
- Conflict retries stay at 7, as a constant no longer tied to the player limit.
- `VOCABULARY.md` and `api/src/games/INVARIANTS.md` gain the rules above, each
  invariant with its test.
- Draft PR #633 rewrites several of the same files. Whichever merges second
  rebases.

### Labels

| Kind | French | English |
| --- | --- | --- |
| switch | Extension | Expansion |
| `expansionEight` | 8 de l'extension capturé | Expansion 8 captured |
| `expansionSeven` | 7 de l'extension capturé | Expansion 7 captured |
| `firstMateCaptured` | Second capturé par le Skull King ou une sirène | First Mate captured by the Skull King or a Mermaid |
| `seaMonsterByDavyJones` | Monstre marin capturé par Davy Jones | Sea Monster captured by Davy Jones |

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
- **API tests.** Behaviours 1, 3, 5 and 9 to 12, in `games.controller.test.ts`.
- **Screen walk.** `pnpm screens skull-king` gains a home with the switch on, and
  invite, bids, results, correction, ranking and round grid at twelve players with
  the expansion, every card lit.
- **Visual validation.** Each bullet of *Result*. It proves no output metric.

## Production strategy

### Analytics

The wide event of a game's creation carries `game.has_expansion`, beside the existing `game.players`.

### Success

| What people do | Query | Baseline (value, date) | Threshold | Checked how many days after production |
| --- | --- | --- | --- | --- |
| Finish a game with the expansion | `SELECT count(*) FROM game WHERE has_expansion AND phase = 'finished'` | 0 (2027-01-01, run with an empty stand-in, and production holds no game at all) | 1 | 30 |

### Zero-defect strategy

A bonus the game does not allow answers the existing `value-out-of-range`, and a
same-card conflict its own code. Validation never finishes an expansion game in
production, because one would meet the success threshold. Unexpected errors reach
the app's existing error reporting. No new alert.
