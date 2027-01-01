---
status: done
summary: The finding and the concurrency defect of the technical validation are fixed, and the blueprint question is dismissed with its reason.
artifacts:
  - apps/skull-king/api/src/games/game-write.core.ts
  - apps/skull-king/api/src/games/games.schema.ts
  - apps/skull-king/site/src/lib/game-edits.core.ts
  - apps/skull-king/site/src/lib/roster.core.ts
  - apps/skull-king/site/src/components/organisms/HomeScreen.tsx
  - docs/features/skull-king/expansion-cards/spec/spec.md
next:
  kind: validate
---

- **B01, fixed.** A line above `Jouer` reads « 3 joueurs minimum » or
  « 70 joueurs maximum » while the table cannot play. It also covers the case
  the report calls pre-existing.
- **Bid and tricks of one player, fixed.** The write carries `seen`, the values
  its author saw, for the bid, the tricks, the missed mark and both abilities.
  The later of two different values answers 409 `bid-changed`, `tricks-changed`
  or `ability-changed`, and the footer says so. Two equal values both land. The
  backend standard says this rule wins over a spec, so the spec gained rows
  under *Decided after the go* and the plan row was updated.
- **Blueprint of `apps/banana-rush`, dismissed.** The check it repeats in `open`
  only matters if a cleared timer fired, so the change would deploy a second app
  and alter nothing.

**Left, and not fixed.** Two phones changing the name, colour or pirate of one
player still resolve to the last write in silence. It is the same rule, on
another route, it predates this branch and the report does not name it. It is in
the friction log.

A page opened before the deploy sends no `seen`, so its entry writes are refused
until it reloads, as its bonus writes already were.

Checked: 506 core tests with 100% coverage on the changed files, 108 end-to-end
tests, mutation score 100, type check, lint, and `pnpm screens skull-king` with
no defect on 74 screens and sheets. The home was opened at 375x667 in both cases.
