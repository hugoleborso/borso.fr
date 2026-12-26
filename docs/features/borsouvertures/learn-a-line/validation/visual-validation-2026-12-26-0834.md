# Visual validation — Learn an opening line by line

- Continues: [`visual-validation-2026-12-26-0751.md`](visual-validation-2026-12-26-0751.md)
- Spec: [`../spec/spec.md`](../spec/spec.md)
- App: borsouvertures, at http://localhost:5173/ (production build of 48c6492d3)
- Run at: 2026-12-26T08:41:40Z
- Tooling: agent-browser 0.45.1. The scripts attach to its browser over CDP and send real touch events.

D5 is fixed. It is the only row this run checked.

## Test data

The data is that of [`visual-validation-2026-12-26-0315.md`](visual-validation-2026-12-26-0315.md). The scripts are in `/tmp/claude-0/s/747047067366/scratchpad/visual-learn-a-line-2026-12-26-0834`: `q1.ts sequence` repeats the steps of the last run, and `d5.ts` is new. No row was added to Postgres and no line to the data.

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| D5 | Seen | In a trap of several moves, the panel names an older move as the one just played | *Pièges*, *Commencer*, answer the first move right, wait for the reply, on the Albin, Caro-Kann and Vienna decks, recording every frame at 375 × 812. Then every trap of the five decks in French, and of these three in English, to its last move | The panel names the reply just played: « Les Blancs ont joué 10. Cxd4 », then « 11. Dxd4 », then « 12. Rd1 » in the Albin trap, « Les Noirs ont joué 15... Cxh7 » in the Caro-Kann, « 8... Re7 » in the Vienna. While the reply is awaited it says « À l'adversaire » alone. The sentence matched the last move on the board at all 122 turns of the 50 traps in French, and all 74 turns of 30 traps in English. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0834/D5-trap-second-move-albin-countergambit.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0834/D5-trap-move-3-albin-countergambit-fr.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0834/D5-trap-move-4-albin-countergambit-fr.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0834/D5-trap-second-move-caro-kann-two-knights.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0834/D5-trap-second-move-vienna-game.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0834/D5-trap-move-2-albin-countergambit-en.png` | PASS |

## Notes

> *One bullet per FAIL or UNVERIFIABLE row, expanding what was observed and what was missing. PASS rows do not need a note. A defect is never a note: it is a `D` row. A bullet that is no row's expansion is a product question, and starts with `Question:`.*

- **D5, on the count of 122.** The script first flagged two turns of the ninth Scandinavian trap, « 13. Ff1 » and « 14. Rh1 », where it expected 12 and 13. Two traps of that deck, `trap:M3YUx` and `trap:Wf6sq`, reach the same position one move apart, and the script had taken the first. The ninth trap is `trap:Wf6sq`, whose position is at move 13, so the screen is right.

## Verdict: PASS
