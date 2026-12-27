---
name: visual-validation
description: Dispatch the `visual-validator` agent to open the implemented feature in a real browser and check each visible assertion of its spec. Use on "/visual-validation", "validate visually" or as a plan's visual gate. Takes the path of the feature's `spec.md`. Returns PASS / PASS_EXCEPT_UNVERIFIABLE / FAIL and a report under the feature's `validation/` folder.
---

# Visual-validation skill

Goal: each visible assertion of the spec checked in a real browser and written as a report. No other gate catches "the types check, but the feature does not work". The agent's rows, tooling and report format are in [`.claude/agents/visual-validator.md`](../../agents/visual-validator.md). Why it exists, what it leaves out and where evidence lives are in [`standard.md`](./standard.md).

Dispatch the `visual-validator` agent in a fresh `Agent` call, and pass the brief of [`template.md`](./template.md) and nothing else. A summary of the implementation, a known gotcha or a hint of what to look for carries the main session's optimism into the check.

Skip the gate when there is no spec at the expected path or the feature has no visible result.

## One full run, then rechecks

The first run of a feature walks the whole spec, at the end. Every later run is a recheck. Its `rows_to_check` lists each FAIL and UNVERIFIABLE row of the latest report in `validation/`, plus each spec row whose screen or behaviour `git diff $(git log -1 --format=%H -- <latest report>)..HEAD` touched. Derive that list here. `test_data` names the report whose *Test data* section the first run wrote and that run's `work_dir`, and a recheck tries no other data.

## How this phase works

0. **Push the branch first.** A `pre-push` gate that fails once the validator runs means stopping it and starting again.
1. **Parse the argument.** `spec_path = docs/features/<app>/<slug>/spec/spec.md`. A kaizen sweep passes its `inventory.md` and names in `rows_to_check` each row whose screen it changed.
2. **Build the run paths**, relative to the repository root, because the agent writes them in its own worktree.
   ```
   timestamp      = $(date -u +%Y-%m-%d-%H%M)
   validation_dir = docs/features/<app>/<slug>/validation
   report_path    = <validation_dir>/visual-validation-<timestamp>.md
   evidence_dir   = <validation_dir>/.pending-upload/<timestamp>/
   work_dir       = <scratchpad>/visual-<slug>-<timestamp>
   fail_url       = $(scripts/pr/publish-screenshots.sh --url <validation_dir>/visual-validation-<timestamp>)
   ```
3. **Dispatch** with `isolation: "worktree"`, those paths and the name of the app. Dispatch it once the last code review has passed and no edit is left, because a run reads the commit it starts on. The agent has no Artifact tool. So when the spec links a claude.ai design artifact, save it with yours and pass the file as `design_path`, and render the boards the spec leans on with `anthropic-skills:artifact-emulator` into a folder passed as `design_screenshots`. If the emulator stops, pass none and say so.
4. **Wait by ending the turn.** The agent runs in the background whatever the call says.
5. **Bring the run back.** Copy the report from the agent's worktree to `report_path` here, and move its `evidence_dir` to the same path here. Then drop the worktree with `git worktree remove --force <path>`. Give the verdict in one line, with the FAIL or UNVERIFIABLE rows verbatim. On FAIL, stop and fix. The fix agent gets the run's `work_dir` and measures the whole changed screen with its scripts, in every state of the *Test data*, before it hands back. A Notes bullet that describes something wrong on screen is a defect, whatever label the agent gave it, and is fixed in this pull request like a FAIL row. A `Question:` bullet is decided as CLAUDE.md's *The go is the last thing you ask* says, and logged as friction, because the spec's question pass missed that state.
6. **Publish FAIL evidence.** Run `scripts/pr/publish-screenshots.sh <validation_dir>/visual-validation-<timestamp> <file>...` with each file a FAIL row cites, which puts them at the `fail_url` the report already cites. The rest stays in `.pending-upload/` until the pull request has a number, and the report keeps its `<n>` literal.

The skill returns `Verdict: <PASS | PASS_EXCEPT_UNVERIFIABLE (N unverifiable) | FAIL (N failing)> — see <report_path>`.

When auto mode refuses the dispatch, carry on with what needs no report, and stop before the pull request with that refusal as the one line of the reply. Never ask him to approve a validator.

## Verdict acceptance rules

- **FAIL is never accepted.** The records gate refuses the pull request until a run passes.
- **PASS_EXCEPT_UNVERIFIABLE is mergeable** when every UNVERIFIABLE row is a tool gap catalogued in `docs/knowledge/` or a row another validator owns. "We could not think how" is not a gap. The pull request's *Validation* section carries each one: row number, assertion verbatim, one-line reason, report path.
