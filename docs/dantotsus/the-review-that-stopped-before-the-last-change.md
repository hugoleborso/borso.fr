---
date: 2026-12-26
introduced-at: conception
detected-at: operator-deploy
severity: medium
related-pr: '#495'
fix-commits: [self]
eradication-level: 2
eradication-paths: [scripts/pr/feature-records.core.ts, scripts/hooks/checks/api-change-needs-validation.core.ts, .claude/workflows/feature-pipeline.js]
time-to-detect: hours
tags: [review, process, agents, gates, meta]
zone: scripts/pr/feature-records.core.ts
recurs: none (earlier entries hold a missing report or a rewritten branch, not a review older than the code)
---

# The review that stopped before the last change

## User impact

PR #596 went to production with eight files no code reviewer had read in their final state. No defect was found in them since.

| | Seen | Expected |
| --- | --- | --- |
| Last code review of #596 | 13:30, verdict FAIL, on `a92c7ba13` | one that reads the code that ships |
| Code changed after it | 8 files, in three commits | none unread |
| What the pull request said | « Later changes had no code review » | nothing to say |

The body of PR #595, still open, says the same: « only this session reread the later fixes ». The eight files are the ones the new check names.

## Causal chain

- The pull request opened with code changed since its last review.
  - Why did the code change? The visual check runs after the code review, and it found D1 to D7. Each fix changed the application.
    - Why was the code not reviewed again? The skill said « There is no round 3 », and two rounds had run.
      - The reviewer's own table asks for one: « any round 2 », then « 1, on the revision made since ». The session reads the skill, and the reviewer reads the table.
  - Why did the gate let it open? It asked that the reviewed commit be in the branch's history, which stays true whatever comes after.

    ```ts
    if (run(['merge-base', '--is-ancestor', sha, head]).status === 0) return []; // ❌
    ```

## Root cause of occurrence

*Thought two rounds are the review of a branch, actually they are the review of the code as it stood at the second one.* (Method)

The skill's reason was « each round rereads code nobody changed ». It holds for a third round on the same code, and says nothing of new code.

## Detection failure causes

- **The hook and CI:** both read `checkFeatureRecords`, which knew only the ancestor rule.
- **Visual validation:** it checks the screen, and not how the code is written.
- **Pull request body:** it said so, to an operator who does not read code.

## Countermeasure

This sweep read the eight files and found no defect.

## Eradication

**Type:** DevX check (level 2). The operator chose it on 2026-12-26, over opening at once with a line that says so.

**Reference:** the commit adding this file.

```diff
+    const unreviewed = codeToReview.filter(
+      (path) =>
+        readFileAt(sha, path, run) !== readFileAt(head, path, run) && isCodeChange(path),
+    );
```

The hook that reads the create call refuses while a file of the application differs from the reviewed commit. `/feature-pipeline` runs the review again by itself after a fix, and hands over to the operator when two such reviews still leave something to fix. The skill and CLAUDE.md now say it too.

**Proof it can fail:** the check run on PR #596 as it merged.

```
CI: []
opening: a review of the last changes. …/technical-validation-2026-12-26-1330.md reviewed a92c7ba1…, and 8 file(s) changed since
```

**What stays possible:** CI does not ask for it, so a fix pushed on an open pull request is not reviewed. A merge of `main` that changes a file of the branch asks for a review too.

**Similar instances:** the visual report has no `Reviewed:` line, so a screen changed after the last visual run is not caught (`grep -c 'Reviewed' .claude/agents/visual-validator.md`).
