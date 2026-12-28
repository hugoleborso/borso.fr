# Friction inventory of PR #622

Swept in a session of its own. Sources: `operator-messages.md`, the friction log of the merge, the spec, the sixteen validation reports, the pull request, its CI runs and their pictures, the open pull requests, and the shipping session's transcript from 11:08 to 19:32, read by an agent. The transcript before 11:08 was not read. Times are UTC, on 2026-12-27 unless a date says otherwise.

| # | When | Friction | Sources / evidence | Cause | Elsewhere | Decision |
| --- | --- | --- | --- | --- | --- | --- |
| 01 | 18:05 | The walk was clean here and red in five CI jobs. In Last Loop it named 10 defects no user has | run 52149585853 and its pictures | Root 1. Fonts came from Google, which the walk blocks, so each machine drew its own | none | fixed: `cc712c2d7`, in #622, where the walk also names a font asked from another host |
| 02 | 18:05 | In the same run, a score of Borsouvertures and a field of Pragma, in fonts the sites ship | the same run | Root 1. The CI browser rounds each letter to a whole pixel, and the one here does not | PR #616 row 11, eight hours earlier | dantotsu: the-score-wider-than-its-column. The score was 101 px wide in a column of 88 on both machines, and the rounding only showed it |
| 03 | 18:01 | A test of the measure passed here and failed in CI | log 18:01, `06d3d8fab` | Root 1. The test started its own browser, with neither setting | `grep -rn "chromium.launch"` found seven launches with three different settings | refactor: `launchChromium` starts every browser that measures a page |
| 04 | 14:21 to 17:47 | The live look named controls that nobody loses, in three visual rounds of five | visual reports 1441 and 1622 (row 12b), technical reports 1622 (A07) and 1727 (A06) | Root 2. Two measures of one thing. #617 wrote the second while this branch held the first, and the merge kept both | PR #615 row 10, PR #618 row 13 | refactor: `screens.ts` keeps the shared measure alone |
| 05 | 02:44, 03:51, 15:08, 16:45, 17:11 | Two validators waited for each other's walks. Nine applications took 57 minutes for 25 of walking | five log lines | Root 3. Both walked the same commit, and the lock knew only that a walk was running | PR #616 root 2 | refactor: a caller that waited for the same walk takes its result |
| 06 | 01:41 to 11:42 | Five technical rounds failed, with 10, 5, 2, 1 and 2 blocking findings | the reports of 0141, 0543, 0810, 0939 and 1109 | Root 4. The command had tests for what it names, and none for what it must not let through: a page that loads, fails, freezes or crashes | none | fixed: in #622, each finding has a test that plants it |
| 07 | 12:07 to 18:37 | Six more technical rounds, all passed | the reports of 1207 to 1837 | Each followed a change made after the one before: a minor finding, row 04, then rows 01 and 02 | PR #618 row 10 | merge into rows 01 and 04 |
| 08 | 02:44, 03:51 | An error thrown in a timer reached nobody, and a page still loading was measured | log lines, visual report 0141 | Playwright's fixed clock swallows the error, and no entry said what a loaded screen shows | none | fixed: `196bb1567` and `8ac4351fc`, in #622 |
| 09 | 08:52 | The screen named « unknown song » showed a known one | log line, report 0810 | The fixture still listed the song | looked for again here: the text of every screen of the nine applications was compared, and the entries that show one page are the same page for a reason | fixed: `829b62ece`, in #622 |
| 10 | 13:49 | The walk missed the original cut of « À venir » after the proof said it named it | visual report 1235, row 15c | It measured the text in the canvas default font, because the browser gives no short form for a font with tabular figures | none | fixed: `6c249c990`, in #622 |
| 11 | 06:32, 13:49 | A page that draws no frame held the walk for 27 minutes, then was not measured | two log lines | A wait on a frame had no limit | none | fixed: `611a02757` and `6c249c990`, in #622 |
| 12 | 08:52, 11:42 | `vitest --changed` ran no test after a change to the walk, and exited 0 | two log lines | These tests need a browser and have a configuration of their own | none | no-op: the `screens-measure` job runs them on each such change. The whole file set took 156 s here, too long for a push |
| 13 | 02:44 to 17:47 | The five minutes of CI could not be checked before the pull request | row 13 or 13a of the five visual reports | CI runs on a pull request, and the branch had none before 17:56 | none | no-op: read in the first run, 254 s at most by the pull request. Running CI on every push would add runs the operator already found too many |
| 14 | 05:03 to 17:15 | Seven pushes were refused for a conflict | `hook:pre-push-conflict` | `main` moved | PR #616 row 14 | no-op: each refusal is the rule it states |
| 15 | after 18:29 | A correction of a document cost one whole CI run, and each move of `main` another | runs of 18:52, 19:06 and 19:20 | The counts of the ADR were written from memory and read by the last review | none | merge into row 01: the ADR exists because of it |
| 16 | after the go | Eleven font packages entered three sites | ADR-2026-12-27T1813 | Row 01. The branch had listed Google's fonts as a limit at 14:33 | none | no-op: the ADR records the choice, and the session wrote at 18:29 that the limit should have been removed at once |
| 17 | 15:08, 16:45, 17:47 | A typed screenshot shot a blank tab | three log lines | Another `AGENT_BROWSER_ARGS` relaunches the browser | PR #595 row 14 | no-op, already covered: `agent-browser-cli-quirks` says it and the page check names a blank tab |
| 18 | 2026-12-26 22:06 | The walk's brief proposed to cut names, and a test of Last Loop refuses it | log line | The application's own rule | none | no-op: the test held |
| 19 | the session's end | The operator was told that Last Loop would keep its fonts offline, which was wrong | `operator-messages.md` | Said before it was read | none | no-op: corrected in the next message |
| 20 | whole task | `npx` once, a swallowed push twice, three briefs refused | `hook:` lines | Each is the station that holds its rule | PR #616 row 20 | no-op: the refusal names what to send |
| 21 | 21:20 to 22:20, this sweep | The operator refused three answers: a setting of the browser, a size fitted by hand to one figure, then a lint on one application out of nine | his messages | Root 5 | PR #616 row 11 was closed where it showed | dantotsu: the-score-wider-than-its-column, and `/after-task-kaizen` now starts at the one place every application goes through, and fixes them all |
| 22 | 22:44, this sweep | The walk of borso.fr failed once in nine runs of CI, on a page that took over 10 s to open | job 161363899083 | Each page of the walk draws the galaxy on the processor, several at once. Without 3D the walk went from 58 s to 28 s on this machine | PR #616 row 07 | refactor: a walk whose 3D is decor only says so in `has3dDecorOnly`, and opens without it |
| 23 | 22:47, this sweep | In a browser without WebGL, the start page of borso.fr threw « Cannot set properties of null » | the walk, once 3D was off | The galaxy was mounted without asking whether the browser can draw it | Archipel already asks | fixed: the page opens without its stars, in this pull request |
| 24 | 01:10, this sweep | Six large texts shrank twice on a phone 320 px wide, and three sizes of the family pages did not follow the scale | visual validation, rows 02a to 02d, then the fifth, in Archipel, and the sixth, in Pragma, in the reviews of 01:27 and 02:35 | The scale was added under the narrow-phone sizes it replaces, and the check read classes alone | the nine applications, by the check | dantotsu: the-score-wider-than-its-column. No size of letters is kept for a narrow phone any more, and the check that asks Tailwind for the rule of each class refuses one, because a pattern on the class missed a spelling in four reviews |
| 25 | 01:10, this sweep | The avatar covers a third of the winner's crown in Skull King at 320 px | visual validation, row D2, and `main` does the same | The crown is drawn under the portrait, in a gap that shrinks with the tile | none | fixed: the crown is drawn above, in this pull request |
| 26 | 01:54, this sweep | `pnpm screens` answered « no defect » for a centred score wider than its tile | technical validation of 01:27, B05 | The box of a centred item grows with its text, and the measure compared the text with that box alone | Skull King: « +530 » is 41 px wide in a cell of 37 px at 320 px. Last Loop, at 320 px: a birth date and « Choisir un fichier » leave their row | refactor: the measure compares it with the row too, and the three are fixed |
| 27 | 04:34, this sweep | In Last Loop, the accent of « VALIDÉE » touches the line above, on every phone | visual validation of 03:45, row D3, and `main` does the same | Lines 0.92 of the letters apart leave no room for an accented capital | « Équipe complète », and each title that can hold a typed name | fixed: `--leading-tight` holds the line of every title, typed name and error of Last Loop, from the ink of its four fonts and the pixel a browser rounds a line by, in this pull request |
| 28 | 05:39, this sweep | `pnpm screens` failed on Last Loop in one run and passed in the next | technical validation of 06:30, row C04, then « punch station » in the run after | A step of the walk clicked or filled an element from a script, which throws when the element is not there yet | The same steps in borso.fr, Mois des darons and Borsouvertures | fixed: `press`, `select` and `on` are steps of the walk that wait for their element, in this pull request |
| 29 | 07:30, this sweep | In English, « ex aequo » runs over the photo of a tied runner, with ordinary data, and `main` does the same | visual validation of 07:30, row D8 | The column of the rank keeps 28 px, the width of the French word | Runners, relays, archives and the list of runners to follow, and the walk opens the French site alone | fixed: the column grows with its word, and the walk opens a tied runner in English on two screens, in this pull request |

