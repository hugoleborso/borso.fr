# Read my results per opening

Tier 1, one application, no table, no dependency.

## Who it is for and what changes

The operator, on *Progrès*, in the list of openings. He reads how often he wins with each opening, with no figure to decode. He sent a screenshot of the list on 2026-12-25 and wrote: « Ça c'est incompréhensible ».

## Evidence

- His screenshot shows, for one opening, « In training 1211, 1 answer, provisional » beside « In games -22, 278 games, 967 on the bullet scale ». Three scales sit side by side, and the only explanation is « In games: gap to your own rating ».
- Read on 2026-12-25 in `ratings/opening-performance.core.ts`. The wins, draws and losses of each opening are already counted, and the screen does not show them.

## Operator decision, 2026-12-25

One line per opening, with his percentage of wins, a bar of won, drawn and lost, and the number of games. The gaps, the bullet scale and the training rating leave this list. He chose it over groups of openings above and under his level, and over a version that kept his training beside his games.

## Behaviours

1. Each opening he played shows its name, his percentage of wins as a whole number, one bar split in won, drawn and lost, and the number of games. The most played comes first.
2. The percentage is the games won out of the games shown on that row. A draw is not a win.
3. The three parts of the bar are told apart without colour alone, and the bar has a text for screen readers with the three counts.
4. Two rows come first in the same form: all his games, then his last 20 games. As today, a game under 10 moves counts in no row.
5. No row shows a gap, a rating, a scale, the word provisional or a training figure. An opening he trained and never played is not in the list.
6. The choice of time control, the search and the button that shows every opening work as today. The percentages follow the time control.
7. Without any game, the list keeps today's invitation to add games.
8. The link of the *Parties* screen that says *Mes classements d'ouvertures* says *Mes résultats par ouverture*, *My results by opening*.
9. The advice of the coach keeps the comparison it makes today, since it reads the same numbers in the code and not on this screen.
10. The names and the rows fit at 375 px with no text cut, in French and in English. The page keeps the scroll of its one list.

## Data shape

Nothing new. The screen reads `games`, `wins`, `draws` and `losses` from the performance of each opening. What only this screen used is removed.

## Out of scope

- The ratings per skill at the top of *Progrès*.
