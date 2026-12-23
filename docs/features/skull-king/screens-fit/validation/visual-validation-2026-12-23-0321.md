# Visual validation — Every Skull King screen fits

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Dev URL: http://localhost:5178/
- Run at: 2026-12-23T03:20:27+00:00
- Tooling: agent-browser 0.45.0
- Continues: docs/features/skull-king/screens-fit/validation/visual-validation-2026-12-23-0311.md

Rows checked: D3 of the earlier report, and the focus outline in the three other lists. Rows 66 to 68 are new.

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| D3 | Seen | « Mes parties »: the focus outline of a card is cut at the edges of the list | Signed in with twelve games (mocked answers), tap « Mes parties », press Tab through the twelve cards, at 375 x 667 and 1280 x 720 | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0321/D3-closeup-375.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0321/D3-closeup-1280.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0321/D3-games-375-tab1.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0321/D3-games-375-tab2.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0321/D3-games-375-tab11.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0321/D3-games-375-tab12.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0321/D3-games-1280-tab1.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0321/D3-games-1280-tab2.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0321/D3-games-1280-tab11.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0321/D3-games-1280-tab12.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0321/hook-games-375.png` The outline is no longer cut. It is whole on the four sides of the first two and last two cards. On all twelve cards, at both sizes, at least 3 px stay between the computed outline (1 px) and the nearest clipping edge. The list is the only scroller, 852 in 559 and 852 in 607, and the page does not move | PASS |
| 66 | Edge | Home: the focus outline of the first and last item shows whole | `/` with sixteen known players, Tab to the last item, then Shift+Tab back to the first, at both sizes | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0321/66-home-375-first.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0321/66-home-375-last.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0321/66-home-1280-first.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0321/66-home-1280-last.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0321/hook-home-1280.png` Smallest room around the outline is 7 px. The list goes back to `scrollTop` 0 on the first item, and to its end (141 and 88) on the last | PASS |
| 67 | Edge | Bids: the focus outline of the first and last item shows whole | `/?game=VAJQ`, keyboard focus on the enabled control of the first and last player, at both sizes | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0321/67-bids-375-first.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0321/67-bids-375-last.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0321/67-bids-1280-first.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0321/67-bids-1280-last.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0321/hook-bids-1280.png` Smallest room around the outline is 6 px. Nothing scrolls, 459/459 and 512/512. « − » is disabled at 0, so « + » is the control that takes the focus | PASS |
| 68 | Edge | Results: the focus outline of the first and last item shows whole | `/?game=QUHG`, keyboard focus on each of the nine controls of the first and last card, at both sizes | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0321/68-results-375-first.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0321/68-results-375-first-end.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0321/68-results-375-last.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0321/68-results-375-last-end.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0321/68-results-1280-first.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0321/68-results-1280-first-end.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0321/68-results-1280-last.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0321/68-results-1280-last-end.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0321/hook-results-1280.png` Smallest room around the outline is 12 px, over the 36 readings | PASS |

## Notes

- No row is FAIL or UNVERIFIABLE.

## Verdict: PASS
