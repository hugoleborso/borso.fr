# Visual validation — Friction inventory of PR #606, disconnecting an assistant

- Continues: [`visual-validation-2026-12-27-0125.md`](./visual-validation-2026-12-27-0125.md)
- Spec: [`../inventory.md`](../inventory.md), items 3 and 4 of its section *What a member can check*
- App: mois-des-darons, at http://localhost:5182/
- Run at: 2026-12-27T02:12:41Z
- Tooling: agent-browser 0.45.1

## Test data

The data is that of [the report before](./visual-validation-2026-12-27-0125.md#test-data). Rows 3a to 3c ran on the same seven assistants, as `Barbecue` at 375 x 812 with real touches and as `Pantoufle` at 1280 x 720 with the mouse. Rows D1, 3d and the old list read of 3a ran as `Tondeuse` and `Bricole`. These lines are new.

| Field, list or state | Bound, as the line of code that sets it, pasted with its `path:line` | Values |
|---|---|---|
| Assistants, for item 4 | no bound on the count | seven, `Alpha` to `Golf`, each disconnected through the API while its question was open |
| The list read that follows a refusal | none, a state | at once, late, lost, and offline then back |
| A list read sent before a disconnection | none, a state | answers after it |

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| D1 | Item 4, row 18 | Disconnect an assistant that was already disconnected elsewhere. It leaves the list, and the question closes. | Opened the question, disconnected the assistant through the API, pressed `Déconnecter`. Then with the list read held, with the refusal held while another question was opened, and with the network cut between the refusal and the list read | The question and the row leave together, sampled every 10 ms, and no message shows in between. With the list read held, the question waits with its button disabled, then both leave. A late refusal takes its own row away and leaves `Déconnecter Delta ?` open with no message. Offline, the question waits, and both leave when the network is back. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0204/D1-before-375x812.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0204/D1-after-375x812.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0204/D1-after-1280x720.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0204/D1-list-held-375x812.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0204/D1-late-refusal-375x812.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0204/D1-network-back-375x812.png` | PASS |
| 3a | Item 3, rows 02, 06 and 17 | Disconnect an assistant. The question closes once the assistant has left the list | Pressed `Déconnecter` on `Claude` with the answer held, then let it come. Then, on `Echo`, let a list read sent before the disconnection answer after it | The question waits, its button disabled and `Claude` still listed. After the answer both are gone. The old list read brings back neither `Echo` nor its question. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0204/3-leaving-375x812.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0204/3-left-375x812.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0204/3-left-1280x720.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0204/3a-old-read-375x812.png` | PASS |
| 3b | Item 3 | and stays open with its message when the network fails. | Rejected the request as a lost network is, on `Claude Code`, then pressed the same button again | `Pas de réseau. Vérifie ta connexion et réessaie.`, the button back in use. The second press clears the message, then closes the question. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0204/3-failure-375x812.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0204/3-failure-1280x720.png` | PASS |
| 3c | Row 02, « the disconnection of an assistant » | The late answer leaves the question about another assistant alone | Closed the question on `ChatGPT ⚽` before its answer, opened the one on `Mistral`. Then two in flight, and a late failure | `ChatGPT ⚽` leaves the list, `Déconnecter Mistral ?` stays. With two in flight, the first answer leaves the second question waiting. A late failure shows no message in the other question. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0204/3-other-question-kept-375x812.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0204/3-other-question-kept-1280x720.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0204/3-late-failure-375x812.png` | PASS |
| 3d | Row 06, « Both read the live list » | The question follows the list | Opened `Déconnecter Foxtrot ?`, disconnected it through the API, then had the page read its list again, as a return to the tab does | `Foxtrot` left the list and the question closed, no `dialog` in the page. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0204/3d-list-read-again-375x812.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0204/3d-list-read-again-1280x720.png` | PASS |

## Notes

- Row 3b of the report before also held that an assistant already disconnected elsewhere kept its question open with `Cet assistant est déjà déconnecté.` Item 4 of the spec now asks the reverse, and row D1 checks it.
- D1, one state outside the wording of item 4: when every try of the list read fails after the refusal, the question stays open with `Cet assistant est déjà déconnecté.`, and the list behind says `Impossible de charger` with `Réessayer` above its old rows (`https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0204/D1-list-lost-375x812.png`). Pressing `Déconnecter` again once the network answered took both away. Not counted as a defect, because the page says its list is not up to date and offers the way out.
- At 1280 x 720 with 15 assistants the list scrolls with the page, so the header leaves the view (1313 px of page in 720). `scripts/browser/screens.ts` accepts it, « scrolls nowhere but through one list », so it is no FAIL. It is outside the rows of this recheck.
- The late answers were held by a script in the page, not by a slow line. Only the offline case used the browser's own offline mode. The counter of attempts was emptied with `psql` before the desktop runs, because connecting assistants had reached its limit. `agent-browser errors` was empty at the end of every run cited here.
- Rows 1a to 2b and I1 to I5 of the report before were not checked again.

## Verdict: PASS
