---
date: 2026-12-26
introduced-at: implementation
detected-at: qa
severity: medium
related-pr: '#593'
fix-commits: [self]
eradication-level: 2
eradication-paths: [scripts/check-docs-state-no-moment.sh, scripts/check-docs-state-no-moment.test.ts, .husky/pre-commit, .github/workflows/ci.yml]
time-to-detect: 6 days
tags: [documentation, knowledge, agents, adr]
zone: docs/knowledge/dynamic-workflow-feature-pipeline.md
recurs: none (a-knowledge-entry-did-not-stop-the-second-hit is an entry nobody read; here the entry was read, believed and repeated)
---

# The runbook that said it had never run

## User impact

| | Seen | Expected |
| --- | --- | --- |
| The operator, 25 December, 22:51 UTC | The session told him the feature workflow had never been used. He had already used it, and he answered that such a sentence is instantly false | An answer read from the runs, or no such sentence |
| The same session, the same day | It wrote "Not tried" and "Its API may still change" in a new ADR | What the prototype covers, and the version adopted |

## Causal chain

- The session told the operator something false.
  - It repeated two lines of the runbook, "no run had executed it on that date" and "has not run once since PR #495 merged it".
    - The lines were written while they were true, on 19 December (`git log -S`), and the run that built PR #579 made them false on 24 December.
      - Nothing links a run to the sentence that denies it, so the run changed no line.
  - The writer had dated the lines, as the rule on negative claims asks.

## Root cause of occurrence

*Thought a date keeps a statement of the moment honest, actually the reader takes the sentence and leaves the date, and no event that ends the moment knows the line exists.*

`scripts/check-negative-claims-are-dated.sh` taught the belief: "the date is what
lets the next reader decide whether to believe it". That holds for a tool's
behaviour, which a reader can test again. It does not hold for what has happened
so far in this repository, which `git log` or a folder of runs answers better.

## Detection failure causes

- **Commit gates:** they asked for a date, and the lines carried one.
- **CLAUDE.md:** it said never to document what goes stale and gave lists and counts as its examples. The same session read it and wrote the two ADR lines.
- **The session:** it quoted the runbook without running `ls docs/features/*/*/runs`.

## Countermeasure

PR #593 removed the lines from the runbook and the ADR, and added the state of a
moment to the rule in CLAUDE.md. This sweep cut the examples there, because the gate holds them, and rewrote five more in living documents.

## Eradication

**Type:** DevX check (level 2). The commit and CI refuse a line added to a rule,
a skill, an ADR, a knowledge entry, a standard, a spec or a plan that states a
moment. Dated records stay free, because they tell what was true on their day.
Vale and textlint were set aside: each adds a dependency and a rule file to match
one expression on the added lines.

**Reference:** the commit adding this file.

```diff
+ run_check docs-state-no-moment '^. (CLAUDE\.md$|(docs|apps|\.claude)/.*\.md$)' scripts/check-docs-state-no-moment.sh
```

**Proof it can fail:** its test stages the runbook's line, the ADR's two and the
spec's "as today", and each is refused. Over the 12,188 lines added to these
documents since 10 December, the first draft of the expression matched 16, among
them every line named above. Wordings that are true whatever the day, such as
"at the moment", "for the first time" and "no session has", left the expression.

**Similar instances:** `git ls-files docs/knowledge docs/standards .claude apps | xargs grep -nE`
with the expression found nine lines outside the decks. Five are rewritten here.
The others are a measured table cell, a definition in the talos contract, the
rule itself and a line that carries its reason. Older ADRs and specs keep theirs,
because the gate reads added lines only.
