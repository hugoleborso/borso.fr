# Friction inventory of PR #623

Swept in a session of its own. Sources: `operator-messages.md`, the friction log of the merge, the pull request and its four CI runs, the hook tallies of every branch, and the end of the shipping session's transcript, from 18:54. There was no spec and no validation report. Times are UTC, on 2026-12-27 unless a date says otherwise.

| # | When | Friction | Sources / evidence | Cause | Elsewhere | Decision |
| --- | --- | --- | --- | --- | --- | --- |
| 01 | log 17:35 and 18:15 | A subagent ran `/route`, and was refused 29 more times for not having run it | log; the probe of this sweep | Root 1 | 296 lines in the log of `great-faraday-xr6eht`, PR #596 row 01 | dantotsu: the-refusal-an-agent-obeyed-and-kept-getting |
| 02 | CI 18:36 | The pull request turned red on a file of 83 s, « 21 % of the suite, so the other workers wait for it », in a run of 168 s | job 161268093182 | Root 2 | Pragma's `core-ungated`, in two shards too | refactor: the share is judged on the whole suite, whatever the number of shards |
| 03 | `operator-messages.md` | `deploy-fanout.ts` was stopped after two minutes with no answer | replayed: it answers in 36 to 55 s for Archipel alone | Root 3. It builds each candidate twice, one after the other. Which candidates that run had is unknown | the `detect` job of a deploy or a preview that reaches every application spends 159 to 204 s there | refactor: the applications are built side by side |
| 04 | log 18:30 | The job was expected to take 60 to 90 s more. The slower shard took 373 s, then 431 s | job times of the four runs | The figure was measured here, and the runner is slower | PR #610, whose sweep in PR #614 names « Real times came late » | fixed: in #623, 210 and 214 s in its last run. A pull request is never refused for its time, by behaviour 7 of `ci-under-five-minutes` |
| 05 | log 17:32 | The brief asked for the whole browser suite three times, and a hook refuses it | log | The brief was written from memory of the suite, before the hook | PR #618 row 21 | no-op: refused at the first call, before it ran |
| 06 | `operator-messages.md`, log 18:14 | The test waited in a worktree while three pull requests changed its folder, and the push met a conflict | the history of `apps/archipel/browser` | Four sessions worked on the same tests in one day | PR #616 row 14 | no-op: pre-push named the conflict before CI, and the test was adapted in the same hour |
| 07 | 18:55 | Two branches carried the same lines to test the React that ships, and #620 merged first with a conflict | the third commit of #623; transcript 18:55 | Row 04. Each needed the time back | none | no-op: the shipping session resolved it and ran the three walks again |
| 08 | log 18:14 | A reset over changed files was refused | `hook:no-discarding-reset` | Habit of the shell | PR #618 row 17 | no-op: the refusal saved the work |
| 09 | this sweep | A brief of this sweep lacked its base branch | `hook:worktree-agent-starts-on-branch` | The harness starts a worktree on `main` | PR #618 row 17 | no-op: the refusal gave the lines to add |

The moves listed in `still-table.test-utils.ts` wait for the operator and are no row here. The merge added no ADR.

## Causal tree

- A test that changes no screen took four CI runs, 50 minutes and 29 false refusals
  - The agent that wrote it was told to do what it had done
    - **Root 1.** A question was put to a caller whose answer is written where the question is not read
  - CI refused a file nothing waited for
    - **Root 2.** A share of the suite was computed on what one shard sees
  - Asking what a merge would deploy gave no answer in time
    - **Root 3.** Builds that do not depend on each other ran one by one

## Structure

- **Root 1.** `scripts/hooks/checks/agent-after-route.core.ts` owns the question, and the session that writes the brief owns the answer. The list of agents it did not ask is gone.
- **Root 2.** `scripts/test-file-share.core.ts` owns the rule, and Vitest's own `config.shard` says how many shards there are. No workflow has to pass it.
- **Root 3.** `scripts/deploy/synthesized-output.ts` owns the comparison. `pnpm` runs the builds, four at a time by default, and reports which passed. No pool of our own, and `p-limit` was not needed.

## What this sweep drops

- Code an agent writes in its worktree before the session ran `/route` is refused when it reaches the session's checkout, and no longer while it is written.
- In a suite of two shards, a file may now take up to 40 % of its shard, which is 20 % of the suite.
- The logs of the builds are interleaved, each line named by its application.
- When one application fails to build, every candidate counts as changed and deploys, where the failing one alone did. The comparison can only save work, never hide a change.

## Proof

| Friction planted again | Before | After |
| --- | --- | --- |
| A subagent with a changed application file | refused | passes, and the session is still refused |
| The 83 s file of job 161268093182, in one shard of two | named, the job fails | passes. A file past 20 % of the suite is still named |
| A test of 31 s alone in a shard of two, through the real reporter | 100 % by the old rule (computed) | 50 % printed |
| The nine applications compared with themselves, on this machine | 279 s | 153 s, with the same nine digests on both sides |
| One application changed, then one that cannot build, out of two | not tried | the changed one named, then both named |

The two durations come from one run each, with other work beside both. On GitHub the gain is smaller. The step took 143 s in the first run of this pull request, where five earlier runs that reached every application took 159 to 204 s.
