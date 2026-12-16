# Visual validation — Lessons from PR #505 (row 20 recheck)

- Continues: none. No earlier visual-validation report exists in `docs/features/meta/lessons-from-pr-505/validation/`. This recheck covers row 20 only, as the brief asked.
- Spec: [`../inventory.md`](../inventory.md)
- Dev URL: http://localhost:5173/ (served from the main checkout. Its `formatters.utils.ts` and the three calling components are byte-identical to `1ce050e6a`. `formatClockTime` is absent.)
- Run at: 2026-12-15T19:20:26Z
- Tooling: agent-browser 0.45.0

Row 20 of the inventory reads: "`formatClockTime` had no caller and formatted English on a 12-hour clock ... fixed: this sweep deletes it". The visible claim is that the screens that call the remaining `formatTimeOfDay` still show a time of day on a 24-hour clock, in French and English, at 375 px. The browser runs in UTC, so a UTC instant after 12:00 reads `19:…` on a 24-hour clock and `7:… PM` on a 12-hour one.

Seed data. `POST /api/__test/seed?fixture=registration-open` set up `lepin-2027` with the shotgun opened at 19:16:56 UTC. Two runners were added through the app's own API: `vv-ada` and `vv-bob`. Each signed in through `/api/__test/sign-in`, completed a profile and took a solo bib. `vv-ada` then declared her transfer. `POST /api/__test/seed?fixture=race-down-to-one-survivor` provided a live edition for the started-edition card. For the midnight edge case, `PUT /api/admin/editions/lepin-2027/settings` set `shotgunOpensAt` to `2026-12-16T00:05:07Z`.

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 20.1 | Inventory row 20 | The shotgun card shows the opening time on a 24-hour clock in English at 375 px | `/shotgun` at 375×812, language `en`, opened phase. Read the card's `p` text | `textContent` = `Opened December 15, 2026 at 19:16:56`. Nothing passes the right edge. Images render. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-15-1917/20a-shotgun-en-375.png` | PASS |
| 20.2 | Inventory row 20 | The same in French | Same page, `last-loop-lepin.language=fr`, reload | `textContent` = `Ouvert le 15 décembre 2026 à 19:16:56`. Nothing passes the right edge. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-15-1917/20b-shotgun-fr-375.png` | PASS |
| 20.3 | Inventory row 20 | The admin Registrations panel shows the declared-transfer and pay-before times on a 24-hour clock in French at 375 px | Sign in as organiser on `/compte`, `/admin`, *Inscrits* tab | Spans read `Virement déclaré 15 décembre 2026 19:19:00` and `À payer avant 18 décembre 2026 19:18:59` (twice). `https://screenshots-pr-<n>.preview.borso.fr/2026-12-15-1917/20c-registrations-fr-375.png` | PASS |
| 20.4 | Inventory row 20 | The same in English | Language `en`, reload, *Entries* tab | Spans read `Transfer declared December 15, 2026 19:19:00` and `Pay before December 18, 2026 19:18:59` (twice). `https://screenshots-pr-<n>.preview.borso.fr/2026-12-15-1917/20d-registrations-en-375.png` | PASS |
| 20.5 | Inventory row 20 | The started edition card shows sunrise and sunset on a 24-hour clock in English at 375 px | Live seed, `/admin`, *Setup* tab, scroll to *Current edition* | `textContent` = `Sunrise: 07:09:58 · Sunset: 15:53:43`. The line's right edge is 329 px. Nothing passes the viewport. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-15-1917/20e-started-edition-en-375.png` | PASS |
| 20.6 | Inventory row 20 | The same in French | Language `fr`, reload, *Configuration* tab | `textContent` = `Lever : 07:09:58 · Coucher : 15:53:43`. Right edge 329 px. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-15-1917/20f-started-edition-fr-375.png` | PASS |
| 20.7 | Edge case, row 20 | An hour past midnight reads `00`, never `24` or `12 AM`, in the shotgun card's before-opening phase, in French | `shotgunOpensAt` set to `2026-12-16T00:05:07Z`, `/shotgun`, language `fr` | `textContent` = `Ouverture le 16 décembre 2026 à 00:05:07`. The countdown renders. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-15-1917/20g-shotgun-midnight-fr-375.png` | PASS |
| 20.8 | Edge case, row 20 | The same in English | Language `en`, reload | `textContent` = `Opens December 16, 2026 at 00:05:07`. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-15-1917/20h-shotgun-midnight-en-375.png` | PASS |
| 20.9 | Edge case, row 20 | The shotgun card inside the home page's edition announcement shows the same 24-hour time | `/` at 375×812, language `en` | `textContent` = `Opens December 16, 2026 at 00:05:07`. Images render. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-15-1917/20i-home-shotgun-en-375.png` | PASS |

## Notes

- No row FAILed and none is UNVERIFIABLE.
- At 375 px the admin tab strip is wider than the viewport. In French, *Inscriptions* and *Configuration* pass the right edge, and in English *Registration* and *Setup* do. It is a `nav` with `overflow-x: auto` (`scrollWidth` 837, `clientWidth` 375), so it scrolls sideways and nothing is clipped. Row 20 does not cover it.
- On `/`, the right-edge scan lists Leaflet's own `svg`, `path` and `leaflet-proxy` nodes. The `.course-map` container clips them with `overflow: hidden`, so they are map internals and not overflowing content.
- On `/`, `agent-browser errors` reported `TypeError: Cannot read properties of undefined (reading '_leaflet_pos')`. The stack runs from `setMaxBounds` through `keepViewInside` (`CourseMap.tsx:96`) and `moveByCode` (`CourseMap.tsx:157`). The page rendered and the shotgun card was correct. It lies outside row 20, so it is reported here and not given a verdict. Whether it comes from this branch was not probed.
- Times were checked with the browser in UTC only. A visitor in another time zone gets `toLocaleTimeString` in their own zone. The 24-hour cycle comes from `hourCycle: 'h23'` and does not depend on the zone, but this run did not test that.
- Layout was judged on rendered screenshots. The spec names no design artifact.

## Verdict: PASS
