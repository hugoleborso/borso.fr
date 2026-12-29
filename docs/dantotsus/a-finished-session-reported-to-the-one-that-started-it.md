---
date: 2026-12-29
introduced-at: conception
detected-at: production
severity: low
related-pr: '#628'
fix-commits: [self]
eradication-level: 1
eradication-paths: [.claude/settings.json]
time-to-detect: days
tags: [agents, harness, process]
zone: .claude/skills/check-feature-success/SKILL.md
recurs: none (the-prompt-that-outranked-claude-md is a prompt of another session that overrides a repository rule, this one is a repository rule sent by a prompt that never arrives)
---

# Kaizen of PR #622: 2 unasked messages to the session that started it instead of 0

## User impact

The operator had said that a kaizen sends nothing back. He saw one leave, and had to say it again.

| | Seen | Expected |
| --- | --- | --- |
| 27 December, 19:53 UTC | « The kaizen of PR #622 is open as draft PR #627 […] Nothing is needed from this session » | no message |
| 29 December, 01:33 UTC | « The kaizen of PR #622 is merged […] Nothing is expected from you » | no message |

The second one failed, because that session was archived. Two other messages answered a question that session had asked, so they were due.

## Causal chain

- The kaizen sends an unasked message. ACTUAL 2, EXPECTED 0
  - It calls `send_message(session_id: "@parent")`. The harness tells each session that another one created: « Unless it asks otherwise, send that session one short message when its request is done »
    - Nothing that this session read at its start asks otherwise. ❌ The rule is a sentence the shipping session copies into the prompt of the kaizen, `check-feature-success/SKILL.md:18`

      ```text
      End its prompt with « Send nothing back to the session that created you ».
      ```

      - A prompt is read once. This session started on 27 December at 19:31, and `c29513a58` wrote the sentence at 22:25. It met the sentence a minute before the second message, in a step addressed to the shipping session, and did not apply it to itself (Method)

- Trigger: `send_message` with `@parent`, from any session another one created.

## Root cause of occurrence

*Thought a rule given in the prompt reaches the session that must follow it, actually it reaches only the sessions started after it, by an agent that copied it, and it competes there with an instruction of the harness.*

[Claude Code says it](https://code.claude.com/docs/en/memory) of any written instruction: « They aren't enforced configuration ».

## Detection failure causes

- **PR #628:** it looked at the sessions to come. The kaizens already running were not in its body.
- **`no-relayed-merge-clearance`:** this hook already reads every `send_message`, and looks only for a merge clearance.

## Options

The four messages of this session were the test. Two must be refused, two must pass.

| Option | Seen at | Result |
| --- | --- | --- |
| The sentence in the prompt | ours, PR #628 | 0 refused of 2, since the session was already running |
| `deny` on the tool | [Claude Code](https://code.claude.com/docs/en/permissions) | 2 refused of 2, and the 2 due answers refused too |
| A hook that asks for a written reason | ours, the operator's idea | 2 of 2, with a check, its test and a sentence any session can write |
| `deny` on the argument `@parent` | [Claude Code, 2.1.352 and up](https://code.claude.com/docs/en/permissions) | 2 of 2, and an answer to a precise session passes. **Chosen** |

An answer carries the id of the session that wrote. `@parent` is the address of a session that asked nothing. So the good reason is read in the call, and nobody has to state it.

## Countermeasure

The sentence is gone from `check-feature-success`. The rule needs no copy.

## Eradication

**Type:** structural impossibility (level 1), for the address `@parent`. A session that looks up the id of the one that started it can still write to it.

**Reference:** the commit adding this file.

```diff
 "deny": [
   "Bash(agent-browser install*)",
+  "mcp__claude-code-remote__send_message(session_id:@parent)"
 ]
```

**Proof it can fail:** the same call, in the running session, before and after the line.

```text
before  Cannot send events to inactive session: session_01K69KnC8vVm76LQaUPJCVWK
after   Permission to use mcp__claude-code-remote__send_message with session_id:@parent has been denied.
```

With another id, the call reaches the server, which answers « session_id is not a valid session id ».

**Similar instances:** `git grep -n "end its prompt\|its prompt says" -- .claude/skills` finds no other rule carried by a prompt.
