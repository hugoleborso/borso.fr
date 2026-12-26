# Visual validation — A search stops when its form closes

- Spec: [`../spec/spec.md`](../spec/spec.md)
- App: pragma, at http://localhost:5174/
- Run at: 2026-12-26T22:09:27+00:00
- Tooling: agent-browser 0.45.1, driven by Playwright over its CDP address
- Continues: visual-validation-2026-12-26-2135.md
- Commit: `7a718e408`, production build
- Rows checked: B7b, D7

## Test data

The data is in [the report of 21:35](visual-validation-2026-12-26-2135.md) and the one it links. No row was added to the database. The notice comes from `POST /api/songs` answered 422 in the browser. No bound was added. The seeded inspiration, which already holds a note, was also opened for edit.

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| B7b | Behaviour 7 | "The *Note* field starts on one line [...] and scrolls inside itself once the form is full." | *Passage* with a video: an empty note, then 4096 W, then 4096 letters in words, with no notice and with one, in French and English, on the six screens; the empty note and the 4096 letters in words again with the passage refused | empty: 44 px high everywhere; 4096 W at 412 x 720: 2176 px of text scroll in 122 px; on the five screens that must fit, the field is the only thing that scrolls in the form; `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2205/B7b-empty-fr-375x553.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2205/B7b-full-fr-412x720.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2205/B7b-notice-full-fr-375x553.png` | PASS |
| D7 | Behaviour 7 | "The *Note* field [...] grows with its text" | *Passage* with a video: click the empty *Note*, type one letter, a whole line, then lines two to four, then clear, with no notice and with one, in French and English, on the six screens | one letter and one line keep the field at 44 px and move nothing above it; at 412 x 720 it is 66, 90 and 114 px for two, three and four lines, and 44 px again once cleared; `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2205/D7-empty-fr-390x650.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2205/D7-one-letter-fr-390x650.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2205/D7-one-letter-fr-1280x720.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2205/D7-one-letter-en-320x568.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2205/D7-notice-one-letter-fr-375x553.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2205/D7-two-lines-fr-412x720.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2205/D7-four-lines-fr-412x720.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2205/D7-edit-fr-412x720.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2205/D7-typed-no-video-375x553.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2205/D7-typed-video-390x650.png` | PASS |

## Notes

- Question: should *Passage* also fit a desktop window lower than 720 px? At 1280 x 577, under one notice, the form with a video scrolls 368 px in 304 px, and the *Note* field is below the fold. That size is agent-browser's default window, taken by accident. It is not one of the six screens and the spec does not name it, so it is not counted as a failure. The page hook that reported it also printed two `ReferenceError: solveSimpleChallenge is not defined`, both raised inside the youtube.com embed. That screenshot backs no row. The two typed screenshots of D7, one of them with the video, printed neither message.

## Verdict: PASS
