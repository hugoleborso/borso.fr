---
date: 2026-12-15
introduced-at: implementation
detected-at: review
severity: medium
related-pr: '#504'
fix-commits: [self]
eradication-level: 1
eradication-paths: [scripts/kaizen/operator-messages.core.ts, scripts/kaizen/operator-messages.core.test.ts]
time-to-detect: hours
tags: [meta, process, self-improvement-loop]
zone: scripts/kaizen
recurs: none (the first entry on what operator-messages reads)
---

# The operator messages the sweep script dropped

## User impact

The sweep of PR #505 printed 66 operator messages for a four-day session
(measured, `pnpm exec tsx scripts/kaizen/operator-messages.ts`). The
transcript held 25 more (measured, same script after this entry's fix: 91,
then 84 once compaction summaries were dropped).

| Moment | Seen in the script's output | In the transcript |
| --- | --- | --- |
| 13:12 UTC | nothing | « moche et pas iso maquette, et on a dit qu'on pouvait se connecter autrement qu'avec google, ça a disparu ? » with a screenshot |
| 13:27 UTC | nothing | « on garde Google comme seule méthode de connexion ? => NON j'ai dit NON » |
| 13:43 UTC | nothing | « Lance le signin de preview avec compte google please » |
| 13:44 UTC | nothing | the map screenshot and « following devrait être ailleurs » |

The two corrections the operator had to repeat were the ones missing. A sweep
reading only the script would have found no correction at all.

## Causal chain

- The script printed 66 of the operator's messages.
  - Messages typed while a turn was running never became `user` lines.
    - The harness records them as `attachment` lines of type
      `queued_command`, with `origin.kind` `human`, and folds them into the
      running turn (measured, 95 such lines in this transcript).
    - `selectOperatorMessages` parsed only `type: 'user'` lines.
  - Messages sent with a screenshot were dropped as harness turns.
    - `readTyped` returned `null` unless every block was text, and a test
      pinned that `[text, image]` is « what the harness writes ».
    - The `user` line carries `origin: { kind: 'human' }`, which the schema
      did not read.

## Root cause of occurrence

*Thought every message the operator types becomes a `user` line made of
text, actually a message typed mid-turn is an attachment and a message with
a screenshot mixes blocks.* (Method) PR #504 moved the script onto the
session's own transcript and wrote its schema from the `user` lines it saw,
without counting what the transcript held of the other shapes.

## Detection failure causes

- **Test:** the fixture was written from the same belief, so it pinned the
  drop as correct.
- **Sweep:** the script's output reads complete. It prints no count of the
  lines it skipped, so a missing message leaves no trace.

## Countermeasure

This sweep read the 25 missing messages from the transcript with the fixed
script, and its inventory carries a row for each correction among them.

## Eradication

**Type:** structural impossibility (level 1), for the two shapes seen. The script
now keys on the harness's own mark of a human turn, `origin.kind`, on both
shapes: a `user` line and a `queued_command` attachment. A message with
images keeps its words and says how many images came with it. Compaction
summaries, which carried the same `user` shape, are dropped by their opening
words.

**Reference:** this entry's commit, in the kaizen pull request of PR #505.
Two tests pin the new shapes: a screenshot with words, and a message queued
mid-turn beside a peer hand-back, a reminder and a non-text prompt.

**Proof it can fail:** before the fix, both new tests fail. The first
returns `[]` for the screenshot, the second returns `[]` for the queued
messages (run locally, `pnpm exec vitest run scripts/kaizen/`).

**Similar instances:** `grep -rn "type: z.literal('user')" scripts` prints
only this file. No other script reads the operator's messages.
