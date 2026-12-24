# Visual validation — Archipel feels like a table: one perspective, a pace you can follow, and a board you act on

- Continues: docs/features/archipel/table-feel/validation/visual-validation-2026-12-24-1205.md
- Spec: [`../spec/spec.md`](../spec/spec.md)
- Dev URL: http://localhost:5181/
- Run at: 2026-12-24T12:44:21Z
- Tooling: agent-browser 0.45.0 for one live phone game. Playwright's Chromium for the rows

Only rows 25, 30, D6 and D7 were asked for. Rows keep the numbers of the earlier reports. The spec links no design.

The states were put on the served site by answering its API calls with states built by the app's own domain code. One live solo game (AASCZ), opened at its setup by real touch, printed no page-health fault.

## Test data

The data is in [`visual-validation-2026-12-24-0945.md`](visual-validation-2026-12-24-0945.md), and the awards and seats lines in [`visual-validation-2026-12-24-1205.md`](visual-validation-2026-12-24-1205.md). No line added.

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 25 | Behaviour 13 | The opponents' panels keep their place and size, whatever the state of the game shows in them | 128 games: 2 to 6 seats as a player and 4 to 6 as a spectator, base and cities, at 375, 390, 430, 600, 768, 1023, 1024 and 1280 px. In each: 0 to 3 awards (0 to 2 on base) on the first and the last opponent, on turn and not, then a discard, a robber move and an offer | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1234/D7-panels-4seats-1awards-375-turn.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1234/D7-panels-4seats-3awards-375-turn.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1234/D7-panels-4seats-3awards-375-idle.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1234/D7-panels-6seats-3awards-1280-turn.png` One single set of boxes in each game, for the panels, the board and its zoom, the hand, the build tiles, the bank and the log strip. No element passes the right edge | PASS |
| 30 | Behaviour 22 | Their panel is lit and marked by a turn icon, and the others are quieter | Turn of each of the four seats, base and cities, 375 and 1280 px, the seat playing holding two awards | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1234/30-turn-seat1-cities-375.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1234/30-turn-seat2-cities-375.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1234/30-turn-seat3-base-1280.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1234/30-turn-seat1-base-1280.png` One turn mark and one gold outline, both on the seat playing, the two other opponents quiet. The smaller mark of a phone panel with two awards (14 px against 16) still reads as an arrow | PASS |
| D6 | Seen | On a phone, the turn mark and the points coin cover the first award of an opponent's panel | Same games as row 25, every pair of boxes in each panel compared | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1234/D7-panels-4seats-2awards-375-turn.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1234/D7-panels-6seats-3awards-375-turn.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1234/D7-panels-4seats-3awards-768-turn.png` Still fixed. No award, coin, mark, name or card count covers another, and none leaves its panel | PASS |
| D7 | Seen | On a phone, when the seat playing holds two awards or more, the turn mark runs over the coloured header and the lower award melts into the gold frame | 375 px, 4 and 6 seats, two awards then three, light and dark. Then the same games as row 25 | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1234/D7-closeup-2awards-375.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1234/D7-closeup-3awards-375.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1234/D7-closeup-3awards-375-dark.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1234/D7-panels-6seats-2awards-375-turn.png` Fixed. At 375 px the header ends at y = 28 and the ring of the mark starts at y = 29. The lower award ends at y = 58 and the panel at y = 60, with parchment seen between them. Over the 128 games the marks stay at least 1 px under the header and 1.5 px above the frame | PASS |

## Notes

No row is FAIL or UNVERIFIABLE.

## Verdict: PASS
