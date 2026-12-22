# Visual validation — Every board screen fits in one glance

- Continues: [`visual-validation-2026-12-22-1821.md`](visual-validation-2026-12-22-1821.md)
- Spec: [`../spec/spec.md`](../spec/spec.md)
- Dev URL: http://localhost:5173/
- Run at: 2026-12-22T19:34:34+00:00
- Tooling: agent-browser 0.45.0

Rows checked: D13 of the report above, and the sentence of behaviour 18 on the band that takes the place of the coach's sentence. For D13 the assertion is the defect, and PASS means it is gone. D14 is a defect seen while checking them.

The run was in French, at commit `f26af715e`. "Five sizes" are 844×390, 667×375, 375×667 with a 20 px inset, and 375×647 with an inset of 0 and of 20 px. Distances to the band are measured on the shapes, and again with their white outline.

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| D13 | Seen (earlier report) | The lost-progress band cuts off the crown of *Majesté* each time he tosses it | Coach *Majesté*, IndexedDB refused, 30 right answers of today added so that the goal is reached (450/100) and the app itself chooses the proud mood. Come back to the coach and sample each frame for 6 s, at 844×390, 667×375, 375×667 and the eight installed sizes, with the lost-progress band alone, then with *Synchro en pause* or *Session expirée* above it | Gone. The crown is no longer tossed, and is wholly visible in the 12,920 frames of the 33 runs. The closest it comes to the band is 12.5 px, and 5.1 px with the outline, in landscape. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-1902/D13-crown-idle-844x390.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-1902/D13-crown-zoom-idle-844x390.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-1902/D13-crown-idle-667x375.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-1902/D13-crown-expired-375x647t20.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-1902/D13-crown-zoom-expired-375x647t20.png` | PASS |
| B18c | Behaviour 18 | The band takes the place of the coach's sentence, so one voice speaks at a time | Read the sentence on each frame of the runs of D13 and B18h, then once with no band | The sentence is visible in 0 of the 59,465 frames with a band. With no band it is there in each frame. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-1902/B18-real-400-375x667t20.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-1902/B18-real-401-375x667t20.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-1902/B18-no-band-375x667t20.png` | PASS |
| B18h | Behaviour 18 | the coach holds still under it | Sample on each frame the box of every shape of the coach, his opacity and his running animations. Four coaches, six moods, five sizes, one band and two, on load and on return. Then a real 400 and 401 on the sync, signed in, and a band that arrives while he is on the screen | In each of the 415 runs with a band the coach has one single position, full opacity and no running animation, from his first frame. This includes the worried and the calm moods, which still moved in the earlier report. No shape and no outline goes behind a band, with at least 4.9 px left. With no band he still jumps in and moves (`w-hop-in`, `coach-enter-happy`, `coach-idle-happy`). `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-1902/B18-real-400-844x390.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-1902/B18-real-401-844x390.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-1902/B18-real-401-375x647t20.png` | PASS |
| D14 | Seen | A star of the sky is drawn against the *r* of *Borsouvertures* and reads as an accent on the letter | Coach at 375×647 with a 20 px inset. Compare the box of each star with the box of the name, at the seven sizes and the eight installed sizes of behaviour 6 | A yellow star 6 px wide, at x 163 and y 37, shows from behind the top of the *r*. It is there with no band, with one and with two. At the 14 other sizes no star touches the name. `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/intelligent-clarke-sdhghf/docs/features/borsouvertures/one-glance-screens/validation/visual-validation-2026-12-22-1902/D14-star-behind-name-375x647t20.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/intelligent-clarke-sdhghf/docs/features/borsouvertures/one-glance-screens/validation/visual-validation-2026-12-22-1902/D14-star-behind-name-zoom-375x647t20.png` | FAIL |

## Notes

- D14: the name stays readable, so the defect is small. It shows only at 375×647 with the top inset still counted, one of the installed iPhone sizes of behaviour 6. The star twinkles, so it is stronger at some moments. A second star, 3 px wide, sits behind the *B* and does not show in the screenshot. The defect does not come from the band, since it is there without one.
- Method of D13 and B18h: the mood of the welcome sentence was changed in the module the browser received for the sweep of the moods, and the state of the sync was set through the app's own store. The runs with a real 400 and 401 used neither, and D13 used the mood the app chose.

## Verdict: FAIL
