# Find the plan, not the next move

Tier 1, one application, no table and no dependency.

## Why

The operator trains to choose the right strategy in a position, then to say why. On 2026-12-22 he wrote « Find the plan c'est pas find the next best move c'est plus stratégique que ça : dominer le centre, jouer le fou opposé... ».

Today every choice of a strategy card names a move, such as "Conteste le cavalier e5 avec ...Cbd7" (read in `content/training/strategy.json`). The four choices are four moves, so the card asks the same thing as a puzzle.

## Data shape

A closed catalogue of plans, in the content folder, `{ id, label: { en, fr } }[]`. A label names a strategic aim in a few words. The catalogue covers at least these aims:

- the centre: dominate it, break it open, close it
- the kings: attack the king, attack on the other wing before he does, shelter your king first
- the bishops: trade your bad bishop, trade the bishop that guards his king, keep the pair, play on the colour his bishop does not guard, head for opposite-coloured bishops
- the pieces: improve your worst piece, settle a knight on a strong square, trade the defender, trade down when ahead, lock a piece out, take an open file
- the pawns: attack a weak pawn, hit the base or the head of a chain, block a pawn, push a passed pawn, damage his structure
- the endgame: activate the king, activate the rook
- his plan: stop it before yours

A strategy card names its plans by catalogue id. Each plan of a card keeps the move that starts it in that position. The reader does not see that move before he has answered.

## Behaviours

1. **A choice is a plan.** Every choice of the first step is a label of the catalogue. It holds no move, no square and no piece notation. A card cannot hold a choice from outside the catalogue, because the schema refuses it.
2. **The question gives no move away.** It asks for the plan. It may describe the position in one short sentence, and never names the move or the square that answers it.
3. **The four plans are really different.** No two choices of a card are the same aim in other words, and each wrong one is a plan a club player would consider in that position.
4. **The reason is strategic.** The second step asks why, as today. The right reason names the feature of the position that calls for the plan, such as a bad bishop, a king in the centre or a hole. A wrong reason is false in that position.
5. **The move comes last.** Once the card is answered, the board draws an arrow of the board's own style for the move that starts the plan, and the explanation names that move and what follows.
6. **The plan is sound.** `check:training` still scores the move that starts each plan. The answer's move stays close to the best one, and each wrong plan's move stays clearly worse, by the margins of today.
7. **A card that only asks for a move leaves.** When the right answer of a position is a tactic or a single accurate move, and no plan of the catalogue describes it, the card is removed or gets another position.
8. **History stays.** A card that keeps its position and its aim keeps its id, so its reviews still count. A review of a removed card breaks no screen and no count.
9. **One glance.** The cards keep the layout of [one-glance-screens](../../one-glance-screens/spec/spec.md) at every size it lists, in French and English.

## Out of scope

- The mission's name, *Trouve le plan*, and its number of cards.
- Puzzles, position types and endgame lessons.
