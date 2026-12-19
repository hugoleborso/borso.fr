# Visual-validation templates

The dispatch brief lives here, and a pointer to the report layout.

1. **Dispatch-brief template** — the self-contained prompt the skill passes to the `visual-validator` agent via the `Agent` tool. Substitute placeholders.
2. **Report template** — the markdown layout the agent writes to `docs/features/<app>/<slug>/validation/visual-validation-<timestamp>.md`.

The dedicated agent definition (with its own frontmatter, tools, and instructions) is at [`../../agents/visual-validator.md`](../../agents/visual-validator.md). The brief below is the *task* the agent receives — the agent's behaviour rules live in its definition, not here.

---

## 1. Dispatch-brief template

Pass via `Agent({ subagent_type: "visual-validator", isolation: "worktree", description: "Visual validation against spec", prompt: <below> })`. Substitute `{{…}}` placeholders.

```
You are validating a feature spec against a running implementation.

INPUTS:
- spec_path:    {{spec_path}}        # e.g. docs/features/borso-fr/mondrian-atelier/spec/spec.md
- dev_url:      {{dev_url}}          # e.g. http://localhost:5173/art/mondrian/, plus the seeded sign-in
- report_path:  {{report_path}}      # relative to the repository root, written in your worktree
- evidence_dir: {{evidence_dir}}     # relative to the repository root; save all screenshots there, in your worktree
- fail_url:     {{fail_url}}         # URL folder a FAIL row cites its screenshot under
- design_path:  {{design_path}}      # only when the spec links a design artifact; omit the line otherwise
- design_screenshots: {{design_screenshots}}  # rendered boards of that design, when the emulator ran; omit the line otherwise
- rows_to_check: {{rows_to_check}}  # `all` on the feature's first run; otherwise the spec rows listed below

Read the spec, build the assertion list per your standard, drive agent-browser, capture evidence inside evidence_dir as absolute paths under your worktree, and write the report at report_path. When rows_to_check is not `all`, check only those rows and name the previous report this one continues. Return only the report path.

Do not ask the user questions. Do not summarise the implementation. Do not skip the edge cases of the rows you check.

Your worktree starts on main, not on this session's branch {{branch}}. Before you read or change anything, run `git reset --hard {{branch}}` in it. You then read the branch's files, and `scripts/kaizen.sh log` writes to that branch's log in the main checkout.
Claude Code's worktree guard reads the text of each Bash call and refuses one that mentions git beside anything else, such as a pipe, a loop, a heredoc or a second command. Run each git command alone on its line, and put multi-step work in a script file you run with `bash <file>`.
```

`rows_to_check` is `all` only when `validation/` holds no `visual-validation-*.md` yet. Otherwise it lists each FAIL and UNVERIFIABLE row of the latest report, plus each spec row whose screen or behaviour `git diff $(git log -1 --format=%H -- <latest report>)..HEAD` touched. The main session derives that list itself and never asks the operator. `scripts/hooks/checks/validation-runs-as-its-agent.core.ts` refuses a later brief whose `rows_to_check` is `all` or missing.

The brief is intentionally short. The agent's standard, tooling rules, report format, and verdict semantics live in its definition file (`.claude/agents/visual-validator.md`). The brief only carries the *task-specific* paths.

---

## 2. Report template

The report layout is the *Report format* section of [`../../agents/visual-validator.md`](../../agents/visual-validator.md), which the agent reads.
