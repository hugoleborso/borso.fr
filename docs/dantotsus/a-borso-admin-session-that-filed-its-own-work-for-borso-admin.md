---
date: 2026-12-20
introduced-at: implementation
detected-at: operator-deploy
severity: medium
related-pr: '#532'
fix-commits: [self]
eradication-level: 2
eradication-paths: [scripts/install-repo-deps.sh]
time-to-detect: hours
tags: [aws, harness, operator, meta, self-improvement-loop]
zone: scripts/install-repo-deps.sh
recurs: none (PR #343's sweep row 04 fixed the CLAUDE.md line, a level 5 fix this repeats past)
---

# A Borso Admin session that filed its own work for Borso Admin

## User impact

The shipping session of PR #532 ended its report with "One task needs AWS write access ... for a "Borso Admin" session to run", about the stuck `pragma-pr-532` stack. It ran as `Borso-Admin` the whole time. The operator had to write "You have borso admin btw" at 18:41:23 UTC (measured, its transcript read from outside). The session then ran `aws sts get-caller-identity`, which printed `user/Borso-Admin`, asked for the delete and ran it at 18:47.

## Causal chain

- The operator corrected a hand-off of work the session could do.
  - Why? The session wrote the stack delete into `docs/operator-backlog/pragma-leftover-preview-schemas.md` as a step for a "Borso Admin" session.
    - Why? It never learned its own identity. Nothing it read said which role it held.
      - Why? The SessionStart banner printed only the CLI version:

```bash
log "aws: $(aws --version)"
```

      - and `CLAUDE.md` said sessions get read-only AWS except in "Borso Admin", which a session cannot see from inside without a call.

## Root cause of occurrence

Thought: a session knows which environment it runs in. Actually: the environment name is nowhere in the session's context, and the only way to learn the role is `aws sts get-caller-identity`. The `CLAUDE.md` line "probe the one call you need" assumes the session suspects it has the rights. A session that believes the default read-only never probes.

## Detection failure causes

- No gate reads whether a backlog entry names work the writer could do.
- PR #343's sweep met the same gap (row 04) and fixed the `CLAUDE.md` line. A line describes the rule and still leaves each session to guess its own case.

## Countermeasure

The stack was deleted at 18:47:39 after the operator tapped "Delete the stack". The leftover schema drop stays in the backlog, because no hosted session reaches the database port.

## Eradication

The banner prints the identity beside the version, so every session starts knowing it.

```diff
-    log "aws: $(aws --version)"
+    log "aws: $(aws --version), as $(timeout 15 aws sts get-caller-identity --query Arn --output text 2>&1 | tail -1)"
```

Run here, it printed `aws: aws-cli/2.44.5 ... as arn:aws:iam::756586757578:user/Borso-Admin`. A failing call prints its error instead, and `timeout` bounds the start. The `CLAUDE.md` line shrinks to point at the banner. Level 2, because the fact is put in front of the session rather than refused. Similar instances: `grep -rln "Borso Admin\" session" docs/operator-backlog` lists the entries written for that environment.
