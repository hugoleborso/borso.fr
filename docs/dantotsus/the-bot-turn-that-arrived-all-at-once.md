---
date: 2026-12-25
introduced-at: implementation
detected-at: production
severity: medium
related-pr: '#556'
fix-commits: [806a33221]
eradication-level: 1
eradication-paths: [apps/archipel/api/src/play/bot-pace.core.ts, apps/archipel/api/src/play/due-work.core.ts]
time-to-detect: days
tags: [archipel, bots, visual-validation]
zone: apps/archipel/api/src/play/due-work.core.ts
recurs: none (the first entry on the pace of a game)
---

# The bot turn that arrived all at once

## User impact

The operator on 2026-12-24: « les bots jouent beaucoup trop vite. Genre, ils font 2 routes en 1 seconde et on n'a pas le temps de comprendre ». They also asked for time between turns, « parce que là, il n'y en a pas ».

| | Seen | Expected |
| --- | --- | --- |
| Three bots play after the player | the roll, the builds and the next bots' turns land together | one move at a time, with a rest after a roll and between two turns |

## Causal chain

- Eleven bot moves reached the screen in 0.7 s, each at most 0.2 s after the one before (measured by replaying the parent of the fix)
  - Why? One wake of the server applied up to 12 records before it answered, and the phone draws what it receives
    - Why? After a bot's first move, the next was due whatever the clock said

      ```ts
      function isDue(deadline: Deadline, context: DueContext): boolean {
        if (deadline.kind === 'bot-due' && context.isChainingBots) return true; // no rest
        return Date.parse(deadline.at) <= context.now.getTime();
      }
      ```

      - Why? The spec asked that « a bot plays after about 2 s », and the 2 s ran once, before the first move of the chain

## Root cause of occurrence

*Thought the two seconds were the time a bot needs before it starts, actually they are the time a player needs to see each move.* (Material)

The settled default was one sentence, « a dropped seat goes to its bot after 30 s and a bot plays after about 2 s ». It names a delay and not whom it serves, so chaining the moves kept it to the letter.

## Detection failure causes

- **Technical review:** the report of 2026-12-21 06:56 passed the row on the constant, `BOT_THINK_MILLISECONDS = 2000`, and quoted `isChainingBots` in another row.
- **Visual validation:** the runs checked states in still pictures. Each state was right. On 2026-12-23 row D63 timed a bot's offer at 0.3 s and noted that the roll, the offer, the purchase and the end of the turn came together. The fix that followed made the offer alone wait.
- **Tests:** one required the defect, « or at once while bots are chaining ».

## Countermeasure

`isChainingBots` is deleted. A bot's moment is counted from the last record: 1.5 s after a move, 2.5 s after a roll, 2.5 s between two turns.

## Eradication

**Type:** structural impossibility (level 1). The moment of a bot's move is computed from the record before it, so a second move is never due in the request that wrote the first.

**Reference:** commit [`806a33221`](https://github.com/hugoleborso/borso.fr/commit/806a33221), merged by #580.

```diff
-function isDue(state: GameState, deadline: Deadline, context: DueContext): boolean {
-  if (Date.parse(deadline.at) <= context.now.getTime()) return true;
-  if (deadline.kind !== 'bot-due' || !context.isChainingBots) return false;
-  return !isHeldByItsOffer(state, deadline.seat);
-}
+    .filter((deadline) => Date.parse(deadline.at) <= context.now.getTime())
```

**Proof it can fail:** `play.controller.test.ts` › « plays one bot move per wake, however late the wake, and dates the next one a rest later » holds it, and the second technical review of #580 ran it green.

**Similar instances:** `grep -rn "isChaining" apps` finds none left. No other application has bots.
