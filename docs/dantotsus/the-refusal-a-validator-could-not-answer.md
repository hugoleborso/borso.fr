---
date: 2026-12-26
introduced-at: implementation
detected-at: local
severity: low
related-pr: '#592'
fix-commits: [self]
eradication-level: 2
eradication-paths: [scripts/hooks/checks/agent-after-route.core.ts]
time-to-detect: hours
tags: [hooks, harness, agents, process, meta]
zone: scripts/hooks/checks/agent-after-route.core.ts
recurs: [the-hook-that-answered-every-command, the-route-gate-that-only-watched-the-edit-tool]
---

# The refusal a validator could not answer

## User impact

The operator saw nothing. The code of PR #596 was written with no `/route`, and the refusal reached the code reviewer instead of the session that owed it.

| Moment, 26 December | Seen | Expected |
| --- | --- | --- |
| 12:34, the session commits the fix (`255b66498`) | no refusal | « changed before /route ran » |
| 13:04 to 13:08, the reviewer compares with the base | five refusals | none |
| 13:12, the session | its first refusal | the one of 12:34 |

The times and the count come from the friction log. The sweep met a third fault in its own session: a command that quoted a merge in a script was read as a merge, and undid the skill call before it.

## Causal chain

- The reviewer was refused five times.
  - Why? It put the base's files in its worktree to compare, and `apps/` then held changes.
    - Why could it not answer? The refusal asks for `/route`, and `technical-validator` has no Skill tool.
  - Why was it refused for the session's omission? The session had merged #589 at 10:24 and had not run `/route` since.
    - Why was the session not refused first? The branch had a `spec.md`, and the hook accepts a spec that `origin/main` lacks.

      ```ts
      listBranchAddedFiles(world, ADDED_SPEC_PATTERN).length > 0 // ❌ against the local origin/main
      ```

      - #589 had already carried that spec to main. The local `origin/main` was still the one read before the merge, so the spec looked new. The session merged `origin/main` at 12:57, and the refusals started (inferred from the times, then replayed below).

## Root cause of occurrence

*Thought `origin/main` is main, actually it is main as this clone last read it, and a merge made through the API moves main without the clone.* (Material)

[git-fetch](https://github.com/git/git/blob/v2.43.0/Documentation/git-fetch.txt): « Fetch branches and/or tags […] from one or more other repositories […]. Remote-tracking branches are updated ». `gh api -X PUT …/merge` runs no fetch.

## Detection failure causes

- **Unit tests:** a fake git answered, so `origin/main` was always the main the test meant.
- **Sweep of PR #589:** it named this hook as a similar instance and wrote that running `/route` is something « any session can do ». A validator cannot.

## Countermeasure

None was needed in the application. The later review read the spec.

## Eradication

**Type:** DevX check (level 2).

**Reference:** the commit adding this file.

```diff
+    if (appFile === null || VALIDATORS.has(String(input.agent_type))) return PASS;
+    const lastMerge = findLastMerge(transcript, world);
+    if (lastMerge !== undefined) world.run('git', ['fetch', '-q', 'origin', 'main']);
```

`findLastMerge` reads each command with `readPullRequestCall`, the parser the merge hook already uses, in place of a pattern of its own.

**Proof it can fail:** two real repositories, a merge made on the server, and the two versions of the hook side by side.

```
before: pass | validator pass
now: refuse | validator pass
before, once main is fetched: validator refuse
```

The new tests are red on the previous code, and the mutation run of the changed hooks leaves no survivor.

**What stays possible:** a merge made on GitHub's page leaves no command in the transcript, so the local `origin/main` can still be old.

**Similar instances:** `grep -ln "origin/main\|listBranchAddedFiles" scripts/hooks/checks/*.core.ts`. `merge-deploys-prod`, `kaizen-sweep-is-seeded` and `api-change-needs-validation` fetch before they compare. `mockup-before-new-screen` reads the same list from the local ref. An old one makes it ask again for a screen already merged, and never makes it silent.
