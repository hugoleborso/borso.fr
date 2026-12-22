# Visual validation — Find the plan, not the next move

- Continues: [`visual-validation-2026-12-22-2140.md`](visual-validation-2026-12-22-2140.md)
- Spec: [`../spec/spec.md`](../spec/spec.md)
- Dev URL: http://localhost:5173/
- Run at: 2026-12-22T22:16:49+00:00
- Tooling: agent-browser 0.45.0

Rows 09 and 18 only, at commit `0c651ca2b`, signed out. Both now pass. The verdict is FAIL because of D1, a defect seen on the card of row 09.

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 09 | Behaviour 4 | The right reason names the feature of the position that calls for the plan | Play `dragon-answer-in-the-centre` to the end in French and English. Read the 46 right reasons in `strategy.json` against their positions | The card now says "The centre is still open, and his pieces face your king." / « Le centre est encore ouvert, et ses pièces regardent ton roi. » It is true on the board: no pawns are locked in the centre, and the queen on d2 and the bishop on e3 aim at h6. The 45 others name a feature, by my own reading, with no engine. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-2213/09-fr-why-question.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-2213/09-en-why-question.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-2213/09-en-why-verdict.png` | PASS |
| 18 | Behaviour 8 | A review of a removed card breaks no count | Write 8 right answers in the browser's store, on 8 kept cards, then on 2 kept and the 6 removed cards, then on the 2 kept alone. Read *Coach* and *Progrès* each time | *Stratégie* reads « 8 réponses » in both 8-answer cases (1381 and 1392), and « 2 réponses, provisoire », 1263, with the 2 kept alone. *Points en tout*: 147, 148 and 47. With the answers dated today, both 8-answer cases give a flame of 1 day and *Trouve le plan* 5/5. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-2213/18-eight-kept-themes.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-2213/18-two-kept-six-removed-themes.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-2213/18-two-kept-alone-themes.png` | PASS |
| D1 | Seen | After an answer, the verdict hides the brown bottom edge of the board's frame | Answer a card, let the animations end, measure the panel against the board | The frame is a 5 px shadow under the board. The verdict starts exactly where the squares end (y 427 at 375×667, 477 at 375×812 with insets, 541 at 430×932, 636 at 768×1024), so it covers those 5 px. The top edge stays. The question screens show both edges. At 1280×800 the panel is beside the board and hides nothing. `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/intelligent-clarke-sdhghf/docs/features/borsouvertures/find-the-plan/validation/visual-validation-2026-12-22-2213/D1-verdict-hides-frame.png`, before and after enlarged three times: `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/intelligent-clarke-sdhghf/docs/features/borsouvertures/find-the-plan/validation/visual-validation-2026-12-22-2213/D1-frame-before-after-enlarged.png` | FAIL |

## Notes

- Row D1: the light squares of the last rank then touch a panel of nearly the same cream, so the board seems to run into the verdict. Nothing I found in the specs or earlier reports of the app says this is wanted. The commit under test does not touch `TrainingVerdict.tsx`, and its only change to `BoardStage.tsx` names a container, so I infer that the defect is older. I saw it on this card only. The panel is shared by the training skills, so the others are probably affected too, which I did not check.

## Checks behind the PASS rows

- Row 09: at the 18 screen sizes of the earlier report, in both languages, the new reason raised no layout alert on the reason question or on its verdict. The arrow of the verdict is d6 to d5.
- Row 18: the 1381 and 1392 differ because the cards have different ratings. The six ratings kept for the removed cards equal those of `strategy.json` at `c9a249221`, before their removal. With 8 missed answers, 6 of them on removed cards, *Stratégie* reads « 8 réponses », 1123. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-2213/18-two-kept-six-removed-missed-themes.png`
- Row 18 was checked signed out only. The sync of such reviews is row 17 of the earlier report.
- Data added: reviews in this browser session's own store. Nothing was written to the local database.

## Verdict: FAIL
