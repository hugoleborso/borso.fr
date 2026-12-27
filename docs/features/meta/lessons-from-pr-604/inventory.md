# Friction inventory of PR #604

Swept in a session of its own. The shipping session, `session_01K69KnBz9PyEphyxmJqreY1`, held 472,566 tokens after the merge, over the 250,000 threshold.

Sources: the seven lines of `docs/kaizen/claude/mois-des-darons-delete-own-task.md`, the operator's four messages, the seven commits, the four technical and three visual reports, and the shipping session's transcript, read whole from 23:14 to 00:23 UTC. The pull request has no review comment and no red CI run. Open `kaizen` pull requests: #600 and #605. Neither touches a file these rows rebuild.

| # | When | Friction | Sources / evidence | Cause | Elsewhere | Decision |
| --- | --- | --- | --- | --- | --- | --- |
| 01 | review 23:30 | A member lost the points of a task its author deleted at the same instant | technical report 2324, E02, A14, D21 | The declaration read the task without its lock. The entry about this race existed and was not printed | Every path trigger of `docs/knowledge/` | dantotsu: the-script-that-changed-files-no-trigger-saw. The race itself is fixed in #604, `905ac7f2d` |
| 02 | validation 23:43 | `Supprimer` went dead with no word when the vote ended | visual report 2324, D2 | Copied from the deletion of a board | The board kept it | dantotsu: the-original-that-kept-the-defects-of-its-copy |
| 03 | validation 23:43 | After a task deleted elsewhere, the first Back changed nothing | visual report 2324, D3 | The same copy | The board kept it, reproduced by this sweep | merge into the-original-that-kept-the-defects-of-its-copy |
| 04 | review 23:49, validation 23:59 | The same address stayed when the list was read again before any press | technical report 2346, A04; visual report 2346, D4 | The fix of row 03 covered the press alone | row 03 | merge into the-original-that-kept-the-defects-of-its-copy |
| 05 | validation 23:43 | The sheet of an admin overflowed by 18 px at 375 x 553 | visual report 2324, D1 | The session measured its tallest case at 375 x 540, 375 x 667 and 1280 x 720. Three title lines fit at 540, and five did not at 553 | `scripts/browser/screens.ts` knows the sizes, and *Checking a screen* of `CLAUDE.md` did not name it | fixed: `CLAUDE.md` names it. The overflow is fixed in #604, `e7f57fcd8` |
| 06 | validation 23:46 to 00:09 | A browser run of 12 minutes checked a commit already replaced, and a third run followed | transcript 23:46:57, 23:52:29 and 23:59:42 | Both validators were sent together, and the review's finding changed the screen under the browser run. The skill said « you may edit and run a second validator meanwhile », against « once, at the end » in `CLAUDE.md` | The first commit too: both ran on `a1751d81e` | fixed: `.claude/skills/visual-validation/SKILL.md` sends the browser run after the last review |
| 07 | validation 23:42 | A tap on « Sans limite » was refused as covered | log 23:42 | The probe took a row of the list behind the sheet | `drag` and `swipe`, same script | dantotsu: the-tap-that-aimed-behind-the-sheet |
| 08 | implementation 23:22, validation 23:42 | Sign-ins answered 429, to the session then to the validator, who emptied the table by hand | transcript 23:22:07; log 23:42 | Each script signs in again. Nothing said there was a count before it ran out | PR #435 row 26 and PR #576 row 11, a no-op | fixed: the server prints the count and what resets it beside the sign-in, where every script writer reads the password. The limit itself is a rule of `api/src/accounts/INVARIANTS.md` |
| 09 | validation 23:42 | Insets set once read 0 after the next `open`, so a run named insets measured none | log 23:42 | The entry said in one place that insets stay until `close`, in another that they go at a `goto` | PR #582, PR #596 row 06 | knowledge: real-touch-gestures-over-cdp, corrected after a measure |
| 10 | validation 00:09 | `wait 'section li'` timed out with the list drawn | log 00:09 | `wait` looks at the first match, a row of a hidden view | PR #511 row 06, whose cause was unknown | knowledge: agent-browser-cli-quirks, with that cause |
| 11 | validation 23:59 | The first run's script named the database of its own worktree | log 23:59 | A database is named after the path of its worktree, and `scripts/local-postgres.sh start <app> dev` prints it | PR #589 row 04 | fixed: `.claude/agents/visual-validator.md` asks for the database as it does for the address |
| 12 | review 23:36 | Two database probes ran without `DATABASE_URL` and proved nothing | transcript 23:36:08 | They called Vitest directly | none | no-op, already covered: `local-postgres-without-docker` names `pnpm run test:e2e`, which the reviewer then used |
| 13 | implementation 23:23 | A piped commit was refused | log 23:23, `hook:no-swallowed-push` | A pipe exits with its last stage | PR #573 row 04 | no-op: both ways to remove the cause were measured there and fail |
| 14 | ship 00:10 | The body was edited and posted in one command, and refused | log 00:10, `hook:open-pr` | The link to the screenshots holds the number of the pull request, so the body changes after it opens | PR #588 row 12, which added this refusal | no-op: the refusal kept an unchecked body out, and two calls posted it |
| 15 | ship 00:10 | A push of the log 48 seconds after the pull request opened cancelled its first CI run | runs 52029547548 and 52029642679 | Row 14 wrote its line after the last commit | PR #356 row 02 | no-op: the second run started 50 seconds after the first, and the log must reach the branch |
| 16 | ship 00:10 to 00:20 | Five wakes for CI events, four with nothing to say | transcript | GitHub sends one event per check | `notification-gets-no-reply` | no-op, already covered: that hook ends each in one character |
| 17 | implementation 23:23 | The pre-commit refused a condition written in a component, then a test helper | transcript 23:23:34, 23:31:40 | The rules run at the commit, because a script wrote the files and `lint-write` reads the Write tool | row 01 | no-op: the commit is the station that holds them, and each refusal named the fix |
| 18 | operator 00:12 | « Oui, garde la suppression possible même après un vote » | `operator-messages.md` | A product call the session had made and asked him to confirm | none | no-op: he kept what was built |
| 19 | operator 00:22 | « Merge. » | `operator-messages.md` | Direction | none | no-op: direction |
| 20 | this sweep, 00:52 | The first fix of row 04 sent an admin whose decision came too late back to the ranking, with no word | technical report 0045, A06 | It went back one entry, and took that entry for the list | none | fixed: this pull request, each opened entry holds the screen it is above |
| 21 | this sweep, 01:13 | A draft published from another device while its question was open took the question away, with no word. The question on a component did the same | visual report 0056, D1, and technical report 0118, A05. Reproduced by the test on the code before | The address named no version, and the version shown by default moved | row 02 | merge into the-original-that-kept-the-defects-of-its-copy |
| 22 | this sweep, 01:13 | A script reading `Location` on `/oauth/authorize` found none, and failed later | this branch's log | Better Auth answers a `fetch` with 200 and `{redirect: true, url}` | none | no-op, already covered: better-auth-1-7-differs-from-the-servers-it-replaced |
| 23 | this sweep, 00:48 and 01:14 | A `git reset --hard` to undo a probe, then a checkout of two files, were refused | this branch's log | The hook judges a discard alone in its command | PR #596 row 21 | no-op: the refusal gives the command that saves first, and it passed |
| 24 | whole task | No ADR was added | the diff of the merge | A deletion inside one table's rules | none | no-op: nothing to set to `accepted` |

## What a member can check

Rows 02 to 04 changed one application, Mois des darons. No text, route or table changed.

1. A board already deleted from another device closes when its author presses `Supprimer`, as after a deletion. The address no longer names it, and one Back leaves the list.
2. The same holds when the list, read again, no longer has the opened board, before any press. An address that names a board the reader may not see opens the list too, and now stops naming it. A board opened from the ranking leaves the list in its place, and Back returns to the ranking.
3. When a component of that board is open over it, both close, and one Back leaves the list.
4. An admin may publish the board while « Supprimer ce tableau ? » is open. The button stays live, and pressing it says « Un tableau publié ne se supprime pas. », whichever way the draft was opened.
5. An admin who accepts or refuses too late reads « Cette proposition a changé entre-temps. » over the list, from the ranking too.
6. Any other refusal keeps the question open and says why, as before.
7. The bin of a component of a board opens « Supprimer ce composant ? » as before, and pressing `Supprimer` takes the component off the board. It stays open when the draft is published meanwhile.
8. The deletion of a task keeps every behaviour of [its spec](../../mois-des-darons/task-deletion/spec/spec.md).

What the author had typed and not saved is lost with the board, as before.
