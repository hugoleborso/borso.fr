---
date: 2026-12-22
introduced-at: conception
detected-at: review
severity: medium
related-pr: '#557'
fix-commits: [0c651ca2b, self]
eradication-level: 4
eradication-paths: [apps/borsouvertures/site/src/ratings/retired-cards.core.ts, apps/borsouvertures/site/src/ratings/retired-cards.core.test.ts]
time-to-detect: hours
tags: [borsouvertures, event-log, content]
zone: apps/borsouvertures/site/src/ratings/training-rating.core.ts
recurs: none (first content removed since answers became events)
---


# The cards that left with their points

## User impact

Found before the merge, by the technical and the visual validators.

| | Seen | Expected |
| --- | --- | --- |
| 8 right answers, 6 of them on removed cards | *Stratégie* « 2 réponses, provisoire », 1239 | « 8 réponses » |
| A day whose answers were all on removed cards | the flame falls to 0 | the flame holds |

## Causal chain

- Removing six cards from `strategy.json` lowered a total already earned.
  - Why? Points, flame and rating are replayed from the answer log, and each
    answer looks up its card's rating in today's content.
    - Why does the log not hold the rating? ADR-2026-12-22T0107 replays
      ratings and points and never stores them. It warns that "a card id is
      permanent".
      - Why was an id removed all the same? The warning lives in the ADR, and
        nothing that edits the content reads it.

## Root cause of occurrence

*Thought a card belongs to today's content, actually every past answer still
reads its rating.*

## Detection failure causes

- **Tests:** each one built its answers from cards the content still held.
- **Spec:** it said a removed card breaks no count, and named no total.

## Countermeasure

`0c651ca2b` keeps the last rating of the six cards in `RETIRED_CARD_RATINGS`.

## Eradication

**Type:** detection (level 4). An inline snapshot lists each rated card ever
shipped, from the content and from the retired list. A card that leaves the
content without joining the list removes a line, and the test fails.

**Reference:** the commit adding this file.

```diff
+  it('rates every card ever shipped, so a line may join this snapshot and never leave it', …
```

A snapshot can be rewritten with `-u`. The removed line then shows in the diff.
A level 1 would store the rating in each answer. That changes the ADR's
decision and the synced data, so it is not taken here.

**Proof it can fail:** with `save-your-pawn-structure` taken off the retired
list, the test fails and prints `- strategy:save-your-pawn-structure`.

**Similar instances:** tactics, opening moves and names also carry a rating and
come from generated files the snapshot does not read. Their ids come from
Lichess or from a position (inferred), so a regenerated file could drop some.
