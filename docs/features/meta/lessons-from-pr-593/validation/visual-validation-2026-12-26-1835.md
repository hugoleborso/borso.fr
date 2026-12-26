# Visual validation — Lessons from PR #593, rows 18 and 44 of the inventory

- Spec: [`../inventory.md`](../inventory.md), rows 18 and 44 only
- App: pragma, at https://pragma-pr-599.preview.borso.fr (built 18:41:14 UTC, after `dadf7b1e8`) and http://localhost:5174, plus two local fronts described in *Test data*
- Run at: 2026-12-26T18:41:34Z
- Tooling: agent-browser 0.45.1

## Test data

| Field, list or state | Bound, and the file that holds it | Values |
|---|---|---|
| Poster, preview ticket | JPEG, PNG or WebP, 10 MiB, `apps/pragma/domain/input-limits.core.ts` | The answer of `GET /upcoming` changed in the browser: one concert whose `posterUrl` is `/api/concert-registrations/concerts/ef218f10-0054-4514-9024-772ceede8c25/poster?file=4036f512-001c-4da1-8b3f-8ede88fd2003.png`. The file is a 1414 x 2000 PNG. Nothing was written and nobody signed in |
| Poster, local ticket and panel | Same | Seeded concert "Le Petit Bain", its `posterS3Key` set through `PATCH /concerts/<id>/announcement`. The API built the address itself |
| Poster file, local | No bucket runs locally | A local front answers `/poster?file=` with a redirect to the preview's poster. Port 5192 has the site and the API on one origin, as production has. Ports 5190 and 5191 split them, as a preview does, with a site built from this commit |
| Venue, message, prize at their longest | 256, 1,000 and 80, `apps/pragma/domain/input-limits.core.ts` and `sessions.schema.ts` | Not tried: only the poster is in scope. The seeded venue and message were used, with no prize |

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 18a | Inventory 18 | The poster's address is the route `/api/concert-registrations/concerts/<id>/poster?file=<name>`, on the public ticket | Read `src` at `/` on one origin | `src = /api/concert-registrations/concerts/43fd8287-3104-4cda-8a0a-050b22bed4f3/poster?file=4036f512-001c-4da1-8b3f-8ede88fd2003.png` | PASS |
| 18b | Inventory 18 | The same address in the concert's public page panel | Sign in locally, open `/sessions/<id>?view=public`, read `src` | Same `src` as 18a | PASS |
| 18c | Inventory 18 | The address is stable from one read to the next, and carries no signature | Two `GET /upcoming`, two seconds apart, on the local API | The two bodies are identical, with no `X-Amz-` parameter | PASS |
| 44a | Inventory 44 | The poster shows on the public ticket of the preview | Open `/` on the rebuilt preview, with the changed read | `src` starts with `https://pragma-pr-599-api.preview.borso.fr`, answers 302 then the picture, `naturalWidth` 1414. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1835/01-ticket-preview-375x812.png` | PASS |
| 44b | Inventory 44 | The poster shows on the public ticket when the site and the API share one origin | Open `/` on port 5192, light and dark | `naturalWidth` 1414. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1835/01-ticket-same-origin-375x812.png` and `01-ticket-same-origin-dark-375x812.png` | PASS |
| 44c | Inventory 44 | The poster shows in the panel when the API is on another host | Open the panel on port 5190, whose API is on 5191 | `src` starts with `http://localhost:5191`, `naturalWidth` 1414. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1835/02-panel-cross-origin-375x812.png` | PASS |
| 44d | Inventory 44 | The poster shows in the panel on one origin | Open the panel on port 5192 | `naturalWidth` 1414. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1835/02-panel-same-origin-375x812.png` | PASS |
| I1 | Invariant | Public ticket: no scroll | `screens.ts` on the six sizes | It scrolls at 375 x 553, 390 x 650 and 412 x 720. The operator accepted that for the concert ticket (`docs/features/pragma/screens-fit/spec/spec.md`, behaviour 38). `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1835/local-ticket/1280x720.png` | PASS |
| I2 | Invariant | Public ticket: no unnecessary or long text | List the text drawn | Date, hour, venue, the band's message, two buttons | PASS |
| I3 | Invariant | Panel: every part fits, or a scroll reaches it | `screens.ts`, then a wheel to the end at 375 x 553, 320 x 568 and 667 x 375 | At 375 x 553 the tab bar starts at 496, the poster ends at 500 and its card at 517, and nothing scrolls. `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-593/docs/features/meta/lessons-from-pr-593/validation/visual-validation-2026-12-26-1835/panel-scrolled-375x553.png` | FAIL |
| I4 | Invariant | Panel: no unnecessary or long text | List the text drawn in the panel | Labels, buttons, « PDF, JPEG, PNG ou WebP », which names the accepted files | PASS |
| D1 | Seen | Panel on a phone held sideways: the end of the poster can be reached | Wheel to the end at 667 x 375 | The poster ends at 358 and the tab bar starts at 318. `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-593/docs/features/meta/lessons-from-pr-593/validation/visual-validation-2026-12-26-1835/panel-scrolled-667x375.png` | FAIL |
| D2 | Seen | Panel at 320 px: the buttons beside the poster stay in their card | Measure the boxes at 320 x 568 | « Remplacer » and « Retirer » end at 306, the card at 304. `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-593/docs/features/meta/lessons-from-pr-593/validation/visual-validation-2026-12-26-1835/panel-scrolled-320x568.png` | FAIL |
| D3 | Seen | Ticket with a poster on a phone held sideways: the date and the hour stay on the ticket and can be read | Measure and scroll at 667 x 375 | The ticket ends at 387, the month at 429, the hour at 466. `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-593/docs/features/meta/lessons-from-pr-593/validation/visual-validation-2026-12-26-1835/D3-ticket-date-outside-667x375.png` | FAIL |

## Notes

- I3: with the seeded date line on two lines (« sam. 2 janv. 2027 · 19:36 · Jauge 120 »), the last 4 px of the poster and the bottom edge of its card sit under the tab bar at 375 x 553. `screens.ts` printed "scrolls nowhere but through one list" there. At 320 x 568 the poster is whole, and the card's bottom edge is covered (517 against a bar at 511), also with no scroll.
- D1: the page scrolls 174 px and stops with the card's bottom at 375, the bottom of the window. The bar covers the last 57 px, so 40 px of the poster are never seen.
- D2: the two buttons are 139 px wide and cross the card's border by 2 px. The card's inner padding on that side is lost.
- D3: the ticket is 107 px wide. "7:36 PM" is cream on the cream page past the ticket's edge, so only "7:3" can be read. Measured in English only.
- I3, D1, D2 and D3 are probably older than the branch, which is inferred: its diff changes three lines in each of the two components, and `main` was not opened in a browser to compare.
- 44a: a first run at 18:38 UTC failed. The preview still held the build of 18:22:52, older than the fix, and asked the site's host, which answered 404. The run recorded here is on the build of 18:41:14.
- 44c and 44d were checked locally, not on the preview, because the panel needs a sign-in the brief forbids there.
- 18c covers the address in the public read. That the member list answers 304 is a server behaviour, and was not checked here.

## Verdict: FAIL
