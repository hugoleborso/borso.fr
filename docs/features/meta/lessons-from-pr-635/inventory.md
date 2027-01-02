# Friction inventory of PR #635

Swept in a session of its own. Sources: `operator-messages.md`, the friction logs of the merge (the branch's and its agents'), the spec, the eleven validation reports, the pull request, its CI runs, the open pull requests, and the shipping session's transcript from 01:42 to 02:05. The transcript before 01:42 was not read. Times are UTC, on 2027-01-02 unless a date says otherwise.

| # | When | Friction | Sources / evidence | Cause | Elsewhere | Decision |
| --- | --- | --- | --- | --- | --- | --- |
| 01 | 23:43 to 00:30 | Bids, tricks, abilities and players still let the last write win in silence. Three rounds found them one after the other | technical reports 2339 (Notes), 2357 (A04) and 0030; five rows of *Decided after the go* | Root 1. The spec named the cards, and the code takes an edit that says nothing of what was seen for a valid one | The finish time of Last Loop and the task limit of Mois des darons, both proven here | dantotsu: the-finish-time-a-second-organiser-erased. Skull King itself was fixed in #635 |
| 02 | 00:00 | A bid and the tricks that depend on it both landed, for +60 instead of -10 | report 2357, A04; log of `technical-validation-02` | Root 1. Each cell was compared alone, and a made bid reads its tricks from the bid | none found | fixed: `8df6a45fc`, in #635. The standard now asks for both values |
| 03 | 01:41 | Home held sideways was called cut. It scrolls by 33 px, which the standard allows | log 01:41; replayed at `dc86b268c` | Root 2. CLAUDE.md forbids any scroll, and the standard allows it sideways | PR #623 row 19 | dantotsu: the-home-page-called-cut-that-only-scrolled |
| 04 | 01:43 to 01:55 | That fix took three reviews, two of them FAIL, one on a reason nobody measured | reports 0144, 0149 and 0154 | Root 2. The work had no reason to exist | none | merge into the-home-page-called-cut-that-only-scrolled |
| 05 | 01:16 | The session rewrote `state.json` twice to have its own fix reviewed | `fbc1c9100`, report 0119 (Notes), log of `implementation-11` | Root 3. The pipeline counted reviews, and a fix made by hand changes no count | the-review-that-stopped-before-the-last-change | refactor: a new run asks git whether code changed since the reviewed commit |
| 06 | 01:22 | A reviewer was sent on a diff of reports and logs alone | report 0122, log of `technical-validation-06` | Root 3. Any fix round called for a review, whatever it changed | none | refactor: a round that changes documents alone calls for none |
| 07 | 23:43 to 01:24 | Seven recording agents were refused the `git status` their brief asked for | seven lines of the agents' logs | Root 4. The brief asked for git in another worktree, which the guard refuses | the-validator-briefs-the-worktree-guard-refused | merge into the-validator-briefs-the-worktree-guard-refused: that entry ended on a sentence, and the sentence was copied wrong. The brief now asks for `diff -rq`, as the agents did, and a test reads every brief for the refused command |
| 08 | 01:13, 01:20, 01:23 | One brief said both to commit and to commit nothing | three lines of the agents' logs | Root 4. A shared paragraph was added to a validator that must not commit | none | refactor: the paragraph takes what to commit as its argument |
| 09 | 02:00 | The merge was refused over three friction lines, and CI ran again for them | `operator-messages.md`; CI run of `678e9f5f4` | Root 5. Hooks write a tracked file after the last commit, and the merge wants none changed | the-run-record-that-kept-its-own-pull-request-closed | refactor: the merge lets the hooks' own files through, and a kaizen starts only once its branch holds them |
| 10 | 23:50, 00:26 | `pnpm screens --shots` left an empty folder, twice | two log lines | It shot defects alone, and said so nowhere | none | fixed: with `--only`, it shoots every screen, in this pull request |
| 11 | 00:41 | The walk stopped on a missing `index.html` while another command built the site | log of `visual-validation-01` | Both use the same `dist`, and a build empties it | none | fixed: the walk serves its own copy. Two builds at the same second can still meet |
| 12 | 00:55, 01:02 | Two rows on English texts were marked UNVERIFIABLE, and a recorded script reaches them | visual reports, rows 31 and 54; log 01:27 | The entry is printed on `agent-browser`, among 500 lines, and not on the address the validators tried | PR #532 | knowledge: agent-browser-cli-quirks, now printed on `lng=en` |
| 13 | 23:38 | The first mutation run came after six slices and left 22 mutants | log of `implementation-07` | The pipeline grades once, at the end, by choice | none | no-op: one agent killed them in six minutes, and one run a slice would cost more |
| 14 | 23:38 | The socket hook of Banana Rush keeps three checks no test can kill, and has no test | log of `implementation-07`, report 2339 (Notes) | Two copies of one hook | Archipel | no-op: draft #633 moves the connection to `packages/shared` and tests it |
| 15 | 00:55 | The digit of a counted 8 or 7 was hidden by its badge, and the round grid had a seam | visual report 0038, D1 and D2 | Two new drawings, seen for the first time by the validator | none | fixed: `9fc0b16c1` and `8a6dbbbcf`, in #635 |
| 16 | 00:36, 01:16 | The open pirate sheet hid what another phone had changed | reports 0030 and 0111 | Root 1. The screen kept its own copy after the write | The finish time field of Last Loop | fixed: in #635, and the same in this pull request |
| 17 | 22:50 | A table of 35 players outgrows a socket message | log of `technical-conception-01`; row 3 of *Decided after the go* | The operator lifted the player limit in the spec, and the plan measured the consequence | none | no-op: the plan is the station that should find it, and it did |
| 18 | 22:52 to 00:26 | Twelve more rows of *Decided after the go*: the sentence of a refusal, the grid above eight players, the correction sheet, the line above `Jouer` | the spec | The mockup showed one size and no refusal | every feature with a refusal | no-op: draft #633 rewrites the specification skill, and each choice followed a written rule |
| 19 | 23:13 | After four quick taps a phone kept showing 1 for a card stored as 2 | log of `implementation-04` | Found and fixed while building | none | fixed: `559583dbc`, in #635 |
| 20 | 23:31 | The walk said nothing of a sheet that scrolls at 375x667 | log of `implementation-06` | That size is not one of the six | none | no-op: the operator chose the six, and the sheet was fixed |
| 21 | 01:54 | A test run that names no file ended well on a change of documents | log of `technical-expansion-cards-2027-01-02-0154` | Root 3. No review was due | none | merge into row 06 |
| 22 | 22:58 | The page check called a page blank while its picture was whole | log of `implementation-01` | The same call closed the browser before the check read it | none | no-op: one line on a local file, not reproduced |
| 23 | 01:27 | A brief named step 6 for what step 7 does | log of `open-pr-01` | not looked for | none | no-op: #633 rewrites that step |
| 24 | 20:14 to 01:59 | Seven refusals by hooks: a pipe without `pipefail`, `npx`, a brief without its branch, a body over budget, a restore | the friction log | Each refusal gave the line to run | earlier inventories | no-op: each saved the work or the budget |
| 25 | after the merge | A direct POST from Python to the preview got a 403 from CloudFront | `operator-messages.md` | not looked for | none | no-op: the game was created through the screen |
| 26 | 02:13, this sweep | A test of Mois des darons has failed on `main` since 1 January | replayed at `dc86b268c` | It read the real date as December | `grep` of the other tests was not made; the suite of the application passes | fixed: in this pull request |
| 27 | 02:35 and 02:50, this sweep | The first versions of this fix refused one person's own second change, and erased a time typed during a save | technical reports 0235, 0250, 0330, 0400 and 0415, visual report 0250 (D1) | Root 1, in the fix itself. The value seen was taken from a cache a late read could set back, and a save under way was known to one opening of the panel alone | `useSettleTask` served every task write of Mois des darons | fixed: in this pull request, with a test for each |
| 28 | 02:50, this sweep | The sheet of a task scrolled by 8 to 19 px once the refusal showed | visual reports 0250 and 0330, rows 08 and 14 | The walk opened no refusal, so nothing measured one | the correction of Last Loop | fixed: the refusal takes the place of the line on who proposed the task, and both refusals are now in the walk, one under the widest title |
| 29 | 03:35, this sweep | A disabled button of Last Loop looks like one that works | visual report 0400, D5 | The shared button style had no disabled look, and the components that needed one each wrote their own | none: the `Button` of each other application has one | fixed: in `button-styles.ts`, which every `Button` and `ButtonLink` reads |
| 30 | 03:55, this sweep | The list of runners of Last Loop has no `ORDER BY`, and a `psql` update moved one to the end | visual report 0430, Notes | The repository leaves the order to Postgres | not looked for | no-op: the one update of that table runs while the runner is registered, so no user moves a row |
| 31 | 04:07, this sweep | A test of Skull King written in #635 failed in CI and passed here | CI job 164891890830 of this pull request | It waits for one tap to end, and the screen learns of a refusal from a timer set later. With that timer 40 ms late, it fails 148 times in 150 | the other tests of that file were not measured this way | fixed: it waits for the message, and passes 150 times in 150 under the same delay |
| 32 | 04:22, this sweep | `kaizen-merge` ran on this strategic draft while GitHub reported it clean. The run was cancelled | run 53247647865; `scripts/pr/merge-kaizen.sh` read the merge state and never the draft | The script and its test took for granted that a draft never reads clean | the two comments that said so | fixed: the script reads the draft and refuses it. Whether GitHub would have refused the merge was not tried. This pull request loses its usual title and label until the operator answers, because the script that runs is the one on `main` |

