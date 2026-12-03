# Visual validation — The concert ticket keeps one size while a phone scrolls

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Dev URL: http://localhost:5174/
- Run at: 2026-12-03T18:42:45Z
- Tooling: agent-browser 0.41.2

The seeded concert has `posterUrl: null` and `prize: null`, so the poster cap never renders on the seeded page. Rows 01 to 07 serve `GET /api/concert-registrations/upcoming` through `agent-browser network route --body`. The body keeps the seeded concert's id, date, venue and message, and adds a 600 × 1200 portrait SVG poster as a `data:` URL. The "with prize" body also sets `{"icon":"beer","label":"Une bière offerte"}`. Chromium resolves `env(safe-area-inset-bottom)` to 0, so the safe-area term is `max(28px, 0) = 28px` in every row.

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 01 | Result 1 | "Below 768 px, the poster's height cap uses the small viewport height (`svh`)" | At 375 × 812, read the poster `<img>` class and the matching CSSOM rules | Class `max-md:max-h-[calc(100svh-365px-max(28px,env(safe-area-inset-bottom)))]`. CSSOM rule under `(width < 48rem)`: `max-height: calc(100svh - 365px - max(28px, env(safe-area-inset-bottom)))`, plus the same rule with `275px`. No `dvh` in either | PASS |
| 02 | Result 1 | "Scrolling no longer resizes the poster, so the ticket stays in place under the finger" | At 375 × 812 with a prize, measure the poster at `scrollY` 0, 55 (page bottom) and 0 again | Height 419 px, `max-height` 419 px at all three offsets. Headless Chromium has no collapsing toolbar, so the Safari case the claim is about cannot be driven. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-03-1840/01-375-with-prize.png` | UNVERIFIABLE |
| 03 | Result 2 | "The cap keeps its offsets (365 px with a prize, 275 px without)" | At 375 × 812, read computed `max-height` and rendered height with each mocked body | With prize 419 px = 812 − 365 − 28. Without prize 509 px = 812 − 275 − 28. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-03-1840/01-375-with-prize.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-03-1840/02-375-without-prize.png` | PASS |
| 04 | Result 2 | "...and the safe-area term" | Read the CSSOM rule text | Both rules end in `- max(28px, env(safe-area-inset-bottom))`. Chromium has no non-zero safe-area inset, so only the 28 px branch was measured | PASS |
| 05 | Result 2 | "With the toolbar expanded the poster has the same size as before" | Compare the new formula with the one the spec quotes as before (`calc(100dvh - 365px - …)` / `275px`) | The offsets and safe-area term are identical (row 01). With the toolbar expanded `svh` equals `dvh`, so the cap is the same expression. Holds by formula, and not driven in a browser with a toolbar | PASS |
| 06 | Result 2 | "With it collapsed it no longer grows into the space the toolbar frees" | Needs Safari's toolbar collapsed | Not reachable in headless Chromium, where `100svh` = `100dvh` = 812 px (measured with a `height: 100svh` probe) | UNVERIFIABLE |
| 07 | Result 3 | "From 768 px nothing changes. The cap is `max-md:` only." | Measure poster `max-height` at 767, 768 and 1024 px wide (900 tall), with and without a prize | 767 px without prize: 597 px (= 900 − 275 − 28). 768 px without prize: `none`. 768 px with prize: `none`. 1024 px without prize: `none`. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-03-1840/06-768-with-prize.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-03-1840/03-1024-without-prize.png` | PASS |
| 08 | Result 4 | "At 375 px wide the page does not scroll sideways, as before." | `scripts/phone.sh swipe 'article img' -200 0` on the with-prize page at 375 × 812, then read `scrollX` and `visualViewport.offsetLeft`; also the seeded page | After the touch swipe `scrollX` = 0, `offsetLeft` = 0, scale 1. Seeded page (no poster) `scrollWidth` = 375. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-03-1840/04-375-no-prize.png` | PASS |
| 09 | Edge (short phone) | The cap follows the small viewport height on a shorter phone | 375 × 667 without prize | `max-height` 364 px = 667 − 275 − 28. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-03-1840/05-375x667-without-prize.png` | PASS |
| 10 | Edge (locale) | The 375 px layout holds in French, the production locale | Set `pragma.locale` = `fr`, reload with prize at 375 × 812 | `lang` = `fr`, `scrollWidth` = 375, no element past 375 px, `max-height` 419 px. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-03-1840/07-375-with-prize-fr.png` | PASS |
| 11 | Reachability | The public concert page offers a path to create a registration | Seeded page, click "I'll be there!", fill FIRST NAME and EMAIL, click Confirm | Dialog "Le Petit Bain · Dec 10" opened, and after Confirm the ticket shows "Signed up". No console errors. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-03-1840/08-register-dialog.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-03-1840/09-registered.png` | PASS |

## Notes

- 02: the poster kept 419 px through a scroll, but Chromium has no toolbar that collapses, so nothing in the test changed `dvh` either. The claim is about iPhone Safari and needs a real device or an iOS simulator, and the sandbox has neither.
- 06: in Chromium `100svh`, `100dvh` and `innerHeight` all equal 812 px, measured with a probe element. Showing that the poster does not grow when the toolbar collapses needs Safari.
- An out-of-spec defect, seen during row 08, that does not change the verdict. In the English locale at 375 px, the poster layout's date band overflows. The hour "7:39 PM" (`p.whitespace-nowrap.ml-auto`, 166.3 px wide) ends at x = 381.6 inside a 375 px viewport. `scrollWidth` is 382 against a `clientWidth` of 375, and the ticket clips "PM" (visible in `01-375-with-prize.png` and `02-375-without-prize.png`). `html { overflow-x: hidden }` stops a sideways scroll, so row 08 still holds. The overflow does not happen in French ("19:39", row 10) or on the seeded page without a poster. It comes from the poster layout's date band, not from the height cap, so this change did not cause it (inferred: the spec changes only the cap, and I did not read the diff). It breaks the repository rule that every page works at 375 px.

## Verdict: PASS_EXCEPT_UNVERIFIABLE
