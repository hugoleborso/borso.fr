# Visual validation — Hugo sets his own weekly focus, up to eight items, with three recommended

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Dev URL: http://localhost:5180 (`scripts/dev-server.sh start talos --as pr494`, seeded sign-in cookie)
- Run at: 2026-12-13T16:31:00Z
- Tooling: agent-browser 0.45.0, `scripts/phone.sh`

Run by the PR's validation subagent following `.claude/agents/visual-validator.md`, not by a separately dispatched `visual-validator` agent: the subagent had no Agent tool. Viewport 375 × 812 throughout. Measurements come from page scripts (`getBoundingClientRect`, `getComputedStyle`, `scrollHeight`). The local database was changed through `PUT /api/focus` and, for S2.4, by renaming the `focus_candidats` state row and restoring it afterwards.

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 01 | S1.1 | `/focus` lists the current focus first, kept and ranked, then the candidates it does not hold | open `/focus` with the seeded focus (Revue Atlas, Atelier Acme, Ranger le garage) | ranks 1 to 3 on the three focus items, then six free candidates; `https://screenshots-pr-<n>.preview.borso.fr/2026-12-13-1631/01-focus-start.png` | PASS |
| 02 | S1.1 | a candidate equal to a focus item once folded is not listed twice | seeded candidates differ from the focus titles; covered by the add check 07 (« revue ATLAS » refused as a duplicate of « Revue Atlas ») and by `App.focus.test.tsx` | text check | PASS |
| 03 | S1.2 | subtitle « N/3 choisis » + « · semaine du <jour mois> »; « 1/3 choisi » for one; title « Garde trois sujets » | read the subtitle line at 3 and at 1 kept | `"3/3 choisis · semaine du 14 déc."`, `"1/3 choisi"`, heading `Garde trois sujets` | PASS |
| 04 | S1.3 | a tap keeps an item and ranks it; releasing one moves the next ranks up | keep « Livrer la revue Atlas » (rank 4) and four more, then release ranks 4 to 7 | after releasing, « Préparer le potager d'hiver » moved from 8 to 4 | PASS |
| 05 | S1.3 | with eight kept, a tap on a free item does nothing | tap « Rappeler Colette » at 8 kept | still eight `aria-pressed="true"`, subtitle `8/3 choisis` | PASS |
| 06 | S1.3 | a real touch tap keeps an item | `scripts/phone.sh touch 'button[aria-pressed="false"]'` | `"isRealTouch": true`; « Livrer la revue Atlas » became rank 2 | PASS |
| 07 | S2.2 | « Ajouter » disabled for empty, spaces, duplicate (folded), `\|`, `**`, over 300 characters | fill each value and read `disabled` | `"   "` true, `"revue ATLAS"` true, `"a \| b"` true, `"**gras**"` true, 301 × `x` true, `"Préparer Noël"` false | PASS |
| 08 | S2.1 | field « Ton propre sujet » and « Ajouter » on one line | measure both boxes | field `[16,608,267,652]`, button `[275,608,359,652]`, same top and bottom | PASS |
| 09 | S2.3 | Enter appends the trimmed title, empties the field; at eight kept it is left free | fill `"  Préparer Noël "`, press Enter at 8 kept | last card `Préparer Noël` with `aria-pressed="false"`, field value `""` | PASS |
| 10 | S2.3 | « Ajouter » appends and keeps at the next rank below eight | fill « Voir Mamie », click « Ajouter » at 3 kept | `4Voir Mamie` kept, subtitle `4/3 choisis` | PASS |
| 11 | S2.4 | no candidate and no focus: the empty sentence, then an own item can be added and validated | empty the focus and park the candidates state, open `/focus`, add « Préparer Noël », validate | text `Talos n'a pas encore proposé de focus cette semaine`, `0/3 choisis`, validate disabled; then `1/3 choisi`, validate enabled, URL `/`, `GET /api/focus` → `{"items":[{"title":"Préparer Noël"}]}`; `https://screenshots-pr-<n>.preview.borso.fr/2026-12-13-1631/04-focus-empty.png` | PASS |
| 12 | S3.1 | four to eight kept: count bold in the alert colour, danger notice between the add row and the button, validation enabled | measure at 4 and at 8 kept | span `text-danger font-semibold`, `rgb(124, 29, 44)`, weight 600; notice `"8 sujets : au-delà de 3, ta semaine se disperse."` at y 610-652, add row bottom 598, button top 664; validate enabled; `https://screenshots-pr-<n>.preview.borso.fr/2026-12-13-1631/02-focus-eight-kept.png` | PASS |
| 13 | S3.2 | three or fewer kept: muted count, no notice; releasing a fourth removes it at once | release the fourth item | span with no class, `rgb(91, 67, 52)`, weight 400, notice `null` | PASS |
| 14 | S1.4 | « Valider le focus » sends the kept items in rank order with why, horizon and topic, then opens « Jour » | validate 8 kept | URL `/`; `GET /api/focus` returns the 8 titles in rank order, « Livrer la revue Atlas » with `horizon: "2026-12-16"` and `topic: "second-brain/projets/revue-atlas"` | PASS |
| 15 | Data shape | eight ranks stored, empty ones blank | `psql … "select rank, title from memory_focus_item"` after a 4-item focus | ranks 1-4 titled, 5-8 `''` | PASS |
| 16 | S4.1 | « Jour » lists every focus item in rank order with its weather | open `/` after storing 8 items | 8 rows, `Revue Atlas · à pousser`, `Atelier Acme · bloqué`, … in stored order; `https://screenshots-pr-<n>.preview.borso.fr/2026-12-13-1631/03-jour-eight-items.png` | PASS |
| 17 | S4.2 | four or more: « N sujets, 3 conseillés » in the alert colour inside the card; three or fewer: absent | store 8, 4 and 3 items and reload | 8 → `"8 sujets, 3 conseillés"` `rgb(124, 29, 44)` weight 600 inside the `rounded-lg bg-surface border` card; 4 → `"4 sujets, 3 conseillés"`; 3 → line `null` | PASS |
| 18 | S4.3 | the « Focus de la semaine » label opens `/focus` | click `a[href="/focus"]` on « Jour » | URL `http://localhost:5180/focus` | PASS |
| 19 | S5.1 | `/focus` at 375 × 812 with eight kept: nothing cut, list scrolls alone, no horizontal overflow, « Ajouter » whole | measure at 8 kept | document `scrollHeight` 812 = viewport, `scrollWidth` 375, elements past the right edge: none; button `[275,…,359,…]` fully inside | PASS |
| 20 | S5.2 | « Jour » at 375 × 812 with eight items shows every row and the line, no horizontal overflow | measure at 8 items | 8 rows and the line present, `scrollWidth` 375, elements past the right edge: none. The page is 1008 px high, so the last rows are reached by scrolling (see Notes) | PASS |

## Notes

- Row 20: the spec asks for every row and no horizontal overflow, which holds. `CONTRAT.md` also says nothing on « Jour » scrolls at 375 × 812. Measured page heights: 812 px with three focus items, 828 px with four, 1008 px with eight. So « Jour » scrolls as soon as the focus is overloaded. The spec carries this as its *Open question*; it is a product call, not a failure of the spec as written.
- Row 06: the first `phone.sh touch` after `phone.sh start` reported `isRealTouch: false` and changed nothing, as `docs/knowledge/talos-checks-only-production-can-run.md` describes for the splash; the repeated tap passed.
- No console errors on the last navigation (`agent-browser errors` printed nothing).

## Verdict: PASS
