---
date: 2026-12-25
introduced-at: conception
detected-at: local
severity: medium
related-pr: '#8'
fix-commits: [self]
eradication-level: 2
eradication-paths: [scripts/hooks/checks/validation-runs-as-its-agent.core.ts, scripts/hooks/checks/validation-runs-as-its-agent.core.test.ts, scripts/dev-server.sh, .claude/workflows/feature-pipeline.js]
time-to-detect: weeks
tags: [meta, agents, dev-server, review, self-improvement-loop]
zone: .claude/skills/visual-validation/SKILL.md
weak-point: none
recurs: [the-second-worktree-that-ran-the-first-ones-api, a-red-probe-reached-the-visual-validators-dev-server]
---

# The validators that deleted each other's rows

## User impact

The operator saw nothing. On PR #582, up to three validators checked Pragma at once on one address, and 16 lines of its friction log come from that.

| | Seen | Expected |
| --- | --- | --- |
| 24 December, 18:09 | a script pressed the first "Delete session" and removed a practice another validator had made | each run has its own rows |
| 24 December, 03:05 | the pages reloaded while a row was measured, because the main checkout was edited | the code under review does not move |
| 23 December, 17:16 | a row of an earlier run read as an older value winning over a newer one | a verdict about the application |
| 23 to 25 December | an offline reload could not be checked | the service worker answers |

## Causal chain

- A validator's practice disappeared.
  - Why? Three validators wrote to one database.
    - Why one? Each brief carried the same `dev_url`.
      - Why? Step 2 of `/visual-validation` started the server in the main checkout, and a second call there gave a second site on the first one's API.
- A page load asked for 759 files, on a machine whose load average passed 20.
  - Why? The address was a Vite development server, which serves each module alone.

## Root cause of occurrence

*Thought a validator in its own worktree is isolated, actually it read the main checkout's code and database through the address it was given.*

PR #558's sweep gave each worktree its own ports and database. Its entry says "two checkouts share nothing". The validator already had a worktree, and the skill still handed it another checkout's address.

## Detection failure causes

- **Skill:** it said "Leave the served code alone until the report is back", which asks the main session to stop working for the length of a run.
- **Sweeps:** PR #558's closed the reload row by giving fix agents a server, and did not look at the validator.

## Countermeasure

The brief names the application instead of an address. The validator starts it from its own worktree.

## Eradication

**Type:** DevX check (level 2). `validation-runs-as-its-agent` refuses a visual brief that holds a `dev_url`. The mode that put a second site on another server's API is gone from `scripts/dev-server.sh`, with its `--as` label. `--built` serves the production build, so an edit reloads nothing and the service worker runs.

**Reference:** the commit adding this file.

```diff
-2. **Start the dev server** of each app the spec asserts on, […] with `--as <label>` when another agent may run the same app.
+[…] The agent serves its own worktree, on a database of its own
```

**Proof it can fail:** its test hands over `dev_url: http://localhost:5174/`, and the hook answers "a visual brief hands over a server that something else can change".

**Proof it works:** Pragma ran from this checkout and from a worktree at once, on APIs 3008 and 24830 and two databases. All nine applications opened with `--built`, with no console error. The first load of Pragma's sign-in took 289 ms and 7 requests, against 3,029 ms and 759 requests before. After a network cut, a reload of the practice screen still opened (all measured in this session).

**Limit:** a passkey still works only on the site's usual port. How far the load falls with three validators is not measured.

**Similar instances:** `grep -rn "dev_url" .claude scripts` finds only the check and its test.
