# Visual validation — Large text is a share of the screen, in the nine applications

- Spec: [`../spec/spec.md`](../spec/spec.md)
- App: archipel, banana-rush, borso-fr, borsouvertures, last-loop-lepin, mois-des-darons, pragma, skull-king, talos
- Rows run here: 04, D1, 15a, 15b, 15d, 15e, 15f, 15g, 15h and 15i, on Borsouvertures, Pragma, Archipel, Mois des darons and Last Loop. Rows 07, 12, 15c, 15j and 15k stand from [`visual-validation-2026-12-28-2130.md`](visual-validation-2026-12-28-2130.md), as do Skull King, Talos, Banana Rush and borso.fr, not opened here
- Served at: each application's production build on the walk's answer server, on a localhost port per screen
- Run at: 2026-12-28T22:26:29Z
- Tooling: agent-browser 0.45.1 is installed, but every page was driven through the Chromium of `launchChromium`
- Commit: `70f6945fed7a889bf487e334b7c010a988e4f641`
- Continues: [`visual-validation-2026-12-28-2130.md`](visual-validation-2026-12-28-2130.md)

## Test data

The data is in [the earlier reports](visual-validation-2026-12-28-2130.md). No line is added.

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| D1 | Seen | The three figures and their labels sit on one line at 667x375 | Open « words, perfect summary » at 667x375, with the script and with it neutralised, measure the labels, and look at the picture at real size | The three labels start at 114.88 px, as without the script. « 10/10 » ends 1 px above « +70 » (108 and 109 px) and starts 2 px under its top, so it reads as centred on the same line. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-2230/04-words-667x375.png` and `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-2230/D1-on-above-off-below.png` | PASS |
| 04 | Result 4 | The three figures stay inside their columns, « 10/10 » clear of « +70 » | Open « words, perfect summary » and « endgames > summary » at 320x568, 375x553, 667x375 and 1280x800 | All inside. « 10/10 » is 30.72, 36, 31.97 and 36 px, and 13.92, 17.45, 12.01 and 207.12 px away from « +70 ». `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-2230/04-words-320x568.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-2230/04-words-375x553.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-2230/04-words-1280x800.png` and `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-2230/04-endgames-320x568.png` | PASS |
| 15a | Result 15 | The size shrinks and comes back when the open page is turned | Turn one open page eight times between 375x667, 667x375, 320x568 and 568x320, and read size and overflow at each frame | 36, 31.97, 36, 31.97, 30.72, 36, 30.72, 36 px. No sampled frame shows « 10/10 » out of its column, nor an intermediate size | PASS |
| 15b | Result 15 | The same holds with each of the four coach characters | Repeat row 04 with `flame`, `fighter`, `crown` and `grenadine` | The same sizes and gaps for the four | PASS |
| 15d | Result 15 | Nothing else changes on screen | Photograph seven screens of Mois des darons, Pragma and Last Loop, usual and longest data, with the script on and off | 56 pairs. No picture differs by more than 8 levels out of 255 on any pixel | PASS |
| 15e | Result 15 | Pragma: the « +9 » of a mashup is whole | Open the mashup screens on six sizes, and the chords at 375x553 and 1280x800 by eye | « +9 » is 19 px on each size, inside its square, never shrunk. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-2230/15e-pragma-mashup-375x553.png` and `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-2230/15e-pragma-mashup-1280x800.png` | PASS |
| 15f | Result 15 | Mois des darons: its own adapters still rule, the big score and the tilted texts keep their size | Open the standings, a task and the feed on six sizes | No size written by the shared script. The score passes its line by the 2 px of its own margin, as before. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-2230/15f-mois-standings-375x553.png` and `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-2230/15f-mois-standings-1280x800.png` | PASS |
| 15g | Result 15 | Last Loop: home and a runner | Open them on six sizes, usual and longest data | No text shrunk or outside. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-2230/15g-last-loop-runner-375x553.png` and `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-2230/15g-last-loop-runner-1280x800.png` | PASS |
| 15h | Result 15 | Archipel: no flicker of the clock | Let the clock run 7 s per screen at 375x553, 667x375 and 1280x800, from 1:30 and from 0:13, reading every large text at each frame | No large text changes size in any sampled frame, and the clock stays in its pill | PASS |
| 15i | Result 15 | Archipel: the points of the four seats have one same size at 320 px | Open the rush with four seats at 320x568 | 16.92 px for the four, and 16 px for the four when offers cross. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-2230/15i-archipel-four-seats-320x568.png` | PASS |

## Notes

- **15e.** The brief says « +9 » is one of three texts the script shrinks. It did not shrink on any of the mashup screens opened here, with a measure of mine at 320x568, 375x553, 390x650, 412x720, 667x375 and 1280x800. The case that shrinks it was not found.
- **15h.** It was not in the brief. I ran it because the fix also changes what the script measures at each change of the page, and the clock changes one text a second. It was not repeated with the script off, so smoothness stands from the 21:30 report. This machine draws the sea without a graphics card, and many frames are slow.
- **15d.** « Off » is this branch with the script neutralised, not `origin/main`.
- **15c.** The new scan of the nine applications is the main session's, on the previous commit. I did not run it here.
- No typed `agent-browser` screenshot was taken, so its page check did not run. The walk read the page errors and there were none.

## Verdict: PASS
