# Visual-validation templates

The brief carries the task's paths only. The agent's rules, tooling and report format live in [`../../agents/visual-validator.md`](../../agents/visual-validator.md).

---

## 1. Dispatch-brief template

Pass via `Agent({ subagent_type: "visual-validator", isolation: "worktree", description: "Visual validation against spec", prompt: <below> })`. Substitute `{{…}}` placeholders.

```
You are validating a feature spec against a running implementation.

INPUTS:
- spec_path:    {{spec_path}}        # e.g. docs/features/borso-fr/mondrian-atelier/spec/spec.md
- app:          {{app}}              # its folder under apps/; several, with commas, when the spec asserts on several
- report_path:  {{report_path}}      # relative to the repository root, written in your worktree
- evidence_dir: {{evidence_dir}}     # relative to the repository root; save all screenshots there, in your worktree
- work_dir:     {{work_dir}}         # <scratchpad>/visual-<slug>-<timestamp>; its last part is your label
- fail_url:     {{fail_url}}         # URL folder a FAIL row cites its screenshot under
- design_path:  {{design_path}}      # only when the spec links a design artifact; omit the line otherwise
- design_screenshots: {{design_screenshots}}  # rendered boards of that design, when the emulator ran; omit the line otherwise
- test_data:    {{test_data}}        # recheck only: the report whose *Test data* section fixed the data, then the work_dir of the run that wrote it, whose scripts create the rows; omit on the first run
- rows_to_check: {{rows_to_check}}  # `all` on the feature's first run; otherwise the spec rows listed below

Check the rows by your definition, save evidence inside evidence_dir as absolute paths under your worktree, write the report at report_path and return only its path.

Your worktree starts on main, not on {{branch}}, the branch under review. Before you read or change anything, run `git reset --hard {{branch}}` in it. You then read the branch's files, and `scripts/kaizen.sh log` writes to that branch's log.
Claude Code's worktree guard reads the text of each Bash call and refuses one that mentions git beside anything else, such as a pipe, a loop, a heredoc or a second command. Run each git command alone on its line, and put multi-step work in a script file you run with `bash <file>`.
```

`rows_to_check` is derived as *One full run, then rechecks* of [`SKILL.md`](./SKILL.md) says.

---

## 2. Report template

The report layout is the *Report format* section of [`../../agents/visual-validator.md`](../../agents/visual-validator.md), which the agent reads.