The two ADRs of the merge are accepted.

## Causal tree

- A command that replaces ten visual passes took sixteen validation rounds and a red first CI run
  - The same page had different widths on two machines
    - **Root 1.** Each script starts its own browser, so the settings that make a measure repeatable are found again by each one
  - The live look and the command disagreed
    - **Root 2.** « Is a control covered » had two owners, and a merge with two sides kept both
  - Agents waited for each other
    - **Root 3.** The lock protects the machine and forgets what the walk before it proved
  - Reviews found what the command let through
    - **Root 4.** A check was tested on what it says, and not on what it must refuse
  - The first answer of this sweep was a setting of the browser
    - **Root 5.** The method asked for causes, and never for the one place that could hold the rule. It also told the sweep to ship a first step and leave the rest on the page, so each answer was a piece

## Structure

- **What size a text has.** `packages/shared/styles/type-scale.css` owns it for the nine applications, and `check-stylesheet-contents` refuses the way around. A text in a box that does not follow the screen copies `@Blueprint atom-text-sized-by-its-box`.
- **How a browser starts.** `scripts/browser/chromium.setup.ts` owns it, with `fonts.conf` beside it. The lint configuration refuses `chromium` from `playwright` anywhere else. One launch keeps its own, in `apps/pragma/browser/band-phone.test-utils.ts`, with its reason on the line. The browser of `agent-browser` is started by that tool and does not read this file.
- **What does not fit.** `scripts/screens/layout-scan.ts` owns what is cut, covered or squeezed, and `SCROLL_SCAN` what scrolls. In a year `apps/archipel/browser/contacts.test-utils.ts`, which finds two parts in contact, would be one more kind of defect of the same measure. That is not built here.

## What the live look no longer names

A control covered on less than a fifth of its height, or on its sides alone while its text is whole. The false names of the reports were a link whose empty margin alone was covered, a password field under its own button, and a link shortened with « … ».

`apps/borso-fr/scripts/screenshot.mjs` is deleted. It shot one page on three sizes, and `scripts/browser/screens.ts` shoots any page on the six.
