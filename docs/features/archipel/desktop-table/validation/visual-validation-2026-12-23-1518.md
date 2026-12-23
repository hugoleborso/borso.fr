# Visual validation — Archipel has a real game table on a computer

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Continues: [`visual-validation-2026-12-23-1404.md`](visual-validation-2026-12-23-1404.md)
- Dev URL: http://localhost:5181/
- Run at: 2026-12-23T16:34:01+01:00
- Tooling: agent-browser 0.45.0

Recheck of the rows named in the brief, on commit `5f2c2afb6`. The spec links no design, so layout was judged from its text. Games were created through the app's API with 4 or 6 seats. Hands, some offers and the "relocate a defender" decision were set in the stored snapshot of those games, in the local database. Boxes are `left,top,right,bottom` in CSS pixels, read with `getBoundingClientRect()`.

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 1c | Behaviour 1 | A 352 px column is on the right, 288 px on a window narrower than 1280 px | Measure panels and log at 1024, 1100, 1279, 1280 and 1440 px, in classic, cities, sea and cities, and rush games | 288 px at 1024, 1100 and 1279. 352 px at 1280 and 1440. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1518/10-seacities6-1279x720.png` and `10-seacities6-1280x720.png` in the same folder | PASS |
| D1 | Behaviour 1, earlier defect | The build tiles of a sea and cities game hold their icon and number | 6 seats with the skip button at 1024 x 768, then 1100, 1279, 1280 and 1440, compare each tile with its content | Tiles are 40 px wide at 1024 px. "Route" and "Bateau" keep 1.3 px or more free on each side, the others 4 px or more. No spill in any game at the 5 widths. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1518/D1-skip6-1024.png` | PASS |
| 2c | Behaviour 2 | Each panel shows the whole nickname, cut with an ellipsis only when the panel is too narrow | 8 nicknames of 23 or 24 characters, the longest length allowed, at 1024, 1279 and 1280 px | At 288 px, "Maximilien de Robespierr", "Wilhelmina Montgomery Wu" and 24 `@` are whole. Only 24 `W` (308 px of text for 262) and 24 `M` (298 for 262) end with an ellipsis. All are whole at 1280 px. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1518/02-names2-1024.png` and `02-names1-1024.png` in the same folder | PASS |
| 4a | Behaviour 4 | The log fills the rest of the right column, always open | Measure at each width | `732,340,1020,768` under the track at 1024 x 768 with 6 seats, down to the bottom of the window at each size | PASS |
| 4b | Behaviour 4 | It has the filters and the reactions tab, no close button | Press each of the 5 tabs | "Tout", "Dés", "Échanges", "Constructions", "Réactions", and no other button in the log | PASS |
| 4c | Behaviour 4 | It scrolls inside itself | Scroll the list, read the window and `main` | List scrolls 354 px at 1024 x 768. Window and `main` have nothing to scroll | PASS |
| 4d | Behaviour 4 | A refused action shows there with its sentence | Prepare a road, empty the hand in the database, confirm | "Hugo", "Pas assez de cartes." in the log. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1518/04-refusal-classic-1440-tab1.png` | PASS |
| 4e | Behaviour 4 | It stays above the list whatever the filter and the scroll | Same refusal under each of the 5 tabs, list first scrolled to its end, classic at 1440 x 900 and cities at 1024 x 768 | Refusal at `1092,244,1428,280` and `740,280,1012,316` in all 10 cases, and the list starts 8 px under it. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1518/04-refusal-cities-1024-tab4.png` | PASS |
| 4f | Behaviour 4 | The list does not repeat it | Count the refusals of the list while one is pinned, then 4.5 s later | 0 in the list while pinned. Afterwards it leaves the top and is once in the list, under "Tout" | PASS |
| 4g | Implied edge | The longest refusal sentence and the largest harvest fit the 288 px log | Answer changed in the page to "Le Voleur amical protège ce joueur.", then a roll that pays 6 seats in cities | The sentence wraps on 2 lines and the list moves down. The 6 harvests wrap, nothing is cut. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1518/04-refusal-long-1024.png` and `04-log-gains-1024.png` in the same folder | PASS |
| 5 | Behaviour 5 | The barbarian track of a cities game is in the right column, between the panels and the log | Cities games with 4 and 6 seats, 5 widths | 4 seats at 1024: panels end at 180, track `732,184,1020,216`, log from 220. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1518/10-cities6-1024x768.png` | PASS |
| 8b | Behaviour 8 | The trade tray takes a line of its own between the board and the hand | Draft, own offer and received offer in a cities game | Received offer at 1024 x 768: tray `4,535,728,655`, under the board and above the improvement row and the hand. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1518/13-own-1024x768.png` | PASS |
| 10 | Behaviour 10 | The page never scrolls at 1024 x 768, 1280 x 720 and 1440 x 900, in a classic, a cities and a rush game | Compare document and `main` with the window at each size | No excess in any settled game. `main` is `overflow: hidden`. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1518/10-rush-1024x768.png`, with `10-classic6-*` and `10-cities6-*` in the same folder | PASS |
| 10d | Implied edge | No part covers another or leaves the window | Every pair of boxes at heights 550 to 960 in steps of 20, at 1024 and 1280 px, in 5 states: skip with 6 seats, own offer with answers, received offer, 7-card offer, rush offer. Same at 375 px for 2 offers | No overlap in the 264 measures. The list keeps at least 142 px, and 82 px with the longest refusal at 1024 x 550. Safe-area insets were not simulated | PASS |
| 11 | Behaviour 11 | Below 1024 px nothing changes, except the trade tray | Serve the site of `a4751597a` beside the branch on the same API, and compare the position and text of every element at 375 x 812, 800 x 900 and 1023 x 768 | Identical in classic, prepared road, log sheet, classic draft, menu, seat detail, cities, sea and cities, skip and rush offer states, apart from one running clock at 1023 px. The log strip with a refusal is pixel-identical at 375 px. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1518/11-refusal-strip-375.png` | PASS |
| 11b | Behaviour 11 | The trade tray is the only phone change | Same comparison with a commodity in the draft and in a received offer | The differences are the paper, cloth and coin cards, and the cards beside them that make room | PASS |
| 13a / D2 | Behaviour 13 | The trade tray shows every card of an offer on both its lines, commodities included, at every width | Receive an offer of 2 wood, 1 ore, 1 paper for 1 wheat, 1 cloth, 2 coin at 375, 1024, 1280 and 1440 px | Each line shows its 3 cards with those counts at the 4 widths. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1518/13-incoming-375x812.png` and `13-incoming-1280x720.png` in the same folder | PASS |
| 13b / D2 | Behaviour 13 | Same for a draft and an own offer | Lift wood, paper, cloth and coin, then send an offer of 2 wood, 1 paper, 1 coin for 1 ore, 1 cloth | All shown on both lines. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1518/13-draft-give-1440x900.png` and `13-own-375x812.png` in the same folder | PASS |
| 13c | Implied edge | A large offer fits the tray | 7 kinds of card against 12 ore, with counts of 12 and 10, at 375, 1024 and 1440 px | All 8 cards visible, nothing leaves the tray. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1518/13-big-375x812.png` | PASS |
| 13d | Implied edge | The commodities of the tray answer a finger | Real touches at 375 px: lift 2 paper and 1 coin, ask 1 cloth, take 1 paper back, send | Counts follow each touch, and the sent offer shows 1 cloth for 1 paper and 1 coin. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1518/13-touch-draft-375.png` | PASS |

## Notes

-

## Verdict: PASS
