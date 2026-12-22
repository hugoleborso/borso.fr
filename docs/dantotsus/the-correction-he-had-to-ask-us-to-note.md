---
date: 2026-12-22
introduced-at: implementation
detected-at: review
severity: medium
related-pr: '#546'
fix-commits: [self]
eradication-level: 4
eradication-paths: [scripts/kaizen/operator-messages.ts, scripts/kaizen/operator-messages.core.ts]
time-to-detect: 1 minute
tags: [kaizen, self-improvement-loop, process, agents]
zone: scripts/kaizen/operator-messages.ts
recurs: [the-operator-messages-no-message-could-carry]
---

# The correction he had to ask us to note

## User impact

| | Seen | Expected |
| --- | --- | --- |
| 01:57:00 UTC, « Pourquoi tu me demandes ? » | the session fixed the action, explained itself, and noted nothing | the friction reaches the sweep |
| 01:57:51 and 02:00:15 | he asked twice whether it was noted | no message to write |

## Causal chain

- A correction left no trace until he asked for one.
  - Why? The session answered it as a question and logged no friction.
    - Why did nothing else carry it? The sweep reads the operator's messages from a list made at the hand-off, and he typed this one after it.
      - Why not read them later? The script's help said "Only the session itself can read its transcript".

## Root cause of occurrence

*Thought a sweep in another session cannot read the shipping session's
transcript, actually on one machine every transcript is a file under
`~/.claude/projects`, and the script needs only its id.*

Measured: `operator-messages.ts` given the shipping session's id printed all
three late messages from this session.

## Detection failure causes

- **The friction log:** a session writes it by hand, and earlier sweeps saw it miss what the session had already fixed (inventories of PR #382 row 01, #450 row 17 and #466 row 12). Each closed as a no-op because the transcript made up for it.
- **The message list:** it also held two CI events and the seeding prompt of the desktop app as typed by him, which hides the real ones.

## Countermeasure

The script takes a session id, and the skill has a local sweep run it again
before shipping. It drops the app's own turns. A correction now gets its row
whether or not the session logged it.

## Eradication

**Type:** detection (level 4). No program tells a correction from a question,
so the mechanism reads every message he typed.

**Reference:** the commit adding this file.

```diff
-const sessionId = process.env.CLAUDE_CODE_SESSION_ID;
+const sessionId = process.argv[2] ?? process.env.CLAUDE_CODE_SESSION_ID;
+  '<ci-monitor-event>',
+  'Background (from the session that started this one)',
```

**Proof it can fail:** before the change the list of PR #546 held eight lines,
three of them the app's. After it, the five he typed. A hosted sweep still
cannot reach another transcript, and reads the list its hand-off committed.

**Similar instances:** none, `grep -rn "CLAUDE_CODE_SESSION_ID" scripts` finds
no other script that reads a transcript for the sweep.