The merge added no ADR.

## Causal tree

- A feature the operator never corrected took eleven validation runs
  - Changes went on being lost in silence, each found by the next review
    - **Root 1.** A write names its row and not what its author saw, and the shared comparison takes that silence for consent (Machine)
  - A fix, three reviews and two CI runs answered a defect that was none
    - **Root 2.** Two texts hold the rule on scrolling, and the older one is read first (Material)
  - Reviews ran on nothing, or had to be forced
    - **Root 3.** The pipeline counted reviews where it needed to know what had changed since the last one (Method)
  - Agents worked around their own briefs
    - **Root 4.** A validator's friction is written in its own worktree, so another agent has to go and fetch it (Machine). Sending it to the session's checkout would leave that checkout changed while the pipeline needs it clean, so the fetch stays
  - A merge waited for a log
    - **Root 5.** Hooks write in a tracked file at any moment, and the merge reads any change as lost work (Method)

The review of the tree is in `validation/dantotsu-review.md`. It corrected roots 1, 2 and 4, and found that root 3 held for the visual review too, which is now fixed.

## Structure

- **What an edit must say.** `docs/standards/04-backend-architecture.md` holds the rule and `borso/edit-names-what-was-seen` lists who breaks it. In a year, `seen-change.core.ts` refuses a request that says nothing seen, and the rule is left with the routes that do not call it.
- **What is lost on a screen.** `scripts/screens/layout-scan.ts` owns it, for the walk, for a live page and now for Safari.
- **When a review is due.** The `Reviewed:` line of the last report and git own it. The count of runs only says how many rounds one run may take.
- **The friction log.** It belongs to the branch until the merge, and to the kaizen branch after it.

