# The tests answer faster, and check as much

## Who it is for

The operator and each agent, who wait for the core tests at every push. The operator asked on 2026-12-23 for much faster tests with nothing loosened.

This spec was written after the code, for the second half of the work. The first half ran every core test in Node unless its file asks for a page.

## Behaviours

1. A core test file runs in Node. A file that needs a page says `// @vitest-environment jsdom` in its first line, and gets one.
2. Every core test that ran before still runs, with the same assertions. No coverage or mutation threshold is lower, no timeout is longer, and no file is newly excluded.
3. The hooks whose test file carries that line are graded by the mutation gate and score 100, because the gate grades the source beside each changed test.
4. Seven mutants could be killed by no test, because the code they touched had no effect. That code is gone from five hooks, and what a person sees stays the same:
   - On talos, a card swiped right or left past its threshold does its action, a short drag springs back, a tap opens it and a long press opens its menu.
   - On pragma, the offer to undo a removal from a setlist leaves by itself after its delay, and a new one replaces the old one with a full delay.
   - On pragma, the note of a practised song saves after a pause in the typing, and the last text typed is the one saved.
   - On pragma, the lineup of a song lays itself out to the width it has, and follows a change of width.
   - On pragma, the scene shows its transition card when the card comes on screen.
5. The audit of the shipped chess puzzles replays every line, theme by theme, so no single test nears its time limit on a busy machine. It finds each of the 600 reflex positions identical, by reading the names of the moves. The reflex drill of borsouvertures shows the same questions and answers as before.

## Out of scope

- Splitting the tests of one application over several machines. The operator decides that once the pull request gives real CI times.
