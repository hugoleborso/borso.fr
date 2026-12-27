# Friction inventory of PR #616

Swept in a session of its own. Sources: `operator-messages.md`, the friction logs of the merge and the three it had left out, the spec, the sixteen validation reports, the pull request, its runs and job times, and the shipping session's transcript from 04:06 to 10:25, read by an agent. The transcript before 04:06 was not read. Times are UTC, on 2026-12-27 unless a date says otherwise.

| # | When | Friction | Sources / evidence | Cause | Elsewhere | Decision |
| --- | --- | --- | --- | --- | --- | --- |
| 01 | 2026-12-26 23:34 to 08:50 | Seven visual rounds, all failed, 30 defects named, many of them two parts of the table in contact | the seven visual reports | Root 1. Each fix measured the part it had been told about. Six contacts named from the second round to the sixth were all there at the first | PR #493, PR #582 | dantotsu: the-rush-offer-drawn-over-the-answers |
| 02 | this sweep | In production, a received offer covers up to 31 px of the answers to your own at 375 x 553 | measured on `7b00ef8f7` | Root 1. The fix that wrote names whole made the tray taller, and nothing compared it with the bar under it | none | merge into the-rush-offer-drawn-over-the-answers |
| 03 | logs 06:08 and 07:14 | The seat test passed on crowded seats, because every seat held the same counts and one unread font made it measure another | logs of `narrow-fixes` and `seat-row` | Root 1 | row 01 | merge into the-rush-offer-drawn-over-the-answers |
| 04 | 2026-12-26 23:24 and 01:14 | He asked why the tests run again at each step, and called it a big problem | `operator-messages.md` | Root 2 | PR #607, PR #610 | fixed: `chore(meta): run each test at one station`, #607. What was left is rows 05 and 06 |
| 05 | logs 06:26, 07:30 and 08:48 | Three reviews found no record of the gates pre-push had passed, and ran the core tests again | reports 0612, 0716 and 0835 | Root 2. The record knew one push and one commit. The branch had moved in two pushes, then ended on a document, then merged `main` | log 09:28 is another case, the push was still running | refactor: the record follows the pushes back to the base |
| 06 | the merge | The browser job of `main` went from 205 s to 412 s with this pull request, over the limit of 336 s | jobs of runs 52084575287 and 52093667260 | Root 2. The new tests of the row of seats opened one page per name, 327 of 895 test seconds | PR #610 row 08 | refactor: one page draws many states, and the tests the check of row 01 replaces leave. The first version still took 398 s in CI (run of `e76e73d56`), so fewer states are drawn, which took 324 s then 341 s on the same code. The deeper cause: Vitest sets `NODE_ENV=test`, so both browser suites built the site with the development React. On this machine an opened table took 815 ms and a drawn state 120 ms, against about 610 and 80 with the React that ships. `test:browser` now sets it in both, and a test holds it in Archipel. CI still took 324 s (run of `32b945009`). A probe on its machine (run of `8aaafd97d`) then showed the root: each drawn state waited 107 to 177 ms for pictures already decoded, where the older Chrome of this machine takes 1 to 3 ms. Each picture is now decoded once per page, and the job takes 298 s (run of `d53d4836d`), still over the budget of 280 s |
| 07 | logs 02:03, 02:21 and 09:22; 09:22 | Browsers left open by validators took a third of a core each. A run of 107 s took over ten minutes, and a push failed on two bot tests | logs of `fast-tests`; transcript 09:20 | Root 3. A session closes by itself after an hour, and a page with a live sea draws all that time | `the-gates-that-timed-each-other-out` | refactor: an idle session closes after ten minutes |
| 08 | the merge | Three friction logs of validators were not in the merge | the three files of this branch | Root 3. The pipeline copies a validator's report out of its worktree and nothing else | `worktree-agents-logged-friction-to-files-nobody-swept` | refactor: the agent that records the report brings the log too |
| 09 | logs 00:41, 03:16, 04:59 and 06:49 | No command puts a local game in a given state, or rolls a chosen total. One validator wrote 170 lines, another drew 110 rolls | four logs | The states exist as fixtures of the browser tests, and the local server cannot load one | row 01 | merge into the-rush-offer-drawn-over-the-answers: the browser tests now draw and check those states. Loading one in the local server is not built |
| 10 | logs 00:41, 04:12 and reports 2334 to 0338 | « 85 % of their first mockup size » could not be checked, for three rounds | behaviour 6 of the spec | The size was agreed against a picture nobody kept | none | no-op: one sentence, in one spec, and the operator chose the size on the mockup himself |
| 11 | 09:46 | Four browser tests passed here and failed in CI | log 09:46 | The image starts Chromium with other letter widths than the runner | none | fixed: `497ad7f17`, in #616 |
| 12 | logs 04:05 and 04:34 | The log of a roll was read before it was drawn, in 78 reads of 80 | logs of the review and `review-fixes` | The helper waited for the answer and not for the drawing | none | fixed: `03b13ee30`, in #616 |
| 13 | 09:50 | Three mutants survived in CI after a green local run | job `mutation (12/13)` of run 52090268055 | Code changed after the one local mutation run | PR #610 | no-op: CI is the station that holds it, and it did |
| 14 | 05:37, 09:05 and 2026-12-26 21:33 | He warned about bringing the branch up to date, and two pushes were refused for a conflict | `operator-messages.md`, logs | `main` took five pull requests during the night | PR #597 row 17 | no-op: each refusal is the rule it states |
| 15 | after the merge of #615 | The absence panel scrolled by 20 px after a merge resolved by hand | review 0924 | Two changes met on one panel | none | fixed: `6c9fac4b1`, in #616 |
| 16 | 2026-12-26 10:57 to 12:07 | The mockups ignored that the board is in relief, fonts took seven messages, and his comments on the page had not been read | `operator-messages.md` | The looks were drawn before the present screen was opened | PR #601 | no-op: said before the go, which is when a mockup is for |
| 17 | 09:04 | He asked for the merge again, five hours after his first order | `operator-messages.md` | Rows 01, 05 and 07 | none | merge into the-rush-offer-drawn-over-the-answers |
| 18 | 09:38 to 10:17 | The film took many tries, and an iPhone run stopped in its calibration | `operator-messages.md`; run 52090335842 | The recorder, and the simulator, which already tries several times | none | knowledge: agent-browser-cli-quirks |
| 19 | 10:20 | An agent called a sideways board cut when it scrolls | `operator-messages.md` | Read from a picture alone | none | no-op: measured, and it conforms |
| 20 | whole task | `npx` refused eight times, a piped push three times, discards twice, a whole browser suite twice | `hook:` lines | Each is the station that holds its rule | PR #610 row 16 | no-op: the refusal names what to send |
| 21 | log 2026-12-26 23:26 | A closed dialog gave the focus to the page with reduced motion on | log of `implementation-13` | The opener was hidden when the focus came back | none | fixed: `d719b6cba`, in #616, with a test |
| 22 | log 02:23 | A rush offer had no expiry, so the line of an expired offer was not seen | log of `visual-validation-02` | Only the offer of a robot to a person expires, and never in a rush (`trade.core.ts:92`) | none | no-op: the game follows its rule |
| 23 | report 0850 | Two lines of a name in emoji touch by less than a pixel | D30, dismissed in `8b7bdd199` | The line height of a name of two lines | the offer answers | no-op: the shipping session dismissed it with its measure, and the check leaves out the lines of one text |
| 24 | review of this sweep, 11:21 | The first version of the check cut each part to the window before it compared the two, so a seat 30 px outside passed. The next ones missed a seat wholly outside, a contact under the fold of a sideways phone, then a table that is itself outside | reports 1114, 1133, 1150 and 1208 | The window was taken for the page, and the check had no test that puts a defect in one | row 03 | fixed: `contacts.browser.test.ts` plants ten defects and reads their names |
| 25 | visual check of this sweep, 11:50 | The first fix of row 02 held two kinds of cards and failed on three. It also drew a count over the next card | visual report 1150, D1 to D3 | The tray was made smaller, and still had no limit | row 02 | merge into the-rush-offer-drawn-over-the-answers: the tray cannot pass its room |
| 26 | visual check of this sweep, 11:50 | The red mark of a refused action was cut by the tray | visual report 1150, D4, on `main` too | The mark is drawn with the board, under everything that floats | none | fixed: the mark stands above, in this pull request |
| 27 | review of this sweep, 12:43 | A received offer of many kinds took 210 px, one picture per card, and passed under its own buttons | technical report 1231 and visual report 1231, D5. Two wood and two brick for two wheat already passed under the refuse button at 320 px, on `main` too | The bar had no limit either | row 02 | merge into the-rush-offer-drawn-over-the-answers: past six pictures and numbers it draws one per kind, with the count, and at 320 px two large kinds a side at most |

