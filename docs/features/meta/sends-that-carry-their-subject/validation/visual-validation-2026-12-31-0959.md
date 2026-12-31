# Visual validation — A screen shows the failure and the wait of the send it is about

- Continues: [`visual-validation-2026-12-31-0926.md`](visual-validation-2026-12-31-0926.md)
- Spec: [`../spec/spec.md`](../spec/spec.md)
- App: talos (http://localhost:5180/), built from `048ddaed8`. The run this one answers had no FAIL row on last-loop-lepin and mois-des-darons
- Run at: 2026-12-31T10:05:38Z
- Tooling: agent-browser 0.45.1, with requests held or refused over CDP on its own session

## Test data

The data is the dev seed of Talos, as in the *Test data* section of [`visual-validation-2026-12-29-2230.md`](visual-validation-2026-12-29-2230.md). Line this run adds, for a page Behaviour 23 names:

| Field, list or state | Bound, as the line of code that sets it, pasted with its `path:line` | Values |
|---|---|---|
| Drafts | The dev seed of Talos | Three: with and without a subject, one recipient each |

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| D8 | Seen | Talos, page of a proposal: the message of the card just accepted hides neither `Refuser` nor `Commenter` | 375x812. Accept « Retenir qu’Alice préfère le matin », tap « Caler la séance de course », read what lies at the middle of each button. Then the six sizes | `https://screenshots-pr-633.preview.borso.fr/sends-2026-12-31-0959/D8-accept-then-next.png` message from 64 to 148 px, both buttons from 659 to 703 px, `elementFromPoint` gives each button itself. No overlap with either on the six sizes | PASS |
| 23a | Behaviour 23 | The message covers none of the buttons at the foot of the page of a proposal or of a draft | Proposal: message of another card, refused decision, decision taken back. Draft: `Copier` on the three drafts, refused `Envoyé`. Boxes crossed on the six sizes | `https://screenshots-pr-633.preview.borso.fr/sends-2026-12-31-0959/B23-taken-back-320x568.png` `https://screenshots-pr-633.preview.borso.fr/sends-2026-12-31-0959/B23-draft0-copied-375x553.png` `https://screenshots-pr-633.preview.borso.fr/sends-2026-12-31-0959/B23-draft-refused-320x568.png` no overlap with `Commenter`, `Refuser`, `Accepter`, `Copier`, `Envoyé`, `Abandonner` | PASS |
| 23b | Behaviour 23 | The message of the last gesture stands under the way back, on the page of a proposal still to decide and on the page of a draft | Same actions | `https://screenshots-pr-633.preview.borso.fr/sends-2026-12-31-0959/B23-refused-320x568.png` way back from 8 to 52 px at 375x812, top of the message at 64 px on the seven sizes measured | PASS |
| 23c | Behaviour 23 | The message of the last gesture stands under the way back, on the page of a proposal just decided | 375x812. Open « Relancer Alice sur le devis », tap `Accepter` | `https://screenshots-pr-633.preview.borso.fr/sends-2026-12-31-0959/B23-own-decision.png` message from 678 to 740 px, at the foot of the page. Way back from 8 to 52 px | FAIL |
| 21 | Command | Nothing scrolls, is cut, covered or squeezed on the walked screens of Talos | `pnpm screens talos` | `talos: no defect on 144 screens and sheets, 2856 measures` | PASS |
| D9 | Seen | Talos, page of a draft: the message hides the recipient, which is a link, with the channel and the status | Open the draft to Emma Lefort, tap `Copier`, press the middle of her name. Then the same under a refused `Envoyé` of another draft, with the real durations | `https://screenshots-pr-633.preview.borso.fr/sends-2026-12-31-0959/D9-before.png` `https://screenshots-pr-633.preview.borso.fr/sends-2026-12-31-0959/D9-copied.png` `https://screenshots-pr-633.preview.borso.fr/sends-2026-12-31-0959/D9-refused.png` the press opens nothing. Still covered 20 s after the refusal | FAIL |

## Notes

- **23c, the page of a proposal just decided.** Once `Accepter` is tapped, the page shows the decided row and no button at its foot, and the message goes to the foot. It covers no button: `Revenir sur ma décision` is at 127 to 171 px. Only the place differs from the sentence of the spec, which speaks of « the page of a proposal » without a condition. The code moves the message only on a page that holds `data-bottom-buttons`. Either the place or the sentence has to change.
- **D9, the message over the recipient of a draft.** The message stands from 64 to 118 px and the link from 52 to 96 px, or from 64 to 108 px on the taller screens. The middle of the link is under the message on the six sizes and for the three drafts of the seed. After `Copier` it clears by itself, about 4 s after the tap. A refusal has no duration (`danger: null` in `toast.core.ts`), so the link stays out of reach until the message is closed. Once the message has left, the same press opens the page of Emma Lefort. The message also covers part of the subject of a draft at 375x553, 390x650, 320x568 and 667x375. On the page of a proposal it covers no control's middle, but at 320x568 it hides the whole title of « Caler la séance de course de la semaine » and the top 5 px of its tabs, while the message of the card before is shown (`https://screenshots-pr-633.preview.borso.fr/sends-2026-12-31-0959/D8-choices-320x568.png`). `pnpm screens talos` reports none of this.
- The six-size measures of D8, 23a and 23b ran with the 4 s and 6 s durations of the message lengthened to 60 s in the browser, so that it stayed on screen. D9 was timed with the real durations.

## Verdict: FAIL
