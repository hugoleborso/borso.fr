# Project workflows

A workflow script saved here is a named workflow in every clone of this
repository. `ls .claude/workflows/*.js` lists them.

[`feature-pipeline.js`](./feature-pipeline.js) drives a ratified spec from its
plan to an opened pull request.
[`/feature-pipeline <spec-path>`](../commands/feature-pipeline.md) runs it,
and that page says what the main session does before and after. The script
holds everything else, once: the stages, each brief, the model and isolation
of each agent, and the outcomes.

[`kaizen.js`](./kaizen.js) takes frictions to tested solutions. One agent groups
them and another corrects the groups. Each group then has one agent for its
causes and its solutions, and one challenger, all groups at once. The solutions
are then built one after the other. One agent answers the challenge and builds,
and another tests.
[`stations.md`](../skills/dantotsu/stations.md) numbers the checkpoints each
challenge grades.

- The challenger answers every checkpoint, because the schema requires each
  number. All of it goes to the one who builds, the causal chain first.
- An agent, judge or worker, stops a piece only by `failingRuns`, the commands it
  ran with what they printed. An entry with an empty command or output counts for
  nothing. The schemas hold no other field the script stops on. Its other remarks come out in `remarks`, under the piece, and
  `scripts/kaizen/kaizen-page.ts build` prints them from the journal of the run.
- One challenge and one correction. What the author still refuses to change is a
  disagreement, which the page shows the operator.
- A chain with a broken point is challenged again once corrected, while its
  solution is tested. A wrong cause would otherwise reach the operator built.
- Each check runs in one place. The builder runs the tests, types and lint of the
  files it changes, the tester replays the defect, and CI runs mutation and the
  whole suites. A surviving mutant comes back from CI, later than it did before.
- One repair after a failing run of the tester or of the second challenge. A
  solution refused twice leaves no commit.
- An analyst who finds two causes keeps one and hands the other frictions to a
  new analyst.
- `isBuiltApart` builds all the groups at once from the branch, when each gets its
  own pull request. `sha` is then empty, and each piece carries its commit.
- A group set aside goes in `stuck` with its reason. The others go on to the end.

`scripts/kaizen-workflow.test.ts` replays its order.

## How `feature-pipeline.js` is built

- The orchestrator reads verdicts and decides the next step. It reads no
  code, no diff and no report body.
- Each phase and each fix round is a fresh agent whose brief stands alone. It
  carries the goal, the spec and plan paths, the operator's directives, the
  previous report, the branch and the commit to work from.
- Every agent that writes a tracked file runs in its own worktree, commits
  there and returns its last commit. The next agent starts from that commit,
  so the work is one line of commits. The `integrate` agent fast-forwards the
  run branch onto it and pushes, before each validator and before the pull
  request. A subagent cannot commit in the shared checkout, because
  `scripts/hooks/checks/subagent-no-staging.core.ts` refuses it.
- Implementation agents run with `model: 'opus'` and `isolation: 'worktree'`.
- Each test has one home. A slice runs the tests of what it changed. One agent
  runs the mutation tests on the whole branch before the review, and a fix
  round on its own lines. CI runs the whole suites.
- A validator is spawned as its own agent type, `technical-validator` or
  `visual-validator`. Each runs in its own worktree and writes its report
  there. Its brief is the template of its skill, which the script
  names and does not copy.
- A validator runs twice at most. A failing run shown by the first starts one fix
  round and the second run. One shown by the second exits with
  `needs-main-session`. A `replan` or an `escalate` exits at once, and only with
  the two lines that disagree. A finding, or a FAIL that shows no failing run,
  gets a fix and no second run. The
  code changed since the last technical review is reviewed once more before the
  pull request, and a finding of that review gets a fix nobody reviews.
- The pull request body carries no finding and no question. It holds the
  UNVERIFIABLE rows of each validator's last run, and says when nobody reviewed
  the last fix.
- The agent that opens the pull request writes no run record, because the
  create call is refused over an uncommitted file. It publishes the screenshots
  a FAIL row cites first, which a recorder in a worktree is refused.
- The run record lives under `docs/features/<app>/<slug>/runs/<run-id>/`:
  `state.json`, `journal.md.jsonl` and one verdict per agent under `agents/`.
  The runtime has no filesystem, so an agent owns every write. A label
  `<skill>-<NN>` counts every dispatch of that skill in the run and never
  restarts, because it is also the agent's `--from` name and scratch folder.

## Changing it

Claude Code loads the `.js` files that sit directly in a `.claude/workflows/`
folder, here or in an application. `scripts/workflow-judges.test.ts` runs each
of them with agents that answer every field of their schema at random, and never
a failing run that holds both its command and its output. It refuses a workflow
that throws, starts no agent, ends without an `outcome`, ends otherwise from one
answer to the next, or starts an agent more or fewer times. It also refuses a
schema over the 4,096 characters Claude Code accepts from 16 February 2027. The
end is its `outcome`, its booleans and which of its lists are empty, so a remark
goes under its piece, and to an agent that starts either way.

An argument the workflow needs goes in `ARGS` of that test. One it reads and
`ARGS` lacks is also tried as `true`. A fact its first agents read, and the one
more review a correction is owed, are declared in `CASES`.

The script is plain JavaScript with no import. The runtime supplies `agent`,
`args`, `budget`, `log`, `parallel`, `phase`, `pipeline` and `workflow`, which `.oxlintrc.json` declares for this folder.
`Date.now()`, `Math.random()` and `new Date()` throw in a script.

No test runs the script against the real runtime.
`scripts/feature-pipeline-workflow.test.ts` replays its control flow with
stand-in agents that answer by label. It holds the order of the dispatches,
the model and isolation of each one, the two runs at most and each outcome.
Run it with `pnpm exec vitest run scripts/feature-pipeline-workflow`.
