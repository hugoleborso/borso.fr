# Friction inventory of PR #606

Swept in the shipping session, `session_01K69KnArCP8ASL4c3DALdbk`, which held 240,958 used tokens after the merge (read with `get_session`), under the 250,000 threshold.

Sources: the 13 lines the merge added under `docs/kaizen`, the operator's messages, the 14 commits, the six technical and three visual reports, the pull request's comments and runs, the open pull requests, and this session's turns since its context was summarised. The earlier turns were read through that summary only.

| # | When | Friction | Sources / evidence | Cause | Elsewhere | Decision |
| --- | --- | --- | --- | --- | --- | --- |
| 01 | first visual run | A proposal given up offline left when the network came back, and nothing said the phone was offline | report 2345, rows 04b and 05c | The client left the network mode to its default, which makes a write wait | six other applications have the default | dantotsu: the-proposal-that-left-after-its-author-gave-it-up. The operator chose the same for the six others: `docs/features/meta/offline-writes-fail-at-once/spec/spec.md`, in this pull request |
| 02 | first visual run | The answer to a closed proposal closed the next one | report 2345, row D1 | A callback given to `useMutation` outlives its form | a new board, the goal, the disconnection of an assistant | dantotsu: the-late-answer-that-closed-someone-elses-sheet |
| 03 | first visual run | Three titles of 80 characters made the question scroll at 375 x 553 | report 2345, row 09 | This session had measured 375 x 540 with ordinary titles, not with the longest | PR #603 row 06, states nobody had measured | fixed: `613c02cac`, in #606. Two lines at most |
| 04 | recheck | The checks and votes of the voted tasks did not line up | report 0006, row D2 | Each pair was centred in its own box, so it moved with the width of the number | the time left, centred the same way | fixed: `8fc961d2d`, in #606, both |
| 05 | first technical review | An old failure showed in the question, and « comptoir » found « comptes » | the report on `db5a22286`, A02 and A10 | A mutation keeps its last failure until it is reset, and a prefix of any length counted | none | fixed: `0ad6a7cc1`, in #606, with a test each |
| 06 | after the merge of `main` | A similar task deleted meanwhile stayed in the question, and a tap on it lost what was typed | report 0048, A01 | The question kept a copy of the tasks, sound until PR #604 let a task be deleted | the disconnection of an assistant kept a copy too | fixed: `73419572b` in #606, and this pull request for the assistant. Both read the live list |
| 07 | 00:31 | The push was refused for a conflict | `hook:pre-push-conflict` | PR #604 changed the same sentence and the same test dates | PR #593 row 35, PR #603 row 30 | no-op: the refusal came before CI, and the review of the merge found row 06 |
| 08 | 00:31, 00:39 | The pull request was refused twice for want of a review of the last changes | `hook:feature-records` | The session tried the call to learn whether a review was due | PR #602 row 49 | no-op: the second refusal is what found row 06 |
| 09 | 23:59, 00:17 | After ten sign-ins a validator's lists read as empty | two log lines of the visual runs | The API counts successful sign-ins too, and the entry on seeded sign-ins spoke of Pragma alone | none | knowledge: driving-previews-with-agent-browser-and-argent |
| 10 | 00:31 | The scripts of a recheck held the worktree of the run before | log `visual-…-0022` | The agent's definition asked for three arguments, and the path was a fourth thing | none | fixed: this pull request, the definition names it |
| 11 | whole task | `npx` once, a piped or silenced push four times, one body written in the call that posts it | hook lines | Habits of the shell | PR #603 rows 18 and 22 | no-op: the ways to remove each cause were measured in PRs #573 and #580, and fail |
| 12 | 00:49 | A log line was left after the last push, and one more commit restarted CI | the turn at 00:49 | The refusal of row 11 wrote to the tracked log after the branch was pushed | none | no-op: the line has to ship with the branch, and removing row 11 removes it |
| 13 | operator, 23:36 to 23:50 | Two more changes joined the task, one of them asked twice | his messages | The session was working when they came, and its reply had not said the first was taken | none | no-op: both shipped in #606 |
| 14 | this sweep | `/route` had not run before the first change to an application | `hook:agent-after-route` | The session had routed the feature, not the sweep | PR #603 row 17 | no-op: the refusal came at the first call |
| 15 | this sweep | Two checkouts over changed files were refused | `hook:no-discarding-reset` | A habit of the shell | row 11 | no-op: same as row 11 |
| 16 | this sweep | The cost row, and the ADR the merge added | `get_session` | none | none | fixed: this pull request, `cost.md`, and ADR-2026-12-26T2331 is accepted |
| 17 | this sweep, review | The question about an assistant opened again by itself | report 0125, A04 | A list read before the disconnection answered after it, and nothing cancelled that read | `boards.queries.ts` cancels it | fixed: this pull request, with a test that fails without it |
| 18 | this sweep, visual run | An assistant disconnected elsewhere stayed in the list under a message saying it was gone | report 0125, D1 | A refusal did not read the list again | tasks and boards do | fixed: this pull request, with a test that fails without it |
| 19 | operator, 01:30 | A subagent's plain reads waited for his permission | « Pourquoi est-ce que tes sous-agents doivent me demander des choses, des autorisations? » One call waited 64 s | Inferred: a dozen reads chained in one long command, which Claude Code could not check as safe. The brief asked for no short command | none | fixed: this pull request, `CLAUDE.md` asks for short commands in every brief |
| 20 | visual run 0206, 02:24 | The page check called a button behind an open dialog covered, on a healthy screen | `[page-health]` printed « nobody can tap "Réglages" » | The check read the background of the dialog, not its scrim | none | fixed: this pull request, a control behind the dialog on top is not reported, and a covered button inside it still is |

## What a member can check

Rows 02 and 06 changed the site of Mois des darons, with no text or layout changed. The network is slow in each case.

1. Create a board, close the sheet before it is saved. The list stays, and the board joins it. It does not open by itself.
2. Change the goal, close the sheet before it is saved, open it again and type. The sheet stays open with what was typed.
3. Disconnect an assistant. The question closes once the assistant has left the list, and stays open with its message when the network fails.
4. Disconnect an assistant that was already disconnected elsewhere. It leaves the list, and the question closes.
