# Visual validation — A deleted edition takes no write, and a runner is told what was refused

- Spec: [`../spec/spec.md`](../spec/spec.md)
- App: last-loop-lepin, at http://localhost:5173/
- Run at: 2026-12-27T15:04:58Z
- Tooling: agent-browser 0.45.1
- Continues: [`visual-validation-2026-12-27-1650.md`](visual-validation-2026-12-27-1650.md)

Every row passes. Once the bibs are all taken, the refusal hides less of the waiting list button than the screen hid before it, with one, two and three expired clicks.

Checked at 5e4479254. Behaviour 19b alone was measured again, because its line in the spec changed. Since cd7b000aa, the commit of the 1650 report, the only file changed under `apps/` is `offline-writes.test.tsx`, so the other rows are carried over.

## Test data

The data is that of [the 1650 report](visual-validation-2026-12-27-1650.md#test-data) and of the reports it continues. These lines are new.

| Field, list or state | Bound, as the line of code that sets it, pasted with its `path:line` | Values |
|---|---|---|
| Solo bibs left with one to three expired clicks | No bound read, a state | 47 to 49 of 50 |
| Every bib taken | No bound, a state | Three solo bibs and the relay bib held by four other runners |

Rows were made through the app's own API and forms. `psql` emptied tables between cases, shortened the time to claim and set the number of solo bibs to 50.

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 19b-2a | Behaviour 19b | With one to three expired clicks and bibs left, the button of the bib stays above the bar, on every screen the app has to fit | Shotgun page with one, two and three expired clicks and 47 to 49 of 50 solo bibs left, emergency phone changed on another device, bib asked. FR and EN | Not covered on any of the four screens. At 375 × 553 it ends at 481 for a bar at 485, at 390 × 650 at 574.8 at most for 582, at 412 × 720 at 636 for 652, at 1280 × 720 at 704 at most for 720 `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1810/19b-left-after-1-fr.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1810/19b-left-after-2-fr.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1810/19b-left-after-3-fr.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1810/19b-left-after-3-en.png` | PASS |
| 19b-2b | Behaviour 19b, was 19b-2 in 1650 (FAIL) | Once the bibs are all taken, the refusal hides no more of the waiting list button than the screen hid before it | The same page at 375 × 553 with the three solo bibs held by other runners, measured just before the bib is asked and just after the refusal. Then with the relay bib taken too. FR and EN | The refusal hides less in the twelve cases, see the table below `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1810/19b-solo-before-1-fr.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1810/19b-solo-after-1-fr.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1810/19b-solo-before-2-en.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1810/19b-solo-after-2-en.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1810/19b-solo-before-3-en.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1810/19b-solo-after-3-en.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1810/19b-all-before-1-en.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1810/19b-all-after-1-en.png` | PASS |
| 19b-3 | Behaviour 19b | The page does not scroll | As the two rows above, once the refusal is on screen | At 375 × 553 the page is 553 px high in the eighteen cases. With bibs left it is as high as the window on the three other screens too. With the solo bibs taken those three were measured in [the 1650 report](visual-validation-2026-12-27-1650.md#assertions) `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1810/19b-solo-after-3-fr.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1810/19b-all-after-3-fr.png` | PASS |
| 19b-1 | Behaviour 19b | A detail changed meanwhile takes two lines at 375 px. The list of the clicks gives the room that is missing, down to 48 px, and scrolls to its end with nothing drawn over it | Carried over. The two lines and the 48 px were measured again here | PASS in [the 1650 report](visual-validation-2026-12-27-1650.md#assertions), row 19b-1. Here, two lines and a list of 48 px at 375 × 553 in the eighteen cases | PASS |
| 19b-4 | Behaviour 19b | On the page of a place with a click to claim, the page is no longer than before the refusal | Carried over | PASS in [the 1650 report](visual-validation-2026-12-27-1650.md#assertions), row 19b-4 | PASS |
| D22, 17a to 17e, 19a, 19c, 19d | Seen, behaviours 17 and 19 | The rows of the 1650 report under these numbers | Carried over | PASS in [the 1650 report](visual-validation-2026-12-27-1650.md#assertions) | PASS |

What the bar hides of the 44 px of « Liste d'attente » / "Waiting list" at 375 × 553, for a bar at 485. French and English measure the same. Scrolling to the end shows no more of the button, before or after.

| Bibs taken | Expired clicks | Before the refusal | After it |
|---|---|---|---|
| Solo | 1 | 19.6 px, ends at 504.6 | 19.4 px, ends at 504.4 |
| Solo | 2 | 44 px, ends at 560.9 | 19.4 px, ends at 504.4 |
| Solo | 3 | 44 px, ends at 598.7 | 19.4 px, ends at 504.4 |
| Solo and relay | 1 | 12.3 px, ends at 497.3 | 8.4 px, ends at 493.4 |
| Solo and relay | 2 | 44 px, ends at 554.8 | 8.4 px, ends at 493.4 |
| Solo and relay | 3 | 44 px, ends at 592.9 | 8.4 px, ends at 493.4 |

## Notes

- **19b-2b.** The button is still cut after the refusal, by 19.4 px or 8.4 px. The spec now accepts it.
- **19b-3.** « The page does not scroll » was judged with the refusal on screen, which is what the line is about. Before it, the page scrolls by 8 px with two clicks and 46 px with three when the solo bibs are taken. The 1650 report measured the same on `main`, so this has no row.
- **Three clicks with bibs left.** The 1650 report could not draw this state. It was drawn here, in French and in English.

## Verdict: PASS
