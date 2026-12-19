---
name: visual-validation
description: Dispatch the `visual-validator` agent to open the implemented feature in a real browser and check each visible assertion of its spec. Use on "/visual-validation", "validate visually", "check the spec is implemented" or as a plan's visual gate. Takes the path of the feature's `spec.md`. Writes a report under the feature's `validation/` folder, publishes its screenshots outside the feature branch, and returns PASS / PASS_EXCEPT_UNVERIFIABLE / FAIL.
---

# Visual-validation skill

The validator opens the app and checks each assertion of the spec in a real
browser, by clicking, typing, resizing and navigating. It is the only gate that
catches "the types check, but the feature does not work". Its rows, tooling and
report format live in its definition,
[`.claude/agents/visual-validator.md`](../../agents/visual-validator.md). Why it
exists, what it leaves out and where evidence lives are in
[`standard.md`](./standard.md).

## The standalone-agent rule

Dispatch the dedicated `visual-validator` agent in a fresh `Agent` call, never
`general-purpose`, which would inherit the main session's optimism through
whatever prompt you write. Pass the brief from [`template.md`](./template.md)
and nothing else: no summary of the implementation, no known gotchas, no hint
of what to look for.

Skip the gate when there is no spec at the expected path or the feature has no
visible result.

## One full run, then rechecks

The first run of a feature walks the whole spec, at the end. Every later run is
a recheck. Its brief's `rows_to_check` lists each FAIL and UNVERIFIABLE row of
the latest report in `validation/`, plus each spec row whose screen or
behaviour `git diff $(git log -1 --format=%H -- <latest report>)..HEAD`
touched. Derive that list
here, never ask the operator, and never re-walk the whole spec. The operator
chose this on 2026-12-15, after PR #493 ran twelve full runs
([dantotsu](../../../docs/dantotsus/twelve-visual-runs-each-reopened-by-the-last-fix.md)).
A hook refuses a later brief whose `rows_to_check` is `all` or missing.

## How this phase works (skill, in the main session)

0. **Push the branch first.** `pre-push` runs typecheck, knip, oxlint and the
   app's tests on what changed. A gate that fails after the validators start
   means stopping them and starting again, as on PR #458, where the
   design-token test refused a class once both were running.
1. **Parse the argument.** `spec_path = docs/features/<app>/<slug>/spec/spec.md`,
   and `<app>` is the segment after `docs/features/`. A kaizen sweep passes its
   `inventory.md` and names in `rows_to_check` each row whose screen it changed,
   with the behaviour to see in the row's own words.
2. **Start the dev server** with `scripts/dev-server.sh start <app>`. It
   prints the site URL and the seeded sign-in. Pass `--as <label>` when
   another agent may run the same app.
   A `meta` spec can assert on several apps: start each one it names and
   pass every URL, or the agent starts the missing one itself, as on PR #480.
3. **Build the run paths.**
   ```
   timestamp        = $(date -u +%Y-%m-%d-%H%M)   # printed, never typed
   validation_dir   = docs/features/<app>/<slug>/validation
   report_path      = <validation_dir>/visual-validation-<timestamp>.md
   evidence_dir     = <validation_dir>/.pending-upload/<timestamp>/
   fail_url         = $(scripts/pr/publish-screenshots.sh --url <validation_dir>/visual-validation-<timestamp>)
   ```
   Both paths stay relative to the repository root, because the agent writes
   them in its own worktree.
4. **Dispatch the `visual-validator` agent** with `isolation: "worktree"`,
   those relative paths, the dev URL and the seeded sign-in. When the spec links a claude.ai design
   artifact, read it first with the Artifact tool's `read` action and pass the
   saved file as `design_path`, because the agent has no Artifact tool. A
   Design canvas copy does not render on its own: each `project/*.dc.html`
   loads `./support.js`, which the Design viewer serves and the artifact does
   not publish. So also render the boards the spec leans on with
   `anthropic-skills:artifact-emulator`, a synced skill outside `.claude/skills/` (type files plus `project/`, one `--click` per
   artboard), copy the PNGs into a folder of your scratchpad, and pass its
   absolute path as `design_screenshots`. If the emulator stops, pass none and say so.
   **Leave the served code alone until the report is back.** The dev server
   reloads on every save, so an edit made meanwhile puts two builds in one
   report.
