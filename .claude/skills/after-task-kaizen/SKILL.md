---
name: after-task-kaizen
description: Use after a pull request has merged, to find the root causes behind what went wrong during the task, question how the codebase is organised, change its structure alone so the class of defect cannot return, and show the operator only the strategic ones. Triggered by "/after-task-kaizen" or "kaizen pass on PR #N".
allowed-tools: Bash(${CLAUDE_PROJECT_DIR}/scripts/kaizen.sh help)
---

# After-task kaizen

Goal: fewer bugs and faster features, from a better shaped codebase.

## When to invoke

Every kaizen has its own session. In one that did other work, call `create_session` with this skill and its subject.

One starts after each merged pull request that changed an application, `packages/shared/` or `infra/`, a kaizen's own aside.

The shipping session first commits `operator-messages.md` on `claude/lessons-from-pr-<N>`, the branch the `kaizen-sweep-is-seeded` hook checks. Its prompt names the merged pull request and this skill, and never opens with `/`.

Stop unless `gh api repos/hugoleborso/borso.fr/pulls/<N>` says `merged: true`.

## 1. Inventory

Write one row per defect a person met, then one per cause of friction, in `docs/features/meta/lessons-from-pr-<N>/inventory.md`. Columns: #, When, Friction, Sources / evidence, Cause, Elsewhere, Decision.

Read whole: the friction log (`git diff <merge-sha>^ <merge-sha> -- docs/kaizen`), `operator-messages.md`, the spec's *Decided after the go*, the pull request, its red CI runs, and the validation reports.

A decision after the go is a row, caused in the spec. A cause in a log is a hypothesis.

**Sentry issues.** Read the status of each with `get_issue_activity`, up to the first number that answers 404. Give each a row under `## Sentry issues`, `| BORSOFR-15 | repaired | d4e5fea9c |`:

- `repaired`: a commit deployed after its last event, in this merge or an earlier one, makes the failing call succeed for the person who made it, or tells them what to correct. The same failure would still reach Sentry. Close it with `update_issue`.
- `open`: anything else: no such commit, a silenced report, or a repair the next kaizen has to observe. Say for whom it fails.
- `closed`: by what.

**Pragma reports.** Give each open request the same row, `| 882deba5 | repaired | 9bc2d78d6 |`, by the start of its id, from `scripts/db-read.sh "SELECT * FROM improvement WHERE status NOT IN ('shipped', 'declined')"`. `repaired`: a merged commit does what the member asked. Mark it `shipped` with `save_improvement`.

## 2. Run the workflow

Each row becomes a friction, `{ id, what, source }`: what was seen and where, never its cause. Run the saved workflow `kaizen` on all at once, with the operator's words in `operatorWords`. It analyses each group to its root, builds and tests the solutions, and challenges each station against [`stations.md`](../dantotsu/stations.md).

It ends in two ways:

- `ready-for-the-operator`, with the last commit, one `kaizen.json` and commit per group, and the groups set aside in `stuck`. Bring it onto the branch with `git merge --ff-only`.
- `stopped`, when no group is left or an agent gave no answer. Run it again with `resumeFromRunId`. When the script changed since, pass the `groups` of its journal instead, with `isWritten` and `refused`. Pass one group at a time when he watches the tokens.

A group is set aside when the tester refuses it twice, and never holds the others back. Once shown, rename the session « [Bloqué] <reason> », and tell him which checkpoint broke. It is a friction of the next kaizen.

A solution as large as a feature goes through `/route`, for every application.

**Decision** is one per row of the inventory: `refactor: <name>`, `dantotsu: <slug>`, `knowledge: <slug>`, `merge into <slug>`, `fixed: <commit>` or `no-op: <reason>`. A cause left in place is never a no-op, and a case that stopped showing is not a cause gone.

## 3. Ship

Write the cost row `docs/quality/feature-cost.md` asks for, and set to `accepted` each ADR the merge added:

!`${CLAUDE_PROJECT_DIR}/scripts/kaizen.sh help`

Fill [`template.md`](./template.md) as the body, titled `docs: lessons from PR #<N>`. `kaizen-merge.yml` merges that title once clean and deploys what changed. Open a strategic one as a draft.

## 4. Show him the strategic ones only

The others ship, then archive this session with no message. A kaizen is strategic when it changes a screen, how several applications are organised, or a rule he set, can lose production data, treats a root that came back, or adds a question, a wait or a CI run. Publish each subject as its own private artifact, per [`page.md`](./page.md).

The message is the link, with no question.

- **He challenges.** Each of his comments is a friction, in his words. Run them through the workflow again, then update the page.
- **He validates.** Schedule the `check` of each `kaizen.json` with `create_trigger`, `afterDays` from the merge, then merge. A check that misses its figure is a friction too.
