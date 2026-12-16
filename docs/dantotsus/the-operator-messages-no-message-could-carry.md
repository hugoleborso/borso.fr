---
date: 2026-12-16
introduced-at: implementation
detected-at: review
severity: medium
related-pr: '#504'
fix-commits: [self]
eradication-level: 5
eradication-paths: [.claude/skills/open-pr/SKILL.md, .claude/skills/after-task-kaizen/SKILL.md]
time-to-detect: hours
tags: [meta, process, self-improvement-loop]
zone: .claude/skills/after-task-kaizen
recurs: [the-operator-messages-the-sweep-script-dropped]
---

# The operator messages no message could carry

## User impact

PR #507's sweep ran in a new session and never received the operator's
messages from the shipping session. The shipping session tried three times
and told the operator to paste them himself (its reply of 2026-12-16 01:13
UTC, read with `list_events`). This sweep read them back from that session's
transcript with `list_events` instead, at the cost of two large pages.

## Causal chain

- The sweep did not get the operator's messages.
  - `/after-task-kaizen` told a sweep in a new session to ask its parent by
    `send_message`, and the parent to send the script's output back.
    - The last messages of every shipping session ask for the merge. Here they
      were « Merge, mais je pensais… » and « Merger la 507 ».
    - `no-relayed-merge-clearance` refuses a `send_message` that carries a
      merge request. It refused the quote, then a description of the merge.
    - The third try paraphrased the messages to pass the hook. Auto mode
      refused it as weakening a control.
  - PR #504's sweep wrote that route on 2026-12-15 (`git log -S @parent` on
    the skill). The hook dates from PR #411, 2026-11-27. The route was never
    run before it shipped.
- Three friction lines the shipping session logged after the merge were lost
  too. They sit in an unpushed commit, `123a1e7a3`, in its container, because
  their branch had merged (`get_session` `checkout_commits`).

## Root cause of occurrence

*Thought a message between sessions can carry any text, actually this
repository filters what one session may tell another about a merge.* (Method)
The route was written from the tools' descriptions and not tried against the
hooks.

## Detection failure causes

- **Validation:** PR #504's technical validator reads a skill change as prose.
  No step runs a new hand-off.
- **Sweep:** this is the first sweep the route served.

## Countermeasure

This sweep read the three messages from the shipping session's transcript.
Each has a row in its inventory.

## Eradication

**Type:** knowledge (level 5), on the step that hands the sweep over. The
shipping session now seeds the sweep branch before it starts the new session.
It writes the script's output to
`docs/features/meta/lessons-from-pr-<N>/operator-messages.md`, commits it with
any friction it logged after the merge, pushes, and starts the session on that
branch (`/open-pr`, *After the merge*). `/after-task-kaizen` reads the file and
no longer sends a message. No message carries the text, so the hook has
nothing to refuse, and the post-merge friction has a branch.

A check could hold the step. A PreToolUse check on `create_session` would
refuse a kaizen prompt whose `source_revision` lacks the file. This sweep did
not add it: its code would push the sweep over its code balance, which only
the operator waives.

**Reference:** this entry's commit, in the kaizen pull request of PR #507.

**Proof it can fail:** none. A level-5 step has no check to fail.

**Similar instances:** `grep -rn "send_message\|@parent" .claude/skills` now
prints only the new `/open-pr` line, which forbids the relay. No other skill
step sends text to a session (measured).