The three ADRs of the merge are accepted.

## Causal tree

- A look he ordered at 12:07 reached production 22 hours later, with a defect no round had named
  - Each visual round found contacts the one before had in its pictures
    - **Root 1.** A contact belongs to a pair of parts, and each test measured one part, named by the last report
  - Tests ran again, and ran longer
    - **Root 2.** What a test run proves was tied to one commit, and what a page can show to one test
  - Agents slowed each other, and what they saw was lost
    - **Root 3.** What a validator leaves behind, a browser or a log, had no owner once its report was written

## Structure

- **What may touch.** `apps/archipel/browser/contacts.test-utils.ts` owns it. `browser-table.test-utils.ts` calls it on every state it draws. In a year the same check would live in `packages/shared/`, run on every application by `scripts/browser/screens.ts`, and no validator would measure a box. That is not built, because one application has layout tests today.
- **What pre-push proved.** `scripts/pre-push-passed.sh` owns it, and the range of a push stays in `scripts/pre-push-range.sh`.

## What the faster tests no longer check

- The log line is drawn for five totals of the dice instead of ten, in the base, large and cities games, and no longer in the two sea games. The widest rolls keep their own test.
- The row of seats is measured with every player's turn for one set of counts, and with one player's turn for the three others.
- The crowded table is drawn once, with the two widest names on alternate seats, and no longer once per name. The old tray put back still fails it at 320 x 568 and 375 x 553. An emoji counted too narrow is now caught by the row of seats alone.
- The hard names are measured beside the narrowest and the widest counts of the open seat, and no longer beside the two sets between them.
- The room under the face and the badge of the open seat is held at 1 px, where the face asked for 1.5. The room over the face, 1.5 px, is now the edge of the tile.
- The smallest card of the log line is measured on the widest rolls, and no longer on the widest discard.
- The mark of an answer stands 1 px or more under the name, where the test asked for 4.
- The build icons of 32 px are measured on four windows, by the test of the prices, and no longer by the test of the board too.
- The resting dice are held off an offer by the check, in place of a test of their own.

## Proof

| Defect put back | Before | After |
| --- | --- | --- |
| The tray of `7b00ef8f7` | all browser tests pass | the crowded table fails at 320 x 568 and 375 x 553 |
| The badge of the open seat at full size | not tried | six tests fail and name the face |
| The site as it was at each round | two contacts named at 03:38 | six found on the same code |
| The pushes of reviews 0612, 0716 and 0835, replayed | nothing printed, by their reports | the gates of each printed |
| A browser left idle, limit set to 5 s | open for an hour | closed 9 s later |
