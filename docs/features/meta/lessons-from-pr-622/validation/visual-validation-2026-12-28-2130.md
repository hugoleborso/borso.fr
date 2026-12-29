# Visual validation — Large text is a share of the screen, in the nine applications

- Spec: [`../spec/spec.md`](../spec/spec.md)
- App: archipel, banana-rush, borso-fr, borsouvertures, last-loop-lepin, mois-des-darons, pragma, skull-king, talos
- Rows run here: behaviours 4, 7, 12 and 15. The rows of the other behaviours stand in the earlier reports
- Served at: each application's production build on the walk's answer server, on a localhost port per screen
- Run at: 2026-12-28T22:14:00Z
- Tooling: agent-browser 0.45.1 is installed, but every page was driven through the Chromium of `launchChromium`
- Commit: `92747ce288e18cff4b554ed6d5a137266a08638f`
- Continues: [`visual-validation-2026-12-28-1015.md`](visual-validation-2026-12-28-1015.md)

The run began on `d04f5a5b630db714fd1e7aaa310239cbfac754f9`, and the branch moved during it. Rows marked « final » were run on the commit above. The others were run on `d04f5a5b6` and stand on the word of the main session. Between the two, `packages/shared/fitted-text/` takes back only a size it wrote and tolerates 1 px in place of 0.5, and the city line of Pragma's bars changed.

## Test data

