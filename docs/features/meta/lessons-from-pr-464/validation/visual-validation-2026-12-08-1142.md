# Visual validation — the lift after a long press keeps the action sheet open

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Dev URL: http://localhost:5180/
- Run at: 2026-12-08T11:46:01Z
- Tooling: agent-browser 0.41.2

All rows ran on the `phone` session at 375 x 812, with touch emulation on (`maxTouchPoints: 5`, `pointer: coarse`, measured by `scripts/phone.sh touch`). Taps use `scripts/phone.sh touch`, swipes and drags `scripts/phone.sh swipe`. A long press is a CDP `Input.dispatchTouchEvent` hold of 900 ms (the app's `LONG_PRESS_DELAY_MS` is 450), sent by a scratchpad script that reads the open `[role=dialog]` during the hold and 800 ms after the lift, and logs `pointerdown`, `pointerup`, `touchstart`, `touchend` and `click` at window capture.

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 01 | Assertions L1 | A long press on the « Relations » tile of « Mémoire » opens the action sheet titled « Relations », and the sheet is still open after the finger lifts. | `/brain`, hold 900 ms on `a[href="/relations"]`, lift | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-08-1142/01-relations-sheet-after-lift.png`. Dialog during hold = `Relations`, after lift = `Relations`. Event log: `pointerup SPAN Relations 916`, `click BUTTON Fermer 918`, sheet still open | PASS |
| 02 | Assertions L2 | A long press on a todo row of the Todo screen opens its action sheet, and the sheet is still open after the finger lifts. | `/todos`, hold 900 ms on « Envoyer le devis à Acme », lift | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-08-1142/02-todo-sheet-after-lift.png`. Dialog during hold and after lift = `Envoyer le devis à Acme`, trailing `click BUTTON Fermer 921` swallowed. Repeated on « Consolider les chiffres Atlas » with the same result | PASS |
| 03 | Assertions L3 | With the sheet open, a tap on the dimmed area above it closes it. | Sheet open after L1 hold, `phone.sh touch 'button[aria-label="Fermer"]'` (scrim 0 to 812 px, tap at y 406, sheet top 659) | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-08-1142/03-relations-scrim-tap-closed.png`. `[role=dialog]` absent after the tap. Same on the todo sheet (sheet top 491): closed | PASS |
| 04 | Assertions L4 | With the sheet open after a long press, a tap on « Discuter » acts on the first tap. | L1 hold on « Relations », lift, then one `phone.sh touch 'text=Discuter'` | `tab list` after the single tap: new tab `t2` on `https://claude.ai/code/new?repo=hugoleborso%2Ftalos&q=…Relations…`; the click on the link had `defaultPrevented: false`. Repeated on the todo sheet of « Consolider les chiffres Atlas »: tab `t3` opened on the first tap | PASS |
| 05 | Assertions L5 | A tap on a todo row's text, with no long press before it, opens the todo's detail as before. | Fresh `/todos`, `phone.sh touch 'text=Appeler la banque'` | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-08-1142/05-todo-tap-opens-detail.png`. `URL = http://localhost:5180/todos/b2c3d4e5f6`, `h1 = Appeler la banque`, no dialog | PASS |
| 06 | Assertions L6 | A swipe right on a todo row checks it, and the tap that follows on another row opens that row's detail. | `/todos`, `phone.sh swipe 'text=Rappeler Alice Martin' 120 0`, then `phone.sh touch 'text=Relire la recette Acme'` | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-08-1142/06a-swipe-right-checked.png` (row struck through, toast « Cochée »), checkbox `checked = true`. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-08-1142/06b-next-tap-opens-detail.png`, `URL = http://localhost:5180/work-todos/e38d64ce-7f3d-49f8-bb2b-01977c414649`, `h1 = Relire la recette Acme` | PASS |
| 07 | Assertions L7 | A drag on a todo row released short of a swipe opens nothing. | Fresh `/todos`, `phone.sh swipe 'text=Appeler la banque' 50 0` (commit is 80 px) | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-08-1142/07-short-drag-opens-nothing.png`. `URL = http://localhost:5180/todos`, no dialog, checkbox `checked = false`, window-capture clicks `[]` | PASS |
| 08 | Edge (implied by L3) | After a long press whose sheet was closed by the scrim, the next tap on a row is not swallowed. | Hold on « Envoyer le devis à Acme », lift, tap scrim, `phone.sh touch 'text=Appeler la banque'` | Sheet `closed` after scrim tap, then `URL = http://localhost:5180/todos/b2c3d4e5f6` | PASS |
| 09 | Edge (implied by L5) | A press released before the long-press delay is a tap and opens the detail, with no sheet. | CDP hold 200 ms on « Appeler la banque » | Dialog during hold `null`, `click SPAN Appeler la banque 214`, `URL = http://localhost:5180/todos/b2c3d4e5f6` | PASS |
| 10 | Edge (375 px layout) | With the todo sheet open at 375 px, no element passes the viewport's right edge. | Hold to open the sheet, run the right-edge scan over `body *` | Scan result `[]`; `agent-browser errors` empty | PASS |

## Notes

- Every row passed, so no row needs a note on a defect.
- Row 07: Chromium sent no click at all after the 50 px drag (window-capture clicks `[]`), so this run shows what the user sees, nothing opening, but does not exercise the app swallowing a click after a short drag.
- Rows 06 and onward changed the local dev data. « Rappeler Alice Martin » is left checked in the seeded database.
- The talos site ships one locale here (French), so the overflow scan ran once.

## Verdict: PASS
