---
status: done
summary: The mutation run on the whole branch ends with no survivor, 755 mutants killed out of 755, after it first left 22.
artifacts:
  - apps/skull-king/site/src/lib/game-socket.hook.ts
  - apps/skull-king/site/src/lib/game-socket.hook.test.tsx
  - apps/skull-king/site/src/lib/game-view.core.ts
  - apps/skull-king/site/src/lib/game-scores.core.ts
next:
  kind: validate
---

Of the 22 mutants, 20 were in the live connection of a game
(`game-socket.hook.ts`). Its tests covered the messages and nothing of the
connection's life. They now cover its address, its reconnection after 1.5 s, its
closing, the change of game, and the other games a notice must leave alone.

Production code changed in three files, with no change of behaviour intended:

- `game-socket.hook.ts` loses the closed check in `open`, the null check before
  `clearTimeout` and the optional close. The cleanup cancels the timer, and a
  test checks that a screen left while it waits to reconnect opens nothing.
  The hook now differs from its blueprint in `apps/banana-rush` on those three
  points.
- `game-view.core.ts` reads both socket messages through one function, which
  answers null for text it cannot parse.
- `game-scores.core.ts` takes the plus sign off the points instead of testing
  whether they are negative.

Checked: `scripts/mutate-changed.sh origin/main` exits 0, the second run reusing
708 verdicts of the first. 231 core tests of the changed files pass, with 100%
coverage, type check and lint. No API or domain file changed, so no end-to-end
test was run. No screen was opened.
