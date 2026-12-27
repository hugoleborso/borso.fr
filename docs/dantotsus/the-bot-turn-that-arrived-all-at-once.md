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

- Eleven bot moves reached the screen in 0.7 s, each at most 0.2 s after the one before (measured by replaying the parent of the fix)
  - Why? One wake of the server applied up to 12 records before it answered, and the phone draws what it receives
    - Why? After a bot's first move, the next was due whatever the clock said

      ```ts
      function isDue(deadline: Deadline, context: DueContext): boolean {
        if (deadline.kind === 'bot-due' && context.isChainingBots) return true; // no rest
        return Date.parse(deadline.at) <= context.now.getTime();
      }
      ```

      - Why? The brief of the coding agent asked for it, « Chain bot moves within one request up to a bounded count », while the plan it named says « `bot-due` work is one decision per request » (`docs/features/archipel/core-game/plan/plan.md`)
        - Why? Nothing made the agent stop on the contradiction. `spec-brief-runs-a-skill.core.ts` accepted a brief that names a plan, and never read what the brief added to it. Since `9df8dd9be` it refuses one long enough to restate the plan

## Root cause of occurrence

*Thought a brief that names the plan carries the plan, actually it can restate it wrongly, and the agent obeys the brief.* (Method)

Why the brief asked for the chaining left no trace in the session that wrote it.

## Detection failure causes

- **Technical review:** the report of 2026-12-21 06:56 passed the row on the constant, `BOT_THINK_MILLISECONDS = 2000`, and quoted `isChainingBots` in another row.
- **Visual validation:** the runs checked states in still pictures. Each state was right. On 2026-12-23 row D63 timed a bot's offer at 0.3 s and noted that the roll, the offer, the purchase and the end of the turn came together. The fix that followed made the offer alone wait.
- **Tests:** one required the defect, « or at once while bots are chaining ».

## Countermeasure

`isChainingBots` is deleted. A bot's moment is counted from the last record: 1.5 s after a move, 2.5 s after a roll, 2.5 s between two turns.

That countermeasure, `806a33221`, left the defect half open, and nobody knew.

- A bot whose offer expired still played the rest of its turn at once (measured on the API, see *Eradication*)
  - Why? The rest was held by the date of the scheduler, and the date had an exception. Nothing held it where a record is written
    - Why did nobody see it after the release? The wide event counted the records of a wake and named none of them. A count of 3 could be a steal, two answers to one offer, or a rushed turn

Read per release in the production log, over the seven days before #612:

| Release | Wakes that played a bot | Wakes that wrote several records | Most records in one wake |
| --- | --- | --- | --- |
| before `806a33221` | 59 | 55 | 12 |
| with `806a33221` | 66 | 9 | 3 |

How many of the 9 were rushed is unknown. The wide event now lists each record with its moment, its actor and its kind, in `play.records`, so the next look at the pace reads the moves themselves.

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

Two reviews of this lock failed on one cause. The rest and the shared answer each chose the last move, in two files, and the first repair corrected one of them. `isOwingTheSameAnswer` now takes the records and chooses it inside `bot-pace.core.ts`, whose choice is not exported. Handing it a single record is refused by the compiler (tried: `error TS2345`).

**What it does not cover:** a late wake can still write a bot's answer and the trade of the expired offer it answers together. The lock holds when a move is recorded, not when a phone draws it. Code that writes to `game_action` without `applyEntry` would pass beside it.

**Similar instances:** `grep -rnE "setTimeout|setInterval" apps/*/site/src apps/*/api/src` lists what advances by itself. In the other applications each step is set by the timer of the one before, or by one interval, and no server loop writes several.