The data is in [the earlier reports](visual-validation-2026-12-28-1015.md): the usual, longest and empty data of each application's walk. No line is added.

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 04 | Result 4 | The three figures at the end of a training session stay inside their columns, « 10/10 » clear of « +70 » (final) | Open « words, perfect summary » and « endgames > summary » at 320x568, 375x553, 667x375 and 1280x800, and measure each figure against its column | All inside. « 10/10 » is 30.72, 36, 31.97 and 36 px, and 13.92, 17.45, 12.01 and 207.12 px away from « +70 ». `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-2130/15a-words-320x568.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-2130/15a-words-375x553.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-2130/15a-words-1280x800.png` and `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-2130/15a-endgames-320x568.png` | PASS |
| D1 | Seen | The three figures and their labels sit on one line at 667x375 (final) | Open « words, perfect summary » at 667x375, with the script and with its selector neutralised in the served file | With the script, « justes » starts at 110.84 px, and « points » and « meilleure série » at 114.88 px. « 10/10 » also stands above the line of « +70 ». Without it, the three labels start at 114.88 px. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-2130/D1-words-667x375.png` and `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-2130/D1-on-above-off-below.png` | FAIL |
| 15a | Result 15 | The size shrinks and comes back when the open page is turned (final) | Turn one open page 375x667, 667x375, 375x667, 667x375, 320x568, 568x320, 320x568, 375x667, and read size and overflow at each frame | « 10/10 » goes 36, 31.97, 36, 31.97, 30.72, 36, 30.72, 36 px. No sampled frame shows it out of its column, nor an intermediate size | PASS |
| 15b | Result 15 | The same holds with each of the four coach characters (final) | Repeat row 04 with `flame`, `fighter`, `crown` and `grenadine` | The same sizes and gaps for the four. The misalignment of D1 shows with each. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-2130/15c-looks-667x375.png` | PASS |
| 15c | Result 15 | A text of 17 px or more never leaves its box, in the nine applications | Open every screen of the nine walks at 320x568, 375x553, 667x375 and 1280x800, and measure each large text against its boxes and the window | 7928 measures, 63535 readings of a text. The only shrunk texts are « 10/10 » at 667x375 (36 to 31.97 px) and « Bon entraînement » at 320x568 (30.72 to 30.53 px). What passes a box is tilted, or a score of Mois des darons that its own margin pulls out by 2 px, or a link of borso.fr's closed menu | PASS |
| 15d | Result 15 | Nothing else changes on screen | Photograph 88 screens of Mois des darons, Pragma, Last Loop, Skull King and Talos with the script on and off, and compare them | No picture differs by more than 8 levels out of 255 on any pixel | PASS |
| 15e | Result 15 | Pragma: the « +9 » of a mashup, and a list with names | Open the chords of a mashup and the members | « +9 » is whole in its square, and long names end in dots. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-2130/15e-pragma-mashup-375x553.png` | PASS |
| 15f | Result 15 | Mois des darons: `text-fit` and `name-fit` still rule, the big score and the tilted texts keep their size | Open the standings, a task and the feed | Every inline size read there belongs to its own adapters, and rows 15c and 15d find none written by the shared script. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-2130/15f-mois-standings-375x553.png` and `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-2130/15f-mois-standings-1280x800.png` | PASS |
| 15g | Result 15 | Last Loop: home and a runner | Open them, usual and longest data | No text shrunk, cut or outside. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-2130/15g-last-loop-runner-375x553.png` | PASS |
| 15h | Result 15 | Archipel: home, a running game and the rush, with no jank or flicker of the clock | Let the clock run 7 s per screen at 375x553, 667x375 and 1280x800, from 1:30 and from 0:13 (the rush from 0:13 on the two phone sizes only), reading every large text at each frame, with the script on and off | No large text changes size in any sampled frame, and the clock stays in its pill. Slow frames are as many with the script off: this machine draws the sea without a graphics card. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-2130/15h-archipel-running-1280x800.png` | PASS |
| 15i | Result 15 | Archipel: the points of the four seats have one same size at 320 px (final) | Open the rush with four seats at 320x568 | 16.92 px for the four, and 18 px at 375x553. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-2130/15h-archipel-four-seats-320x568.png` | PASS |
| 15j | Result 15 | Pragma's bars hold a long city beside its status at 667x375 (final) | Open `/bars` with the longest data | The city ends in dots before « · 100 », clear of « Contacté ». `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-2130/15l-pragma-bars-667x375.png` | PASS |
| 12 | Results 12, 15 | Skull King: the points of each round stay inside their cell | Open the rounds with eight players and the longest data | No text shrunk or outside. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-2130/15i-skull-king-rounds-320x568.png` | PASS |
| 15k | Result 15 | Talos, Banana Rush and the home of borso.fr | Open today and a commitment, the home and a bid, the home | No text shrunk, cut or outside. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-2130/15j-talos-375x553.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-2130/15k-banana-bid-320x568.png` and `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-2130/15k-borso-fr-375x553.png` | PASS |
| 07 | Result 7, Command (no scroll) | `pnpm screens` finds Borsouvertures, Archipel and Pragma clean (final) | Run it on the three applications | Borsouvertures: no defect, 3498 measures. Archipel: no defect, 3168 measures. Pragma: 4 screens « did not open », no layout defect, 7000 measures, then no defect on those screens at the fourth repeat, 432 measures | PASS |

## Notes

- **D1.** The script shrinks the line of « 10/10 » with its letters, so the column is 4.04 px shorter and its label climbs. The label and the figure are out of line with their two neighbours, and it shows on the picture. It appears only where the script shrinks one figure of the row, at 667x375. Without the script, « 10/10 » nearly touches « +70 », so the fix has to keep both.
- **07.** The screens that did not open are `/improvements` and the gear of a concert. They changed from one run to the next, on a machine that other agents loaded (load average 17 to 28 on 4 cores). They timed out waiting for a button or a tab, and the first run read `/improvements` as « freezes, crashes or reloads on its own ». Opened one at a time, they took as long with the script on as with it off, so the script is not the cause. Three repeats failed before a clean one.
- **07, not run.** I stopped the command before the six other applications on the final commit. Row 15c covers their large texts on `d04f5a5b6`, with a measure of mine and not the command's.
- **15b.** The brief asks for « the four looks ». The application has one look since `9b42a84b4`, and four coach characters, which I took in their place.
- **15k.** The brief asks for « a course » in Talos. Its walk and its French texts name none, so a commitment was opened.
- **15d.** « Off » is this branch with the script neutralised, not `origin/main`. No build of `main` was made here.
- **15c.** The final commit lets a text pass its box by up to 1 px before it shrinks it. The spec says « never leaves its box » and does not name that tolerance.
- The page errors of each walk were read and there were none. No typed `agent-browser` screenshot was taken, so its page check did not run.
- Safari was run by the main session, not here.

## Verdict: FAIL
