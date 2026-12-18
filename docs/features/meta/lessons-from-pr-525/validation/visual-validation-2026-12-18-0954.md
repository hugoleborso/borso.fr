# Visual validation — Friction inventory of PR #525 (rows 19 and 08, gear Channels tab)

- Continues: [`visual-validation-2026-12-18-0942.md`](visual-validation-2026-12-18-0942.md)
- Spec: [`../inventory.md`](../inventory.md)
- Dev URL: http://localhost:5174/ (signed in as hugo)
- Run at: 2026-12-18T09:57:04Z
- Tooling: agent-browser 0.45.0

Only inventory row 19 (D1 of the earlier report) and row 08 on the gear page's Channels tab were checked, as the brief asked. The dev server serves the branch's fix: `http://localhost:5174/src/components/organisms/GearStageBoard.tsx` contains `noChannels`.

Timing method: a `MutationObserver` installed through `agent-browser eval --stdin` logged, with `performance.now()`, each click on *Copy the channels* and each change of the `p[role=status]` or `p[role=alert]` message in `main`. The clicks were `agent-browser click` on the button's ref. The clipboard was first written to `stale`, then read with `agent-browser clipboard read` while a CDP `Browser.grantPermissions` session was held open.

Data: rows 19.x ran on the seeded concert `c4281763-…` as seeded, whose four gear items hold no channel source. For rows 08.x, two `gear_item` rows were changed through `psql` on the local database (`Ampli basse` set to `bass-di`, model `Radial J48`; `Multiprise` renamed `Micro caisse claire`, set to `snare-mic`, model `SM57`), and `localStorage['pragma.query-cache']` was removed so the page refetched. Both rows were restored to the seed afterwards (label back, `stage_object` and `model` NULL, checked with `select`), and `pragma.locale` was removed.

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 19.1 | Row 19 | The Channels tab of a concert with no channel source shows a line saying no channel is set, in English | Seeded concert gear page at 1280 px, click the Channels tab, read `main` text | `main` ends `GearChannelsNo channel is set for this concert yet.` under the tabs, with a clipboard icon. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-18-0954/19-empty-en-1280.png` | PASS |
| 19.2 | Row 19 | The same line shows in French | `localStorage['pragma.locale'] = 'fr'`, reload, click the *Pistes* tab | `main` ends `MatérielPistesAucune piste n’est encore définie pour ce concert.` (`lang=fr`). `https://screenshots-pr-<n>.preview.borso.fr/2026-12-18-0954/19-empty-fr-375.png` | PASS |
| 19.3 | Row 19 | No copy button shows for such a concert, so nothing puts a lone heading on the clipboard | List every `button` whose text matches `/cop/i`, in EN at 1280 px and 375 px and in FR at 375 px | `copyButtons: []` in all three probes | PASS |
| 19.4 | Row 19 | The empty Channels tab fits at 375 px, in English and French | Viewport 375 × 812, list the elements whose right edge passes `innerWidth`, EN then FR | `overflow: []` in both locales. The FR line wraps on two lines, centred. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-18-0954/19-empty-en-375.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-18-0954/19-empty-fr-375.png` | PASS |
| 19.5 | Row 19, edge | The empty state stays readable in dark mode | `set media dark` on the FR 375 px Channels tab | Light text on the dark ground, icon visible, no overflow. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-18-0954/19-empty-fr-375-dark.png` | PASS |
| 08.1 | Row 08 | A concert whose channels are set still shows *Copy the channels* | Two channel sources set through `psql`, cache cleared, reload, Channels tab | `copyButtons: ["Copy the channels"]`, list `7 Micro caisse claire SM57`, `8 Ampli basse Radial J48`. FR button *Copier les pistes*. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-18-0954/08-gear-second-copy-held.png` | PASS |
| 08.2 | Row 08 | A second copy about 1.5 s after the first keeps its message for its full two seconds | Click, wait 1480 ms, click, wait 2600 ms, read the log; repeated once with a 1350 ms gap while recording | Run 1 (recorded): click 1 at 4958, *Channels copied.* at 4995, click 2 at 6323 (1365 ms later), message gone at 8355, so 2032 ms after click 2, where the first timer would have hidden it near 6995. Run 2: click 1 at 10, message at 43, click 2 at 1509 (1499 ms later), gone at 3532, so 2023 ms after click 2. A screenshot 1000 ms after click 2 shows the message. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-18-0954/08-gear-two-copies.gif`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-18-0954/08-gear-second-copy-held.png` | PASS |
| 08.3 | Row 08, edge | The copy still puts the channel sheet on the clipboard | Clipboard written to `stale`, copy, `clipboard read`, after each run | `Channels · Concert · Fri, Dec 25, 2026 · Le Petit Bain`, blank line, `7 · Micro caisse claire (SM57)`, `8 · Ampli basse (Radial J48)` | PASS |
| 08.4 | Row 08, edge | The populated Channels tab with its message fits at 375 px, in English and French | Viewport 375 × 812, copy, overflow probe, EN then FR | `overflow: []` in both. Button and *Channels copied.* / *Pistes copiées.* on one line. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-18-0954/08-gear-copied-en-375.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-18-0954/08-gear-copied-fr-375.png` | PASS |

## Notes

- The overflow probe on the *Gear* tab at 375 px in French listed the stage view buttons `Piano`, `Basse` and `Console`. Their parent is the stage's view bar, `overflow-x: auto` with `scrollWidth` 538 in a `clientWidth` of 375, so they scroll sideways inside it and are not clipped. No row was opened for it.
- Not driven: a real touch tap on the Channels tab. The rows checked are about the tab's content, and the tab control itself did not change since the earlier report.

## Verdict: PASS