## Properties dropped

- The merge hook no longer refuses a friction line left uncommitted. For a pull request that starts no kaizen, that line is lost. So are the counts of `docs/quality/hook-firings` written after the last commit, in every case.
- The create call of a pull request still wants a clean checkout, friction included. No CI has run yet at that moment, so a commit costs nothing there.
- A fix round that changes documents alone is no longer reviewed.

## Result

What an organiser or an admin sees, in French, on the six sizes:

- V1. Last Loop, `/admin`, tab Corrections. Two organisers have the same runner open at 00:55. The first saves 00:52. The second saves 00:54 and reads « Alice, 00:54 : trop tard, heure déjà corrigée. », and the field of that loop then shows 00:52, even if another time was typed meanwhile.
- V2. The same, in English: « Alice, 00:54: too late, time already corrected. »
- V3. Last Loop. One organiser saves two times in a row on one loop. Both are saved and no refusal shows. A time typed while the first is being saved stays in the field. A runner closed and opened again during the save takes no time until it ends. When the answer to the first save is lost, the second is refused and the field shows the first: the browser cannot tell its own lost save from the same time set by somebody else, so it never guesses.
- V4. Mois des darons, the detail of a task, « Changer la limite ». Two admins have it open. The first picks « Chaque semaine ». The second picks « Chaque jour » and reads « « Chaque jour » : trop tard, limite changée. » in place of « Proposée par … », and the choice then shows « Chaque semaine ».
- V4b. The refusal is forgotten ten seconds after the choice is closed. Opened again before that, it still tells an admin who closed it too early.
- V5. Mois des darons. While a pick is being saved, the three other limits are dimmed and take no tap, even once the choice is closed and opened again. The next pick is then saved, and no refusal shows.
- V6. The longest runner name and the refusal of V1 fit, and so does V4, on each size.

## Shared test helper

Four applications held their own software passkey for tests. They now share the file draft #633 holds, byte for byte. It removes 546 lines net and pays for the code this sweep adds.
