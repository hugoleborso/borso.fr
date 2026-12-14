---
date: 2026-12-14
introduced-at: conception
detected-at: local
severity: medium
related-pr: '#494'
fix-commits: [self]
eradication-level: 2
eradication-paths: [scripts/hooks/checks/validation-runs-as-its-agent.core.ts, scripts/hooks/checks/validation-runs-as-its-agent.core.test.ts, CLAUDE.md]
time-to-detect: minutes
tags: [orchestrator, agents, harness, validation, claude-md]
zone: CLAUDE.md
recurs: [the-validator-opened-a-checkout-holding-only-the-plan, nine-review-rounds-each-met-a-file-for-the-first-time]
---

# The brief that sent validation round the hook

## User impact

PR #494 carries four technical validation reports for two rounds. The first
two (`technical-validation-2026-12-13-1637.md` and `-1638.md`) were written by
the subagent that had just fixed the code. Its round 2 reviewed its own
uncommitted diff, one minute after round 1, and passed it. Both reports say
so in their header: "the subagent had no Agent tool. The isolation the skill
asks for was therefore not met." The main session then had to dispatch the
real `technical-validator` for two more rounds, and the operator received a
pull request whose first PASS meant nothing.

| | Seen | Expected |
| --- | --- | --- |
| First review of PR #494 | the fixing subagent reviews itself, PASS | an isolated `technical-validator` reviews the pushed branch |

## Causal chain

- A subagent wrote a non-isolated review and a PASS.
  - Its brief told it to run `/technical-validation` and `/visual-validation`
    (friction line of `pr494` at 16:25).
    - The main session briefed it that way because `CLAUDE.md` said the main
      session "hands each phase (spec, plan, implementation, validation) and
      each fix round to a fresh subagent".
      - The skill itself says the opposite: "How this phase works (skill, in
        the main session)". Two places held one rule, and the one every
        session reads first was wrong.
  - The hook `validation-runs-as-its-agent` refuses the `Skill` call in a
    subagent. The subagent read `.claude/agents/technical-validator.md` and
    followed it by hand, so no `Skill` call was made and the hook never ran.

## Root cause of occurrence

**Material.** `CLAUDE.md` assigned validation to a subagent, against the
validation skills. The hook guarded the call the subagent makes, and the
subagent had other ways to do what the brief said. The mistake is made when
the brief is written, and nothing watched the brief.

## Detection failure causes

- The hook checked only `Skill`, which is the last step. A subagent that does
  the job without the skill passes it.
- This is the third entry on this mistake. The earlier ones shipped the hook
  and orchestrator text, and none read `CLAUDE.md`'s phase list.

## Countermeasure

`CLAUDE.md` now says the main session runs both validation skills itself,
because only it can dispatch their agents.

## Eradication

Level 2, DevX check. `validation-runs-as-its-agent` now also reads every
`Agent` and `Task` brief. A brief that names `/technical-validation` or
`/visual-validation` for any agent other than that skill's validator is
refused, with the two ways to do it right. Proved by firing the real hook on
the PR #494 brief shape with `KAIZEN_LOG_REFUSALS=0`: it refused and printed
the four lines its test pins.
