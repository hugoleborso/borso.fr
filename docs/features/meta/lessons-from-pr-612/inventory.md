# Friction inventory of PR #612

Swept in a session of its own. Sources: `operator-messages.md`, the three technical reports, the pull request and its runs, the friction log, the production log of Archipel, and three pages of the shipping session's transcript, up to 05:33. The merge adds no line to `docs/kaizen`: that session worked on three pull requests, and its lines sit in the log of `claude/great-faraday-xr6eht`, merged by #601. Times are UTC, on 2026-12-27.

| # | When | Friction | Sources / evidence | Cause | Elsewhere | Decision |
| --- | --- | --- | --- | --- | --- | --- |
| 01 | log 03:38 | Bots could still play the rest of a turn at once after `806a33221`, which had been written to stop it | up to 9 moves in one request, on `main` with a local Postgres | Root 1. The rest lived in the date of the scheduler, and not where a record is written | PR #580 row 02 | dantotsu: the-bot-turn-that-arrived-all-at-once, closed by #612 and extended here |
| 02 | reviews 04:44 and 04:52 | Two reviews failed. A seat taken back shortened the rest between two turns, then delayed a second bot | reports 0440 A03 and 0450 A01 | Root 2. Three places chose the last move, and the first repair corrected one | row 01 | refactor: the last move is chosen inside `bot-pace.core.ts` alone, and that choice is no longer exported |
| 03 | success check, 05:23 to 05:33 | The figure of success could not be read exactly. The scheduled prompt asks its reader to count suspects and say that some may be exempt | the prompt sent at 05:32; spec, « unknown in production » | Root 3. The wide event counted records and named none | the logging invariant of `CLAUDE.md` | refactor: `play.records` lists each record with its moment, actor and kind |
| 04 | 05:24 | The baseline, 64 of 125 wakes, mixed two releases. It is 55 of 59 before `806a33221` and 9 of 66 with it | the query of 05:23, run again by this sweep with `service.version` | The query read a week with no look at the release | none | fixed: this pull request, the spec holds the two figures and says to read per release |
| 05 | 04:31 | `APP=archipel scripts/db-read.sh` was refused, no read-only role exists | log 04:31 | The stack of Archipel asks for no reader | none | no-op: row 03 answers the figure without it. A reader opens players' data to agents, which is his call |
| 06 | 03:23 to 03:35 | He could not follow the page, then refused an eradication that states an intention, then a cause that restated the faulty line | `operator-messages.md`; log 03:29 | The page was sent without `/humanizer`, and proposed a question in the spec instead of code | none | fixed: `9df8dd9be`, in #601, where `page.md` asks for each of the three |
| 07 | 03:35 | The first cause blamed the wording of the spec. The brief had contradicted the plan | `operator-messages.md` | The transcript that held the brief had not been read | none | fixed: `9df8dd9be`, in #601. `page.md` asks to read the belief in the transcript, and `spec-brief-runs-a-skill` refuses a brief long enough to restate a plan |
| 08 | review 04:44 | No test read `play.bot_moves_too_soon` | report 0440 D12 | The field was added with no test | none | fixed: `2ece68653`, in #612 |
| 09 | whole task | The spec was written after the code | spec, « written after the code » | The work began as the repair of a defect, inside the session of #601 | none | no-op: each behaviour was still graded against it, and `/route` already asks for a spec first |
| 10 | 05:05 and 05:06 | Opening the pull request was refused for uncommitted changes and for a second open pull request, and one push for a conflict | log 05:05 twice and 05:06 | One session carried three pull requests | PR #609 rows 11 and 28 | no-op: each refusal is the rule it states, and the fix deserved a pull request of its own |
| 11 | 05:22 | Auto mode refused the merge twice after the go, then the operator allowed it | transcript 05:22:08 and 05:22:24 | The check of auto mode is outside the repository | `the-auto-mode-classifier-refuses-guard-probes` | no-op, already covered: `/check-feature-success` says to ask once and take no other route |
| 12 | 03:35 | A test that keeps the elements of the table from changing size was asked for, and #612 does not carry it | `operator-messages.md`, « built, not shipped » | The session built it beside the speed of the browser job (inferred from the `no-resize` lines of 03:23) | PR #580 row 01 | no-op: the session that built it still runs and holds it |

## Causal tree

- Bots played several moves at once, and the first fix did not end it
  - **Root 1.** The rule sat where a move is planned, and any path that writes a move could go around it
  - The repair took three reviews
    - **Root 2.** The last move was a list lookup anyone could write, and each writer had to remember that a seat taken back is no move
  - Nobody could say from production whether it was over
    - **Root 3.** The log kept a count where the question is about moves and moments

## Structure

`record-draft.core.ts` owns the writing of a record and `bot-pace.core.ts` owns the rest. After this sweep, no other file chooses the last move a bot rests from. In a year the scheduler would ask `bot-pace.core.ts` for one list of openings, each a date and what may be played from it, and the lock would read the same list. The three exceptions would then be written once. That is not built. The two readings can still differ, but the lock decides, so a difference costs a refused move and not a rushed one.
