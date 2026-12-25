---
date: 2026-12-25
introduced-at: implementation
detected-at: local
severity: low
related-pr: '#556'
fix-commits: [self]
eradication-level: 1
eradication-paths: [apps/archipel/api/src/bots/bot-game.test-utils.ts, apps/archipel/api/src/history/game-statistics.core.test.ts, apps/archipel/api/src/bots/bot-policy.core.test.ts]
time-to-detect: days
tags: [archipel, bots, testing, stryker]
zone: apps/archipel/api/src/history/game-statistics.core.test.ts
recurs: none (PR #563 row 44 saw it and closed it as a loud failure)
---

# The bot tweak that broke the history tests

## User impact

No player saw it. Making the Amateur easier to beat turned five tests red, two of them outside the bots, such as the statistics of a finished game, which nobody had touched (friction log, 06:17). The fixes that followed broke two more, one of which ended a mutation run before its first mutant (08:29, twice).

| | Seen | Expected |
| --- | --- | --- |
| The Amateur draws once less | the test of a game's key moments fails | only tests of the Amateur can fail |

## Causal chain

- A test of the statistics failed after a change of a bot
  - Why? It needs a finished game where nobody took an award, and its game had one
    - Why? The game was the one seed 7 gave, and the bots no longer played it the same way

      ```ts
      const GAME = playBotGame({ settings: SETTINGS, …, seed: 7, recordBudget: 2000 });
      expect(readShortStatistics().keyMoments).toStrictEqual([/* only the victory */]);
      ```

      - Why? The condition the test needs was in the author's head, found by trying seeds, and only the number was written down

## Root cause of occurrence

*Thought a fixed seed fixes the game, actually it fixes the draws, and the game is what the bots make of them.* (Method)

Any change to a bot changes which seed shows a case. The number says nothing of the case, so each repair is a new search by hand.

## Detection failure causes

- **The sweep of PR #563:** its row 44 met the same friction and closed it as « the test fails loudly, and the new seed is one line ». It priced one repair, and the cause stayed.

## Countermeasure

`playBotGameShowing` takes the condition the test needs, and plays the seeds from the given one until a game shows it. The two games of the statistics, the three cases of a city game and the pairings of the expansions use it.

## Eradication

**Type:** structural impossibility (level 1) for these tests. A change to a bot picks another game instead of a red test.

**Reference:** the commit adding this file.

```diff
-const GAME = playBotGame({ …, seed: 1, recordBudget: 2000 });
+const GAME = playBotGameShowing(
+  { …, seed: 1, recordBudget: 2000 },
+  (game) => countHeldAwards(game) === 0 && hasPlayed(game, 'trade-with-bank'),
+);
```

**Proof it can fail:** when no game out of 20 shows the case, it throws « None of 20 bot games from seed 1 shows the case ». The named seed is tried first, so a run costs what it did. A game takes 0.1 to 4.5 s (measured over 46 games).

**Similar instances:** `grep -rn "playBotGame(" apps/archipel` finds the others. They hold for any seed, such as « finishes with no refused record », except the end-to-end games of `play.service.test.ts`, which now start beside the case they want (`1870fd5da`).
