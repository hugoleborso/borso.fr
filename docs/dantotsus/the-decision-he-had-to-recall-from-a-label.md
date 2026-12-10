---
date: 2026-11-29
introduced-at: conception
detected-at: review
severity: low
related-pr: '#434'
fix-commits: none (the operator kept the written rule, option C)
eradication-level: 5
eradication-paths: [CLAUDE.md]
time-to-detect: minutes
tags: [meta, process, self-improvement-loop]
zone: CLAUDE.md
recurs: [the-question-that-left-out-the-cost-he-cared-about]
---

# The decision he had to recall from a label

## User impact

After PR #430 merged, the session's reply listed what was left and named the
shared-package decision by a short label. The operator, on his phone, could
not tell what he was being asked.

| | Seen | Expected |
| --- | --- | --- |
| The reply after the merge of PR #430 | A pending decision named by a label from the session's working list | The question itself, with its options and what each changes for him |

He asked at 12:58 UTC on 2026-11-29 what his decision on the shared package
was, and whether it was easy to find as written. At 13:02 he added that the
session must never assume he remembers what it does, because he does not read
it (operator messages 5 and 6, read with `scripts/kaizen/operator-messages.ts`
in this sweep). Four minutes and three messages went to recovering the
question before he could answer it.

## Causal chain

- The operator could not answer the reply.
  - Why? The reply named the decision by a label the session had coined in
    earlier turns.
    - Why? The session wrote the reply for a reader who had followed those
      turns. The operator reads only the last message, often on iOS.
      - Why? The rule against it is one sentence of `CLAUDE.md` *Writing*:
        "Name each change by what it does, never by a number or label from
        your own working list." The session had loaded it, and nothing
        checks a reply against it.

## Root cause of occurrence

Thought: the operator holds the thread of the session, so a label from
earlier turns points him to the decision. Actually: he reads only the message
in front of him. Message 6 says so in his own words, "il ne faut jamais que tu
supposes que je me souvienne des choses que tu fais, parce que je les lis pas".

## Detection failure causes

- **Typing, lint, CI.** A reply is not code. No layer reads it.
- **The written rule.** `the-question-that-left-out-the-cost-he-cared-about`
  shipped the sentence above as a level-5 eradication. It is on `main` since
  `43c4b8eb` of 2026-11-19 at the latest
  (`git log -S'never by a number or label' -- CLAUDE.md`), and it recurred ten
  days later. A sentence the session must
  remember to apply fails exactly when the session is deep in its own
  context, which is when it coins labels.
- **Review.** Only the operator reads the reply, and he caught it.

## Countermeasure

The session restated the decision in full at 13:02 and he answered within
two minutes. The recurrence shows a written rule does not hold this class.
Each option below changes how he is asked for decisions, which is his call
(`/after-task-kaizen`, *A mechanism that changes how the operator works*).

| Option | What he sees day to day | What it removes | Cost |
| --- | --- | --- | --- |
| A. Every decision goes through the question dialog. A Stop hook refuses a final reply whose last paragraph asks him something | Each decision arrives as a dialog that states the question, the options and the recommendation. Replies carry results only | The free-text question, where a label can hide | Whether the dialog renders in the iOS app is unknown (not measured) |
| B. A Stop hook refuses a reply that names a label pattern such as "option B" or "decision 2" | Replies as today, with fewer labels | Common labels only. A coined name such as "the runtime route" passes | A pattern list kept by hand, which drifts |
| C. Keep the written rule | No change | Nothing. It recurred once in ten days | None |

Recommendation: A, because it removes the channel where the defect lives
instead of matching its shapes.

## Eradication

**Type:** knowledge (level 5), option C. The operator chose on 2026-11-30, in
the sweep of PR #434, to keep the written rule of `CLAUDE.md` *Writing*
unchanged. No hook was built. He added that a question in the conversation is
fine from time to time, and that the dialog and the reply are both useful
("c'est ok de temps en temps d'avoir des questions dans la conversation. Les
deux sont pratiques."). So option A, which forbids the reply, is set aside on
its premise. A further recurrence is the signal to ask again with this table.

**Similar instances:** `grep -rl 'label from your own' docs/dantotsus` lists
the earlier entry this one recurs.
