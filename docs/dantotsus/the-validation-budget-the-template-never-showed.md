---
date: 2026-12-16
introduced-at: conception
detected-at: local
severity: low
related-pr: '#510'
fix-commits: [self]
eradication-level: 5
eradication-paths: [.claude/skills/open-pr/template.md]
time-to-detect: seconds, at each check of a draft
tags: [pr-body, open-pr, skills, process]
zone: .claude/skills/open-pr/template.md
recurs: none (the first entry on this budget; five sweeps logged it as no-op)
---

# The Validation budget the template never showed

## User impact

The operator saw no broken body: the checker refused each draft before it
was posted. The cost fell on the sessions. PR #510's session drafted its
*Validation* item three times, at 132 then 127 countable characters against a
limit of 100, and the `open-pr` hook refused one post (measured, its
transcript at 01:46:50, 01:53:51 and 01:53:55 UTC).

| | Seen | Expected |
| --- | --- | --- |
| First draft of *What was checked* | `[pr-body] Validation item 1: 132 countable chars, limit 100` | A first draft that fits |

The same refusal is a row in the sweeps of PRs #230 (row 03), #274 (row 16),
#372 (row 10) and #421 (row 15). Each decided `no-op` because the checker
caught it locally.

## Causal chain

- The session's first *Validation* item ran to 132 characters.
  - Why? It wrote the section from the template, which asked for « How it was
    checked and what came back. » and named no length.
    - Why no length? The limit lives in `scripts/pr/pr-body.core.ts` only:

      ```ts
      evidenceBody: 100,
      ```

## Root cause of occurrence

*Thought the checker named the limit and that was enough, actually a writer
fills the template before running the checker, so a limit the template does
not show is met only on the second draft.*

PR #510's session printed the checker's limits at 01:46:40 and still wrote
132 characters ten seconds later (measured, transcript): the template it was
filling was open, the limits were not.

## Detection failure causes

- **Local:** the checker caught every draft. That is detection, and it worked.
- **Sweeps:** five sweeps marked the refusal `no-op` because the gate held,
  the reason `/after-task-kaizen` now rules out ("the hook worked").

## Countermeasure

PR #510's session cut the item to fit and posted.

## Eradication

**Type:** knowledge (level 5). The template now states the budget where the
writer fills the section.

**Reference:** the commit adding this file.

```diff
-How it was checked and what came back.
+How it was checked and what came back, in items of at most 100 characters.
```

A structural rung would derive the template's numbers from `LIMITS`, so they
cannot drift. The template is markdown the skill reads raw, so that needs a
generator for one number, more code than the defect costs. The level 2 check
already exists.

**Proof it can fail:** none to plant: a template line is not a check. The
checker's own refusal above is the check, unchanged.

**Similar instances:** `grep -n 'characters\|chars' .claude/skills/open-pr/template.md`
finds only this new line. The Decisions cells (100) and Notable facts (100)
are unstated too, and no sweep row shows them refused, so they stay as they
are.
