---
name: technical-validation
description: Dispatch the `technical-validator` agent for the branch's one code review against its spec, covering correctness, the standards only a reviewer checks, tests and scale. Use on "/technical-validation", "review the code" or as a plan's validation gate. Takes the path of the feature's `spec.md`. Returns PASS / PASS_EXCEPT_UNVERIFIABLE / FAIL and a report under the feature's `validation/` folder.
---

# Technical-validation skill

Goal: one cold review of the committed branch against its spec, written as a report under the feature's `validation/` folder. The agent's categories, finding rules and report format are in [`.claude/agents/technical-validator.md`](../../agents/technical-validator.md). Why the gate exists and what it leaves out are in [`standard.md`](./standard.md).

Skip the gate when there is no spec and no ADR stands in for one, when the branch has no diff, or when the change is documentation only.

## Dispatch

Dispatch the `technical-validator` agent in a fresh `Agent` call with `isolation: "worktree"`, and pass the brief of [`template.md`](./template.md) with its inputs and nothing else. A summary of the implementation would carry its author's bias into the review.

Run `scripts/mutate-changed.sh origin/main apps/<app>` first, in the background, and kill each survivor. Do the same with `scripts/wiring-survivors.sh origin/main apps/<app>`. Then commit and push, and run `pnpm exec tsx scripts/pr/check-feature-records.ts --opening`, which names each application lacking a spec, the test of a behaviour or a report. Fix the first two. The agent reviews only what is committed, and a `pre-push` gate that fails once the validator runs means stopping it and starting again.

The inputs:

- `spec_path` is `docs/features/<app>/<slug>/spec/spec.md`. Pass the ADR when the operator asked for the change directly and an ADR records it. A kaizen sweep passes its `inventory.md`.
- `plan_path` is `plan/plan.md` beside the spec's folder, or `none` when the tier wrote no plan.
- `app_pkg` is `@borso-app/<app>`, or `@borso/infra` for `infra`.
- `report_path` is `docs/features/<app>/<slug>/validation/technical-validation-<stamp>.md`, with the stamp printed by `date -u +%Y-%m-%d-%H%M`.
- `work_dir` is `<scratchpad>/technical-<slug>-<stamp>`, a folder no other agent has.

The agent reads its round and its base from the reports the branch already holds, so the brief names neither.

When the agent hands back, copy the report from its worktree to the same path in this checkout, then drop the worktree with `git worktree remove --force <path>`. Read its verdict and two finding lists, not the tables.

When auto mode refuses the dispatch, carry on with what needs no report, and stop before the pull request with that refusal as the one line of the reply. Never ask him to approve a validator.

## Findings and rounds

Take each finding, blocking or not, and do one of two things.

- Fix it.
- Dismiss it with a concrete reason in a commit message, where round 2 reads it (`B07 dismissed: the name is the one VOCABULARY.md uses`). The reason quotes the line that holds it, as `path:line`. A reason only another repository or a running agent could confirm is not one.

A product call is decided as CLAUDE.md's *The go is the last thing you ask* says.

Be skeptical. A cold reviewer is often wrong about intent.

After round 1 with blocking findings, fix them, rerun the mutation from the reviewed SHA, then round 2. A blocking finding still open after round 2 means the premise is wrong: write the premise down, test it, then fix. Each change since the last review gets a run on what changed, visual fixes included, until none blocks.

## Verdict acceptance + PR disclosure

The skill returns `Verdict: <PASS | PASS_EXCEPT_UNVERIFIABLE (N unverifiable) | FAIL (N failing)> — see <report_path>`.

- **FAIL is never accepted.** There is no disclose-and-merge path.
- **Non-blocking findings** never block. Each is fixed, dismissed with a reason, or listed in the pull request's description.
- **PASS_EXCEPT_UNVERIFIABLE is mergeable** when each UNVERIFIABLE row is outside this validator's reach. The pull request's *Validation* section carries each one: row number, assertion verbatim, one-line reason, report path.

## Verdict émis

When a workflow run pilots this skill, its brief says so and asks for a verdict file. Map the validator's verdict to it:

| Validator verdict | `status` | `next.kind` |
|---|---|---|
| PASS | `done` | (omit) |
| PASS_EXCEPT_UNVERIFIABLE | `done` | (omit), UNVERIFIABLE rows go in the body |
| FAIL (local code defect) | `failed` | omit `next`; the workflow starts a fix round |
| FAIL (plan flaw) | `failed` | `replan` with `scope: '<plan section>'` |
| FAIL (spec gap) | `failed` | `escalate` with `reason: 'spec-gap-<short>'` |
| FAIL (validator crash) | `failed` | `escalate` with `reason: 'validator-crash-<short>'` |

`summary:` is the report's headline, and `artifacts:` the report's path.
