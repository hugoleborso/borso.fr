---
date: 2026-12-25
introduced-at: implementation
detected-at: production
severity: medium
related-pr: '#556'
fix-commits: [806a33221, self]
eradication-level: 1
eradication-paths: [apps/archipel/api/src/play/bot-pace.core.ts, apps/archipel/api/src/play/record-draft.core.ts]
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

- Several bot moves reached the screen in one update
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
- **Visual validation:** the runs checked states in still pictures. Each state was right, and no row asked how long it stayed on screen.

## Countermeasure

`isChainingBots` is deleted. A bot's moment is counted from the last record: 1.5 s after a move, 2.5 s after a roll, 2.5 s between two turns.

## Eradication

**Type:** structural impossibility (level 1). `applyEntry` is the only function that makes a record. It now refuses a bot's record until the last one has rested, whatever the scheduling code asks. The scheduler reads its date from the same `selectBotMoment`.

Commit `806a33221` had left the rule in the scheduler's date alone. The loop of `advanceGame` still wrote up to 12 records in one request, and one exception to the date was still open. A bot whose offer expired on a silent player stayed due at the expiry, so it played the rest of its turn at once. On `main` at `8ea69dfb2`, a request wrote `place-road`, `place-road` and `end-turn` 0 ms apart, and another wrote 9 bot moves (measured on the API with a local Postgres).

```diff
+  if (
+    actor.kind === 'bot' &&
+    !didPlayersSeeTheLastMove(state, context.records, actor.seat, entry, context.at)
+  ) {
+    return { kind: 'too-soon' };
+  }
   const play = prepareEntry(state, actor, entry);
```

Three entries need no rest: the answer another bot just gave to the same question, the close of a bot's own expired offer, and a steal with one victim. The rule reads the entry itself, so a bot that is due for one of them cannot play something else with it.

**Tried:** `isChainingBots` was planted back as `806a33221` removed it, and three bots played on the API with a real clock.

| | Most bot moves in one request | Bot moves under 1.5 s after the one before |
| --- | --- | --- |
| Planted on `main` | 13 | 178 of 210 |
| Planted with the lock | 2 | 6 of 54, all bots answering one offer |
| The lock alone | 2 | 6 of 54, all bots answering one offer |

The request of a refused move says so in its wide event: `"play.records_applied":1` and `"play.bot_moves_too_soon":1`.

**What it does not cover:** a late wake can still write a bot's answer and the trade of the expired offer it answers together. The lock holds when a move is recorded, not when a phone draws it. Code that writes to `game_action` without `applyEntry` would pass beside it.

**Similar instances:** `grep -rnE "setTimeout|setInterval" apps/*/site/src apps/*/api/src` lists what advances by itself. In the other applications each step is set by the timer of the one before, or by one interval, and no server loop writes several.
