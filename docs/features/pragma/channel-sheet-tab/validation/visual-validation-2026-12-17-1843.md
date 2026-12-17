# Visual validation — Channels tab on its own, with a text export

- Continues: [`visual-validation-2026-12-17-1834.md`](visual-validation-2026-12-17-1834.md)
- Spec: [`../spec/spec.md`](../spec/spec.md)
- Dev URL: http://localhost:5174/ (signed in as `hugo`, page `/sessions/ac876f9b-bd99-4759-8935-fcd79ca0ec60/gear`)
- Run at: 2026-12-17T18:46:14Z
- Tooling: agent-browser 0.45.0

Recheck of row 06 and row D1 of the previous report, plus Behaviours 2, 4 and 5, whose stage code changed since. Row numbers follow the previous report. No design bundle exists for this feature.

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 03 | Behaviour 2 | "On the **Gear** tab, the page is as it was: the stage, then the gear list." | Open the page on the Gear tab at 375 and 1440 px | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-17-1843/B2-gear-tab-375.png` (canvas 375×341 at top 99, then tabs and holder tiles), `https://screenshots-pr-<n>.preview.borso.fr/2026-12-17-1843/B2b-gear-tab-1440.png` (canvas 728×757 left, tabs and gear list right) | PASS |
| 05 | Behaviour 4 | "A tap on a channel opens the **Gear** tab with the source's card" | `scripts/phone.sh touch 'text=Micro voix batterie'` on the Channels tab (`isRealTouch: true`) | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-17-1843/06b-tap-channel-after.png`; card "Micro voix batterie", SM58, "Channel 4" | PASS |
| 06 | Behaviour 4 | "… and flies the camera to it, as it did before." | Same real touch tap, recorded; mouse click on "Micro voix lead" at 375 px; mouse click on "Clavier" at 1440 px | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-17-1843/06-tap-channel.gif` (camera flies to the mic in its pink box), `https://screenshots-pr-<n>.preview.borso.fr/2026-12-17-1843/06-click-channel-375.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-17-1843/06c-click-channel-1440.png` (the Nord framed in its box) | PASS |
| 07 | Behaviour 4 | "Closing the card returns to the gear list." | Tap "The whole list" by touch, and click it at 375 px | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-17-1843/D1-close-card-phone.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-17-1843/07-close-card-375.png`; Gear tab selected, holder tiles listed, the stage still drawn | PASS |
| 08 | Behaviour 5 | "The stage stays loaded, and keeps its last size, while the **Channels** tab shows, so going back to **Gear** does not load the scene again." | Tag the canvas and record the resource count and WebGL context on the Gear tab, switch to Channels, measure, tap a channel back | Same canvas element (tag `kept`) throughout; on Channels its box is 0×0 while its drawing buffer stays `375×341` at 375 px and `728×757` at 1440 px; WebGL context not lost; 0 new resource entries after the round trip; `https://screenshots-pr-<n>.preview.borso.fr/2026-12-17-1843/B5-channels-tab-375.png` shows no stage on Channels | PASS |
| E1 | Edge, Behaviour 5 | The stage fits the new width when the window is resized while the Channels tab shows | On Channels at 1440 px, resize to 375×812, then open the Gear tab | Hidden buffer still `728×757`; after Gear, canvas box and buffer `375×341`, scene drawn: `https://screenshots-pr-<n>.preview.borso.fr/2026-12-17-1843/E1-resize-hidden-back-gear.png` | PASS |
| E2 | Edge, Behaviour 4 | The flight lands at the new size after a resize while Channels shows | On Channels at 375 px, resize to 1440×900, click "DI basse" | Canvas `728×757`, the DI framed in its box: `https://screenshots-pr-<n>.preview.borso.fr/2026-12-17-1843/E2-resize-hidden-then-channel.png` | PASS |
| E3 | Edge, Behaviour 4 | A channel tap works when Channels was opened before the stage ever painted | Reload, click Channels as soon as the tabs render, wait 4 s, click "Retour centre" | Canvas never shown before the tap; after it, the wedge framed in its box: `https://screenshots-pr-<n>.preview.borso.fr/2026-12-17-1843/E3-early-channels-then-tap.png` | PASS |
| E4 | Edge, Behaviour 4 | A channel tap in phone landscape opens the card beside the full-height stage | 812×375, Channels tab, click "Micro voix piano" | Canvas 492×375, mic framed, card beside it with "Channel 12": `https://screenshots-pr-<n>.preview.borso.fr/2026-12-17-1843/E4-landscape-channel-tap.png` | PASS |
| D1 | Seen (previous report) | After a tap on a channel from the Channels tab, the 3D stage stays blank until the page reloads | Real touch tap on a channel, close the card, tap the "Top" view; same with mouse clicks at 375 and 1440 px | The stage is drawn after the tap, after closing the card and after "Top": `https://screenshots-pr-<n>.preview.borso.fr/2026-12-17-1843/D1-close-card-phone.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-17-1843/D1b-top-view-phone.png`; `agent-browser errors` empty | PASS |

## Notes

- Every row of this recheck passes. Rows 06 and D1, which failed in the previous report, now pass with a real touch tap and with a mouse click, at 375 px, 1440 px and in landscape.

## Verdict: PASS
