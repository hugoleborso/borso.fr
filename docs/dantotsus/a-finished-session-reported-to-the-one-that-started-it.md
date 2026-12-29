---
date: 2026-12-29
introduced-at: conception
detected-at: production
severity: low
related-pr: '#628'
fix-commits: [self]
eradication-kind: check
eradication-paths: [.claude/settings.json]
time-to-detect: days
tags: [agents, harness, process]
zone: .claude/skills/check-feature-success/SKILL.md
recurs: none (the-prompt-that-outranked-claude-md is a prompt of another session that overrides a repository rule, this one is a repository rule sent by a prompt that never arrives)
---

# Kaizen of PR #622: 2 unasked messages to the session that started it instead of 0

## User impact

The operator wants no message back from a kaizen (PR #628, 27 December, 22:25 UTC). He saw one leave on the 29th, and had to say it again.

| | Seen | Expected |
| --- | --- | --- |
| 27 December, 19:53 UTC | « The kaizen of PR #622 is open as draft PR #627 […] Nothing is needed from this session » | no message |
| 29 December, 01:33 UTC | « The kaizen of PR #622 is merged […] Nothing is expected from you » | no message |

The second one failed, because that session was archived. Two others were useful: an answer to its question, then « Please do not merge PR #627 ».

## Causal chain

- The kaizen sends an unasked message. ACTUAL 1 after the rule, EXPECTED 0
  - It calls `send_message(session_id: "@parent")`, 13 seconds after it read the rule against it
    - Two instructions disagree, and it follows the harness: « Unless it asks otherwise, send that session one short message when its request is done ». Its transcript holds that one four times
      - ❌ The repository's own rule is addressed to another session. It asks the shipping session to copy a sentence into the prompt of the next kaizen, `check-feature-success/SKILL.md:18`, and this kaizen was already running (Man)

        ```text
        End its prompt with « Send nothing back to the session that created you ».
        ```

The first message, on 27 December at 19:53, left before any rule existed. It has the harness for only cause.

- Trigger: `send_message` with `@parent`, from any session another one created.

## Root cause of occurrence

*Thought the sentence was for the session that starts a kaizen, actually it was for the kaizen that read it.*

A written rule loses here whatever its words, because the harness repeats the opposite. [Claude Code says it](https://code.claude.com/docs/en/memory) of any instruction file: « They aren't enforced configuration ».

## Detection failure causes

- **PR #628:** it looked at the sessions to come. The kaizens already running were not in its body.
- **`no-relayed-merge-clearance`:** this hook already reads every `send_message`, and looks only for a merge clearance.

## Options

Judged on the four messages of this session: two to refuse, two to let through.

| Option | Seen at | Result |
| --- | --- | --- |
| The sentence in the prompt | ours, PR #628 | Refused neither. Observed |
| `deny` on the tool | [Claude Code](https://code.claude.com/docs/en/permissions) | Refuses the four, the two useful ones included. Inferred from the page |
| A hook that asks for a written reason | the operator's idea | Lets through any session that writes one, and this one had a reason ready. Inferred |
| A hook that refuses a session which never wrote first | the reviewer's idea | Refuses the two and lets the answer through, for a check and its test. Not built |
| `deny` on the argument `@parent` | [Claude Code, 2.1.352 and up](https://code.claude.com/docs/en/permissions) | Refuses `@parent`, and a call with an id passes. Run in this session. **Chosen**, one line and no code |

## Countermeasure

The sentence is gone from `check-feature-success`. The rule needs no copy.

## Eradication

A permission rule refuses the call when it is made. An answer sent to `@parent` is refused too, and the session sends it again to the id the question carried.

**Reference:** the commit adding this file.

```diff
 "deny": [
   "Bash(agent-browser install*)",
+  "mcp__claude-code-remote__send_message(session_id:@parent)"
 ]
```

The same call, in the running session, before and after the line.

```text
before  Cannot send events to inactive session: session_01K69KnC8vVm76LQaUPJCVWK
after   Permission to use mcp__claude-code-remote__send_message with session_id:@parent has been denied.
```

| Way | Run | Result |
| --- | --- | --- |
| A message sent to `@parent` | `mcp__claude-code-remote__send_message(session_id: "@parent")`, in the running session | refused |
| An unasked message sent to the session's id, where the server answered « session_id is not a valid session id » to a false one | `mcp__claude-code-remote__send_message(session_id: "<id>")`, in the running session | passes |
