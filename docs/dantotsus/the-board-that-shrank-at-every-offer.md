---
date: 2026-12-25
introduced-at: conception
detected-at: production
severity: medium
related-pr: '#567'
fix-commits: [b88a7347d]
eradication-level: 4
eradication-paths: [apps/archipel/browser/board-size.test-utils.ts, .github/workflows/ci.yml, apps/archipel/site/src/components/organisms/GameFloats.tsx]
time-to-detect: hours
tags: [archipel, layout, spec, visual-validation]
zone: apps/archipel/site/src/components/organisms/GameScreen.tsx
recurs: none (the first entry on a layout that moves under the player)
---

# The board that shrank at every offer

## User impact

The operator, playing Archipel on a computer on 2026-12-24: « il y a un resize quand on a des trades qui s'affichent et ça c'est insupportable ». A bot could offer after each of its rolls, so it came back all game.

| | Seen | Expected |
| --- | --- | --- |
| An offer arrives, a draft opens or a purchase waits | the board shrinks, then grows back | the board stays where it is, to the pixel |

## Causal chain

- The board shrank while the player looked at it
  - Why? `GameDock` and `RushOfferBar` mounted beside `BoardStage`, in the same column, and the board takes the height the others leave

    ```tsx
    <div className="contents lg:flex … lg:flex-1 lg:flex-col lg:gap-1">
      {rushOffer === null ? null : <RushOfferBar … />}  {/* takes a line */}
      <BoardStage … />                                  {/* gives it up */}
      {isDockShown ? <GameDock … /> : null}             {/* takes another */}
    ```

    - Why? Behaviour 8 of the desktop-table spec asked for it: « The confirm bar and the trade tray, when shown, take a line of their own between the board and the hand »
      - Why? The spec's test of a good layout was behaviour 10, « The page never scrolls », and a board that gives up its height passes it

## Root cause of occurrence

*Thought a screen that fits at every moment is a good layout, actually the player watches the board between two moments, and a part that gives up its size to make the others fit moves what they are looking at.* (Material)

The spec named the size of the window, 1024 x 768, 1280 x 720 and 1440 x 900, and never named what must stay still between two states.

## Detection failure causes

- **Visual validation:** each row photographs one state and checks that it fits. The two runs of 2026-12-23 compared no state with the one before it.
- **Component tests:** jsdom computes no layout, so no test could see a height change.

## Countermeasure

Offers, drafts and confirmations float over the edge of the board, in `GameFloats`, which is `absolute inset-0` and takes no line. Behaviours 12 and 13 of the table-feel spec say that nothing in a running game changes the size or place of the board, the hand, the panels or the log.

## Eradication

**Type:** detection (level 4)

**Reference:** commit [`b88a7347d`](https://github.com/hugoleborso/borso.fr/commit/b88a7347d), merged by #580.

```diff
+  it.each(GAMES)('stays still through an incoming offer in a %s game', async (name) => {
+    const before = await measureTable(table.page);
+    await table.play(1, offer(1));
+    expect(await measureOnce(table, '[data-testid=trade-tray]')).toEqual(before);
```

`board-size.test-utils.ts`, which one test file per window runs, measures the table in a real Chromium before, during and after an offer, a draft, a purchase and the end of the setup, at 1440, 1024 and 375 px. The `archipel-table` job of `ci.yml` runs it on each pull request that touches the table.

**Proof it can fail:** with `GameFloats` put back in the flow on a scratch copy, « stays still through an incoming offer in a base game » fails at 1440 px. The board goes from `784` to `648` px high (measured in this sweep, then reverted).

**Similar instances:** the operator named the rule for this application. `grep -rln "getBoundingClientRect" apps/*/browser` finds no other application with such a test, and none was reported.
