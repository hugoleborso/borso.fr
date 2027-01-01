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
- app_pkg:      {{app_pkg}}          # e.g. @borso-app/borso-fr
- report_path:  {{report_path}}      # relative to your worktree root
- work_dir:     {{work_dir}}         # <scratchpad>/technical-<slug>-<stamp>; its last part is your label

Walk the five validation categories of your definition for the round it derives. Write every log, backup and probe inside work_dir. Write the report at report_path and return only its path.
```

---

## 2. Report template

The report layout is the *Report format* section of [`../../agents/technical-validator.md`](../../agents/technical-validator.md), which the agent reads. It links its sibling spec and plan as `../spec/spec.md` and `../plan/plan.md`, and all evidence is inline.
