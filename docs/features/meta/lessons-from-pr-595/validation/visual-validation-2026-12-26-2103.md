# Visual validation — Lessons from PR #595, rows 41 and 53

- Spec: [`../inventory.md`](../inventory.md), rows 41 and 53
- App: pragma, at http://localhost:5174, the production build of 31d1b712c. Rows D1a, D2 and D4 were read on the build of 91f397373, whose code for them 31d1b712c does not change. Row 41 is compared with main at 2999ec6e9, served at http://localhost:5175
- Run at: 2026-12-26T21:58:41Z
- Tooling: agent-browser 0.45.1
- Continues: [`visual-validation-2026-12-26-2024.md`](./visual-validation-2026-12-26-2024.md)

Only D1a, D2, D3 and D4 of that report and the back link of row 41 were checked. The three defects are gone. The last note asks about a side effect of the D4 fix, at a size outside the six screens.

## Test data

The data is that of [`visual-validation-2026-12-26-2024.md`](./visual-validation-2026-12-26-2024.md), created again with its `data.py` and `gear.py` on both servers. This line was added:

| Field, list or state | Bound, and the file that holds it | Values |
|---|---|---|
| Holder of a gear item | The members and the venue, `apps/pragma/site/src/components/organisms/StageItemCard.tsx` | "Nobody", "Le Petit Bain", Hugo, Léa, Marc and Sarah, chosen in turn on the first card opened from each tab |

## Assertions

"With a notch" means insets of 50 px left and right and 34 px at the bottom, set by hand in Chromium.

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| D1a | Row 46 | On a phone on its side, a tap on the arrow over the gear stage leads back to the concert | Real touch on the arrow at 667x375, 568x320 and 812x375, and at 667x375 with a notch, on 91f397373. At 667x375 with the install banner, on 31d1b712c | Each leads to `/sessions/<id>?view=details`. Nothing covers the link, and no two controls of the stage meet. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2103/D1a-arrow-667x375-0.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2103/D1a-arrow-667x375-50.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2103/D1a-banner-667x375.png` | PASS |
| D2 | Row 53 | The whole disc of the arrow leads back | Mouse click at x=13, 14, 17, 32, 47, 51 and 54 on y=30, and at y=10 and 50 on x=34, at the sizes of D1a without the banner, moved 50 px with the notch. On 91f397373 | All 36 clicks lead back. The link and the disc are the same 44 by 44 box. Clicks beside it, at 4,30, 62,30 and 34,60, leave the address alone. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2103/D2-rim-after-click-667x375-0.png` | PASS |
| D3 | Row 53 | A word is never cut in two on the card of a gear item | Opened every card from the Gear tab (19) and every row of the Channels tab (11), with each holder on the first one, in English and French, on the six screens and at 667x375 with a notch. Also at 568x320 and 812x375, with and without a notch. On 31d1b712c | No word on two lines, no text cut by its box, nothing past the right edge or under the screen. The same scan on main finds "Nobody" cut and "Le Petit Bain" shortened, so it does see the fault. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2103/D3-gear-en-320x568-0.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2103/D3-channels-en-320x568-0.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2103/D3-gear-en-667x375-0.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2103/D3-channels-en-667x375-0.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2103/D3-channels-en-667x375-50.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2103/D3-channels-fr-667x375-50.png` | PASS |
| D4 | Row 53 | A word is never cut in two in the list of gear | Read the whole list of 19 items in English and French at the sizes of D3. On 91f397373 | No word on two lines and no name shortened. With a notch the name keeps its 112 px. The same scan on main finds "Multiprise" and "keyboard" cut with a notch. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2103/D4-list-en-667x375-50.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2103/D4-list-fr-667x375-50.png` | PASS |
| 41a | Row 41 | The back link looks the same as on main: an ordinary page | A song at 375x553, 375x667 and 1280x720, a setlist, "Find a slot" and practice mode at 375x667, in light and dark, on both servers | No computed style, class, title or box of the link and its children differs, and no pixel of the link. A touch on a song's link leads to `/catalog`. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2103/41-page-song-375x667-plain-light-branch.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2103/41-page-song-375x667-plain-light-main.png` | PASS |
| 41b | Row 41 | The same: the title line under the install banner on a low phone | "Set au vote" at 375x553 and 320x568, and the order page of the name of 80 letters at 375x553, with the banner, in light and dark | Same result. A touch leads to `/setlists` at both sizes. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2103/41-title-setlist-375x553-banner-light-branch.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2103/41-title-setlist-375x553-banner-light-main.png` | PASS |
| 41c | Row 41 | The same: beside the cover of a song with source tracks under that banner | "Mashup des sources" at 375x553 and 320x568, the title of 60 W at 375x553, with the banner, in light and dark | Same result, and the whole screens are identical. A touch leads to `/catalog` at both sizes. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2103/41-cover-sources-375x553-banner-light-branch.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2103/41-cover-sources-375x553-banner-light-main.png` | PASS |

## Notes

- **41a to 41c.** The colour of the link under a mouse was not seen, because this browser reports `hover: none`. The classes that set it are the same on both sides. On some setlist screens the whole page differs by 12 by 12 px, on the dot of "Vote in progress", away from the link.
- Question: must the gear stage also work at 568x320 with a notch? It is outside the six screens, and no phone that has both was identified, so it has no row. There the list now keeps its 320 px and the stage falls to 198 px wide. "Console" is wholly under the edge of the screen, "Piano" and "Bass" show 10 px of their 44, and scrolling the page does not bring them up. On main all seven views fit at that size, so the fix of D4 brings this. At 667x375 with a notch all seven are whole. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2103/Q-568x320-notch-branch.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2103/Q-568x320-notch-main.png`

## Verdict: PASS
