# Visual validation — Birthdays only, no more people to reconnect with

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Dev URL: http://localhost:5180/
- Run at: 2026-12-08T18:38:18Z
- Tooling: agent-browser 0.41.2

No `spec/design-bundle/` exists and no design artifact is linked, so there is no design-fidelity row.

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 01 | Goal | The « À recontacter » list disappears | Open `/relations` at 375 px, read `body` text and the accessibility tree | Headings are only `Relations` (h1) and `Anniversaires` (h2); no "recontacter" in `body` text. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-08-1834/04-relations-375.png` | PASS |
| 02 | Goal | The « Négligés » graph view disappears | Open `/brain/graph`, read the buttons of the `Vue du graphe` group and `body` text | Buttons = `Autour de*`, `Sujets`, `Semaine`; `innerText.includes('Négligés')` = false. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-08-1834/06-graph-views.png` | PASS |
| 03 | Goal | The « N à rappeler » count disappears | Open `/` and `/brain`, grep `body` text for "rappeler" | No match on either screen. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-08-1834/01-home.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-08-1834/05-memory-tile.png` | PASS |
| 04 | Goal | The birthdays read the same as before | Open `/relations` with the seeded state | Three rows: `Emma Lefort · 31 ans · Aujourd'hui`, `Basile Fontaine · Demain`, `Léa Garnier · 28 ans · Dans 9 j`, same section title, cake icon, card and chips as the previous `RelationsBoard` birthday section. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-08-1834/04-relations-375.png` | PASS |
| 05 | Data shape | `GET /api/birthdays` returns `{ generatedAt, birthdays: [{ page, title, date, daysUntil, age }] }` | `curl` with the seeded session cookie | `{"generatedAt":"2026-12-08T03:00:00+01:00","birthdays":[{"page":"second-brain/personnes/emma-lefort","title":"Emma Lefort","date":"2026-12-08","daysUntil":0,"age":31},…]}`, HTTP 200 | PASS |
| 06 | Behaviour 1 | The API reads the birthdays from the state `anniversaires` | Delete the `anniversaires` row while a `relations` row carrying its own `anniversaires` array (`Ghost Anniv`) exists | `/api/birthdays` = `{"generatedAt":null,"birthdays":[]}`; `Ghost Anniv` never appears | PASS |
| 07 | Behaviour 1 | `daysUntil` moves by the days elapsed since `genere` | Set `genere` to 2026-12-06 with `dans_jours` 2, 3, 14 | API answers `daysUntil` 0, 1, 12; screen shows `Aujourd'hui`, `Demain`, `Dans 12 j`. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-08-1834/08-relations-shifted-375.png` | PASS |
| 08 | Behaviour 1 | A passed birthday is dropped | Same state, plus `Personne Passée`, date 2026-12-07, `dans_jours` 1 from 2026-12-06 | Absent from API and screen. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-08-1834/08-relations-shifted-375.png` | PASS |
| 09 | Behaviour 1 | An unreadable entry is skipped | Same state, plus `{"titre":"Cassé sans page","dans_jours":"x"}` | Entry absent, the three valid ones still listed. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-08-1834/08-relations-shifted-375.png` | PASS |
| 10 | Behaviour 1 | A missing state reads as no birthday | Delete the `anniversaires` row, open `/relations` | API `{"generatedAt":null,"birthdays":[]}` HTTP 200; screen shows `Anniversaires` with `Rien`. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-08-1834/09-relations-missing.png` | PASS |
| 11 | Behaviour 1 | An unreadable state reads as no birthday | Set the value to `not json {`, then to `{"genere":"nope","anniversaires":"x"}` | Both answer `{"generatedAt":null,"birthdays":[]}` HTTP 200; screen shows `Rien`. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-08-1834/10-relations-unreadable.png` | PASS |
| 12 | Behaviour 2 | `GET /api/relations` is replaced by `GET /api/birthdays` | `curl` both | `/api/relations` → `404 Not Found`; `/api/birthdays` → 200 | PASS |
| 13 | Behaviour 2 | Nothing reads `a_recontacter` any more | Insert a `relations` row with `a_recontacter: [{titre:"Ghost Recontact"}]`, browse `/`, `/brain`, `/relations`, `/brain/graph?view=neglected`, list `/api/` requests | `Ghost Recontact` never shown; the requests list holds no `/api/relations` (seen: birthdays, day-plan, focus, freshness, graph, messages, recurring-tasks, session, today, todos, topics) | PASS |
| 14 | Behaviour 3 | `GET /api/today` no longer returns `reconnectCount` | `curl /api/today` | Keys: `pendingProposalCount`, `commitmentCounts`, `readyDraftCount`, `lastRuns`; no `reconnectCount` | PASS |
| 15 | Behaviour 4 | The « Relations » screen shows the « Anniversaires » section only, unchanged | Snapshot `/relations` | Tree = back link, h1 `Relations`, h2 `Anniversaires`, three row links, main nav. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-08-1834/04-relations-375.png` | PASS |
| 16 | Behaviour 5 | The « Relations » tile keeps its place | Snapshot `/brain`, read the `Ailleurs dans Talos` links | Order: Engagements, Brouillons, Relations, Récurrentes, Lancements, Historique (third, as in `MEMORY_SHORTCUTS` on `f82bd34f`). `https://screenshots-pr-<n>.preview.borso.fr/2026-12-08-1834/05-memory-tile.png` | PASS |
| 17 | Behaviour 5 | The tile keeps its link | `scripts/phone.sh touch 'a[href="/relations"]'` on `/brain` | `isRealTouch: true`, URL after = `http://localhost:5180/relations` | PASS |
| 18 | Behaviour 5 | The tile has no count line | Read the tile's accessible name, at 375 and 1280 px | Accessible name = `Relations` (neighbours carry `2 attendus · 1 dû`, `3 prêts`, `2 en retard`). `https://screenshots-pr-<n>.preview.borso.fr/2026-12-08-1834/14-memory-tile-1280.png` | PASS |
| 19 | Behaviour 6 | The graph has three views: « Autour de », « Sujets », « Semaine » | On `/brain/graph` click each view | URL goes to `?view=topics`, then `?view=week`, with that button pressed; `back` returns to `?view=topics`, Sujets pressed | PASS |
| 20 | Behaviour 6 | An old link `?view=neglected` opens « Autour de », as any unknown view does | Open `/brain/graph?view=neglected` and `/brain/graph?view=bogus` | Both: `Autour de` pressed, search combobox `Hugo`, same map. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-08-1834/07-graph-neglected-link.png` | PASS |
| 21 | Behaviour 7 | Discussing the « Relations » tile names the state `anniversaires` | CDP touch hold of 900 ms on the tile in the `phone` session, read the sheet during the hold and after the lift, read the `Discuter` href | Sheet text during and after = `Relations / état: anniversaires / Discuter`; the prompt reads `Tu vas discuter des relations « Relations » (état: anniversaires).` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-08-1834/11-relations-tile-sheet.png` | PASS |
| 22 | Edge | A long title fits at 375 px | Seed `Marie-Charlotte de La Rochefoucauld-Montmorency-Laval`, run the overflow probe | Title ellipsised, chips intact, probe = `[]`. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-08-1834/08-relations-shifted-375.png` | PASS |
| 23 | Edge | Relations screen at 1280 px | `set viewport 1280 800`, run the overflow probe | Probe = `[]`. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-08-1834/13-relations-1280.png` | PASS |
| 24 | Edge | Relations screen in dark mode | `set media dark`, run the overflow probe | Readable chips and rows, probe = `[]`. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-08-1834/12-relations-dark.png` | PASS |
| 25 | Error | The birthdays request fails | `network route "**/api/birthdays" --abort`, open `/relations`, then unroute and press `Réessayer` | Shows `Chargement impossible` and `Réessayer`; the retry lists the three birthdays. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-08-1834/15-relations-api-down.png` | PASS |
| 26 | Reachability | Each listed record has a path to create it | Inspect `/relations` | It lists birthdays only. The spec says the agent writes the state `anniversaires` every night, and puts the agent side out of scope, so the screen implies no write. Each row links to its person page | PASS |

## Notes

- I added rows to the local database and restored them afterwards. I rewrote `memory_state.anniversaires` four times: the shifted, passed, broken and long-title entries, then `not json {`, then a wrong-typed object, then a delete. I also inserted a stale `relations` row holding `a_recontacter` and a ghost birthday. The original `anniversaires` value is back, and `/api/birthdays` returns the three seeded birthdays again. The `relations` row is deleted.
- No console errors were recorded across `/`, `/brain`, `/relations` and `/brain/graph?view=neglected`.
- No FAIL or UNVERIFIABLE rows.

## Verdict: PASS
