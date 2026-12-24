---
date: 2026-12-24
introduced-at: implementation
detected-at: qa
severity: medium
related-pr: '#556'
fix-commits: [5f2c2afb6]
eradication-level: 1
eradication-paths: [apps/archipel/site/src/lib/trade-draft.core.ts]
time-to-detect: 14 hours
tags: [archipel, frontend, react, visual-validation, testing]
zone: apps/archipel/site/src/lib/trade-draft.core.ts
recurs: none (no earlier entry has a default value that hides part of its input)
---

# The trade that hid the paper it gave

## User impact

In an Archipel game with cities, a player who offered paper, cloth or coin did
not see that card in the trade tray. The visual validator of PR #567 saw it on
2026-12-23 (row D2). The screen was in production from the merge of PR #556,
2026-12-23 00:49, to the merge of PR #567, 2026-12-24 00:44, Paris time.
Whether a player met it is unknown.

| | Seen | Expected |
| --- | --- | --- |
| Lift 1 paper and 1 wood, read « Je donne » | 1 wood | 1 paper and 1 wood |

## Causal chain

- The tray showed the wood and not the paper.
  - `listTrayCards` returned the wood alone.
    - It walked `offered`, a list of card names, and kept those with a count.
      - The given side passed no `offered`, so the default applied.
        - The default named the five resources, and paper is a commodity:

```ts
offered: readonly HandCard[] = RESOURCES,
```

## Root cause of occurrence

*Thought `offered` only matters where a player picks a card to receive,
actually it also chose which held cards the tray could show.*

Commit `1d103b258` brought commodities to the trade. It added `offered` for the
receiving side, and gave it a default so that the giving side stayed as it was.
One parameter answered two questions, which cards can be picked and which cards
exist.

## Detection failure causes

- **Typing:** `RESOURCES` is a valid `readonly HandCard[]`. A shorter list has the same type as the whole one.
- **Tests:** the only case with no `offered` held ore, a resource. The only case with a commodity passed `offered`. No case crossed the two.
- **Validation of PR #556:** a search for paper, cloth and coin in its visual reports finds no row about the tray.

## Countermeasure

The tray walks `HAND_CARDS`, every card a hand can hold, and shows a card that
is held or offered. The tests of PR #567 and its second visual run saw the
paper at both widths.

## Eradication

**Type:** structural impossibility (level 1). `offered` can only add cards, so
no caller can hide a held one by leaving it out.

**Reference:** commit [`5f2c2afb6`](https://github.com/hugoleborso/borso.fr/commit/5f2c2afb6), in PR #567.

```diff
-  isEveryCardShown: boolean,
-  offered: readonly HandCard[] = RESOURCES,
+  offered?: readonly HandCard[],
 ): TrayCardState[] {
-  return offered
-    .map((card) => {
+  return HAND_CARDS.map((card) => {
```

**Proof it can fail:** with the five resources planted back in place of
`HAND_CARDS`, `lists every held card, commodities included, when no card is
offered` fails (run on 2026-12-24).

**Similar instances:** `grep -rn '\bRESOURCES\b' apps/archipel/site/src` lists
the screens that walk the five resources. No other one uses it as a default.
The discard adds the held commodities, the hand uses `HAND_CARDS` in a game
with cities, and the rest pick, price or count resources only.
