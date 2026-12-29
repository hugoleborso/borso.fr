---
date: 2026-12-29
introduced-at: conception
detected-at: production
severity: low
related-pr: '#628'
fix-commits: [self]
eradication-kind: check
eradication-paths: [scripts/hooks/checks/parent-writes-first.core.ts]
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
| `deny` on the argument `@parent` | [Claude Code, 2.1.352 and up](https://code.claude.com/docs/en/permissions) | Refuses the two, and an unasked message to the exact id passes. Shipped by #630, then replaced |
| A hook: that session wrote first | the operator's pick | Refuses 1 of the two. It had written on 27 December, so the message of the 29th passes |
| The same hook, within the last hour | ours | Right on the four, replayed from the transcript. **Chosen** |

## Countermeasure

The sentence is gone from `check-feature-success`. The rule needs no copy.

## Eradication

A hook refuses the call when it is made, for `@parent` and for the exact id. A useful warning nobody asked for is refused too, and the session tells the operator instead.

**Reference:** the commit adding this line, `scripts/hooks/checks/parent-writes-first.core.ts`.

```ts
if (parent === undefined || !['@parent', parent].includes(target)) return PASS;
if (hasJustWritten(parent, rows)) return PASS;
return refuse(RULE, 'wrote unasked to the session that started this one', [ … ]);
```

A session that does not know which one started it is told to call `get_session` first.

The four real messages, replayed on the transcript as it stood.

```text
2026-12-27 19:53  @parent            refuse   « the pull request is open »
2026-12-27 22:09  session_01K69KnC…  pass     the answer to its question
2026-12-27 22:10  session_01K69KnC…  pass     « Please do not merge PR #627 »
2026-12-29 01:33  @parent            refuse   « the pull request is merged »
```

| Way | Run | Result |
| --- | --- | --- |
| An unasked message to `@parent`, on 27 and 29 December | `scripts/hooks/checks/parent-writes-first.core.ts` on the transcript of that session | refused |
| An unasked message in the hour after that session wrote | `scripts/hooks/checks/parent-writes-first.core.ts`, whose `hasJustWritten` answers yes | passes |