4a. **Wait by ending the turn.** The agent runs in the background even when
   the call says `run_in_background: false`, as on PR #511. Its hand-back
   wakes the session. A shell loop that sleeps until the report appears
   holds the turn for nothing.
4b. **Bring the run back** once the agent hands back. The task notification
   names its worktree `W`. Copy the report and move the evidence:
   `cp $W/<report_path> <report_path>`, then
   `mkdir -p <validation_dir>/.pending-upload && mv $W/<evidence_dir> <evidence_dir>`.
5. **Read the report.** Give the verdict in one line. On **FAIL**, list the
   failing rows verbatim and stop: the next move is a fix, not a ship. On
   **PASS_EXCEPT_UNVERIFIABLE**, list the UNVERIFIABLE rows verbatim for the
   PR description. Add no summary of your own: the operator reads the report.
   Then read every Notes bullet. A bullet that describes something wrong on
   screen is a defect, whatever label the agent gave it: fix it in this pull
   request as you would a FAIL row. A `Question:` bullet goes to the operator
   as one closed question. Never move either into the PR's Decisions as a
   consequence.
6. **Stop the dev server** with `scripts/dev-server.sh stop <app>`, with the
   same `--as` label.
7. **Publish FAIL evidence to the orphan branch.** Run
   `scripts/pr/publish-screenshots.sh <validation_dir>/visual-validation-<timestamp> <file>...`
   with each file a FAIL row cites. It pushes them to `screenshots/<branch>`,
   at the `fail_url` the report already cites. Leave the rest in
   `.pending-upload/`.
   **The upload happens in [`/open-pr`](../open-pr/SKILL.md)**,
   because its host, `screenshots-pr-<n>`, needs a PR number that does not
   exist yet. The report keeps `<n>` literal, and the PR's *Screenshots*
   comment is where the number is filled in.

The skill returns `Verdict: <PASS | PASS_EXCEPT_UNVERIFIABLE (N unverifiable)
| FAIL (N failing)> — see <report_path>`.

## When auto mode refuses the dispatch

Never ask the operator to approve a validator. Say in the reply that auto mode
refused it, carry on with what does not need the report, and let his next
message decide. He asked for this on PR #510. The refusal pattern is in
[`the-auto-mode-classifier-refuses-guard-probes`](../../../docs/knowledge/the-auto-mode-classifier-refuses-guard-probes.md).

## Verdict acceptance rules

- **FAIL is never accepted.** The implementation, the spec or both change, and
  no PR opens while the latest report is FAIL.
- **PASS_EXCEPT_UNVERIFIABLE is mergeable** when every UNVERIFIABLE row is a
  tool gap (catalogued in `docs/knowledge/`) or a row another validator owns.
  Closing it would need a vendor change or a workspace-scope refactor, never
  "we could not think how".
- **PASS is mergeable** with no further disclosure.

## What the pull request has to carry

`/open-pr`'s *Validation* step says where each item goes, and
`scripts/pr/check-pr-body.ts` checks it.

- **Every UNVERIFIABLE row, on a `PASS_EXCEPT_UNVERIFIABLE` verdict**, with
  its number, the assertion verbatim, the one-line reason from the report's
  Notes and the report path, so a tool-side limit never reaches main
  silently. A PASS needs only the report path.
- **The screenshots, on any verdict**, through the *Screenshots* comment, never
  as a markdown image, which `scripts/hooks/checks/github-pr-body.core.ts`
  refuses.

## Verdict émis (when piloted by `/feature-pipeline`)

When `docs/features/<app>/<slug>/runs/<run-id>/state.json` has
`"pilotedByTechLead": true`, also write
`runs/<run-id>/agents/visual-validation-<step>.md` per
[`/feature-pipeline`'s *Verdict front matter*](../../commands/feature-pipeline.md#verdict-front-matter),
mapped as `/technical-validation`'s *Verdict émis* table maps it. A feature
with no UI is skipped by the workflow, which never calls this skill.
