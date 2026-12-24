# Visual validation — Every Skull King screen fits

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Dev URL: http://localhost:5178/
- Run at: 2026-12-23T17:46:55+00:00
- Tooling: agent-browser 0.45.0
- Continues: docs/features/skull-king/screens-fit/validation/visual-validation-2026-12-23-1735.md

Rows checked: D7, 81, 82, 83, 72, 01, and home at rest. Kept rows keep their numbers. Rows 88 to 91 are new.

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| D7 | Seen | After a player is added, the old error on « Jouer » no longer comes back | Three players seated, type « Zoé », « Jouer » with the creation request aborted, « + », confirm. With 3 and 16 known players, at 375 x 550, 375 x 667 and 1280 x 720, by Enter and by the check button, by touch at 375 | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1741/23-field-back-3-375x667.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1741/24-confirmed-3-375x550.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1741/24-confirmed-3-375x667.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1741/24-confirmed-16-375x667.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1741/24-confirmed-3-1280x720.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1741/26-error-again-3-375x667.png` In the 12 runs, no `[role=alert]` 0.5 s and 3 s after the confirmation, « Zoé » is seated and has the focus. A new failure on « Jouer » shows the error again | PASS |
| 81 | Behaviour 1 | An error on « Jouer » takes the place of the name field | Type « Zoé » in the field, tap « Jouer » with the request aborted, same 12 runs | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1741/21-typed-3-375x667.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1741/22-error-3-375x667.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1741/22-error-16-375x550.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1741/22-error-16-1280x720.png` The field leaves, « Quelque chose est passé par-dessus bord. Réessaie. » shows between the list and « Jouer ». « Jouer » stays at 394, 511 and 564 | PASS |
| 82 | Behaviour 1 | « + » brings the field back with what was typed | Tap « + » after the error, same 12 runs | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1741/23-field-back-3-375x550.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1741/23-field-back-16-375x667.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1741/23-field-back-16-1280x720.png` The field holds « Zoé » and has the focus, the error is gone. After « Zoé » is confirmed, the next opening is empty | PASS |
| 83 | Behaviour 1 | Confirming a name clears the error. So the page holds on a phone 550 px high | Every state above at 375 x 550, then a sweep from 550 to 960 high, insets 0 and 50/34, 0 to 16 known players, idle, naming, error and both orders of the last two | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1741/22-error-3-375x550.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1741/24-confirmed-16-375x550.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1741/26-error-again-3-375x550.png` Page 550 of 550, code form ends at 526. 874 readings, no overflow, no overlap, nothing past the right edge | PASS |
| 72 | Behaviour 1 | It is as tall as its players, up to the room left | Measure the window and its content at rest and in the sweep | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1741/10-rest-3-375.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1741/10-rest-16-375.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1741/24-confirmed-3-375x667.png` One row: 140 px, its content of 114 plus 26 of rim. Two rows: 242, content 216 plus 26. Sixteen known players: 246, 363 and 416 at 550, 667 and 720 high, 16 px above « Jouer ». No reading cuts the list while room is left | PASS |
| 01 | Behaviour 1 | « Jouer », the code field and its buttons stay at the bottom, and the title at the top | Sixteen known players, scroll to the middle and the end, then name a player | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1741/11-middle-16-375.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1741/12-end-16-375.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1741/11-middle-16-1280.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1741/12-end-16-1280.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1741/21-typed-16-375x667.png` « Jouer » at 511 and the code form ending at 643 of 667 in every state. 564 and 696 of 720 on the desktop. The window starts at 132 under the title in every state | PASS |
| 88 | Caller | Home at rest with 3 known players, 375 x 667 | Open `/`, typed `agent-browser screenshot` | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1741/10-rest-3-375.png` Title, window of one row with « + » inside, free wood, « Jouer » and the code field at the bottom. Page 667 of 667, no page error, both hooks silent | PASS |
| 89 | Caller | Home at rest with 3 known players, 1280 x 720 | Same | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1741/10-rest-3-1280.png` Same order, column centred, window 140 high. Page 720 of 720, both hooks silent | PASS |
| 90 | Caller | Home at rest with 16 known players, 375 x 667 | Same, then wheel on the list and on the title | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1741/10-rest-16-375.png` Three rows and the top of a fourth, cut in the shadow of the rim. The list alone scrolls, 522 in 337, `scrollY` stays 0 | PASS |
| 91 | Caller | Home at rest with 16 known players, 1280 x 720 | Same | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1741/10-rest-16-1280.png` Four rows of portraits, the names of the fourth under the rim. The list alone scrolls, 522 in 390, `scrollY` stays 0 | PASS |

## Notes

- Question: at 1280 x 720, two neighbours with names of 16 characters read almost as one line, « Marie-Charlotte1 Maximilien-Hu… », because the columns are 4 px apart. Each name stays centred under its portrait. Is a wider gap wanted?
- Tooling: the four captures at rest were typed with `agent-browser`, so the `[page-health]` and `[screen-fits]` hooks could check them, and they printed nothing. The other captures and measures came from Playwright scripts, which the hooks do not see.
- The list was scrolled with the mouse wheel, not with a finger. Taps at 375 were Playwright touch taps.
- Home was checked signed out and in French only.
- The known players were written in the browser's storage and the creation request was aborted, so no data changed on the local database. BRIG was not opened, because no row of this round needs it.

## Verdict: PASS
