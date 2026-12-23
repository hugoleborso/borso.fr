# Technical-validation templates

The brief carries the inputs only. The agent's rules, categories and report format live in [`../../agents/technical-validator.md`](../../agents/technical-validator.md).

---

## 1. Dispatch-brief template

Pass via `Agent({ subagent_type: "technical-validator", isolation: "worktree", description: "Technical validation against spec + plan", prompt: <below> })`. Substitute `{{…}}` placeholders.

```
You are validating a feature implementation against its spec and plan, on the current git branch.

INPUTS:
- spec_path:    {{spec_path}}        # e.g. docs/features/borso-fr/mondrian-atelier/spec/spec.md
- plan_path:    {{plan_path}}        # e.g. docs/features/borso-fr/mondrian-atelier/plan/plan.md
                                     # `none` on a Tier 1 change or a kaizen sweep: no plan row
- base_ref:     {{base_ref}}         # a 40-character SHA, never origin/main: the merge base, or on a
                                     # revision after a last round, the SHA that round reviewed. The diff is then
                                     # smaller than the spec, whose other rows stand in the earlier report
- app_pkg:      {{app_pkg}}          # e.g. @borso-app/borso-fr
- report_path:  {{report_path}}      # relative to your worktree root
- round:        {{round}}            # 1 or 2
- previous_report: {{previous_report}}  # round 2 only: the round-1 report

Walk the five validation categories of your definition for this round. Write the report at report_path and return only its path.

Your worktree starts on main, not on this session's branch {{branch}}. Before you read or change anything, run `git reset --hard {{branch}}` in it. You then read the branch's files, and `scripts/kaizen.sh log` writes to that branch's log in the main checkout.
Claude Code's worktree guard reads the text of each Bash call and refuses one that mentions git beside anything else, such as a pipe, a loop, a heredoc or a second command. Run each git command alone on its line, and put multi-step work in a script file you run with `bash <file>`.
```

---

## 2. Report template

The report layout is the *Report format* section of [`../../agents/technical-validator.md`](../../agents/technical-validator.md), which the agent reads. It links its sibling spec and plan as `../spec/spec.md` and `../plan/plan.md`, and all evidence is inline.
