# Visual validation — Large text is a share of the screen, in the nine applications

- Spec: [`../spec/spec.md`](../spec/spec.md)
- App: archipel, banana-rush, borso-fr, borsouvertures, last-loop-lepin, mois-des-darons, pragma, skull-king, talos
- Rows run here: 14h, D12 and 07b on Last Loop, and 06d on the tree. No screen of the eight other applications was opened: since `af093ad02`, `git diff` lists only one component of Last Loop and its walk under `apps/` and `packages/`. Their rows, and the other rows of Last Loop, stand in the earlier reports, [`visual-validation-2026-12-28-0945.md`](visual-validation-2026-12-28-0945.md) and those it names
- Served at: Last Loop's production build on the walk's answer server, on localhost ports, such as http://localhost:46127/r/bruno-mars
- Run at: 2026-12-28T10:17:15Z
- Tooling: agent-browser 0.45.1, and the Chromium of `launchChromium`
- Commit: `0df5ac81fb0860b9e733c5e4debd3de2f0a846ae`
- Continues: [`visual-validation-2026-12-28-0945.md`](visual-validation-2026-12-28-0945.md)

## Test data

The data is in [the previous report](visual-validation-2026-12-28-0945.md) and those it names. No line is added.

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 14h | Result 14 | A rank stays clear of what follows it, « ex aequo » included, on the page of a runner who did not start | Open `/r/bruno-mars` with the ranks `ex-aequo`, 1 and 250 and the three reasons, usual and longest data, in both languages on the six sizes, and measure each text of the card against its cell | 216 openings. « ex aequo » and « ex æquo » stay at least 7.98 px inside both edges of their cell. In English at 320x568, where the word passed them by 1.75 px, it is 8 px and 7.98 px inside. No text of the card is closer than 7.98 px to a side. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-1015/14h-D12-final-rank-cell.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-1015/14h-other-reasons-320.png` and `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-1015/14h-typed-out-320.png` | PASS |
| D12 | Seen | On the same page, the final rank sits in the middle of its cell, as its label does | The same | The widest line of the rank has the same room on its left and right, within 0.02 px, in both languages on the six sizes. In French at 1280x720, 13.22 px on each side, where it was 4 and 22.44. On the picture, « ex » is centred over « aequo » and under the label. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-1015/14h-D12-final-rank-cell.png` | PASS |
| 07b | Result 7, Command (no scroll) | Last Loop is clean | `pnpm screens last-loop-lepin`, then open its two new screens by their own steps at 320x568 and 375x553 | `no defect on 148 screens and sheets, 3816 measures`, exit 0, against 146 and 3744 before. Both new screens open in English (`lang` is `en`) with « ex aequo ». `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-1015/07b-walk-in-english.png` | PASS |
| 06d | Result 6 | The branch itself passes both checks | Run `scripts/check-stylesheet-contents.sh` and `scripts/check-tailwind-classes-generate.ts` on the tree | Exit 0 for both. The first prints `every application stylesheet holds tokens and layered base rules only` | PASS |

## Notes

- **14h.** The cell now takes the width of its longest word, with 30 % of the card (at most 120 px) as its least width. In English it is 104.64 px wide at 320 and 119.56 px at 375. The left part is narrower for it: at 320 « L1 · missed the start » now takes two lines, and it stays inside the card.
- **06d.** The script the 09:45 run left in its folder looked for the two checks in the wrong folders, and printed `exit 0` without running either. I did not reuse it. Whether that report's row came from it is not known. The checks were run here by their real paths, so this row does not rest on the earlier one.
- The tied rank and the reason were put in the answers of the walk's server, in place of its own, as in the previous report. The runner keeps the fixture's 14 loops.
- **The eight other applications.** Since `c7a1f9e4a`, the commit of the 03:45 report, `git diff --stat` lists only three walk files for them, and nothing for Banana Rush since the 23:30 report. Those reports, and the 05:40 to 07:30 ones for 06 and 07b, hold their rows. The one row still marked UNVERIFIABLE there, 06g, asked which units the check reads, and the spec now says px, rem or em.
- The page check of the typed screenshot printed nothing, and `agent-browser errors` listed none.

## Verdict: PASS
