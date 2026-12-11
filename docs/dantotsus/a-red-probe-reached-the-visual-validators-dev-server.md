---
date: 2026-12-11
introduced-at: code-review
detected-at: local
severity: medium
related-pr: '#490'
fix-commits: [self]
eradication-level: 1
eradication-paths: [scripts/hooks/checks/worktree-agent-starts-on-branch.core.ts, .claude/agents/technical-validator.md, .claude/skills/technical-validation/SKILL.md]
time-to-detect: minutes
tags: [agents, validation, hooks, self-improvement-loop]
zone: .claude/agents/technical-validator.md
weak-point: prose-stands-in-for-a-check
recurs: none (PR #480 hit the same probe, and its sweep wrote a sentence into technical-validator.md rather than an entry)
---

# A red probe reached the visual validator's dev server

## User impact

The operator reads a visual validation report to know what a user sees. On
PR #490 that report could have described code that never shipped. At 18:13 UTC
on 2026-12-10 the last-loop-lepin dev API restarted twice
(`/tmp/borso-dev-servers/last-loop-lepin.main.log:81-98`, as the visual
validator logged it). Two runners it created in that window got no
`runner_bib_claims` row, and a later runner was accepted with the same bib 10.
Had the validator not noticed the restarts, its report would have shown a
broken bib rule on a branch whose code held it. A runner create during the
restart also answered `API 500`.

## Causal chain

1. The main session dispatched the round-2 technical validator and the visual
   validator at the same time, both on the shared checkout.
2. The technical validator proved its D01 row red: "with `claimBibUnlessTaken`
   made to return before claiming, the test failed"
   (`docs/features/meta/strict-invariants/validation/technical-validation-2026-12-10-1810.md`,
   row D01). It edited `apps/last-loop-lepin/api/src/runner/runner.service.ts`
   in place and later restored it with `git checkout HEAD --` (same report,
   preamble).
3. `tsx watch` serves that file to the visual validator's dev API, so it
   reloaded the probe and then the restore.
4. Runners created between the two reloads skipped the claim.

## Root cause of occurrence

The rule that kept probes off the shared checkout was a sentence in
`.claude/agents/technical-validator.md`, step 1 of *Procedure*: "Never rewrite
a tracked file there". It was written after PR #480 hit the same thing. A
validator mid-review, holding a probe it wants red, edits the file the test
imports. Nothing in its tools stops that.

## Detection failure causes

Nothing watches a dev server's source while a validation runs. The visual
validator caught it only because it read the dev server's log after a result
looked wrong.

## Countermeasure

The visual validation was rerun at 18:18 on a stable API
(`visual-validation-2026-12-10-1818.md`), and passed.

## Eradication

**Type:** structural impossibility (level 1)

**Reference:** the commit adding this file. `worktree-agent-starts-on-branch`
now rewrites every `technical-validator` dispatch to `isolation: "worktree"`,
reset onto the main checkout's commit. The validator's probes then edit its
own worktree, which no dev server serves. The sentence that asked it not to
rewrite a tracked file, and its `git worktree add <scratchpad>/probe` detour,
are deleted. A worktree agent cannot write outside its worktree (the Write
tool refused it, measured 2026-12-11), so the validator writes `report_path`
in its worktree and the skill copies the report into the main checkout.

**Proof it can fail:** fed `{"tool_name":"Agent","tool_input":{"prompt":"Review.","subagent_type":"technical-validator"}}`
through `scripts/hooks/hook.ts` on `claude/lessons-from-pr-490`, the hook
printed an `updatedInput` with `"isolation":"worktree"` and the reset onto
`d8c1c64f1ff0da866d36ec9ef94102906b0d2be7`. The check on `origin/main` lets
the same input through unchanged, since it returned before reading anything
when `isolation` was not `worktree` (read from its source). `worktree-agent-starts-on-branch.core.test.ts` holds it.

**Honoured by Claude Code:** this sweep's own validator was dispatched with
no `isolation` field, and ran in `.claude/worktrees/agent-ac3696d4d42b2817e`
(measured 2026-12-11 with `ls .claude/worktrees/`).

**Library considered:** none. The role is "run a reviewer on its own copy of
the tree", which Claude Code's worktree isolation already is. The change only
makes it unconditional.

**Similar instances:** `grep -rn 'in place\|working tree' .claude/agents/*.md`
lists the other agents that run commands in the checkout. The visual validator
only reads, so it stays on the shared checkout, where the dev server is.
