---
status: done
summary: The finding and the three notes of the second technical validation are settled, and the open pirate sheet now shows what another phone changed.
artifacts:
  - apps/skull-king/site/src/components/organisms/PirateSheet.tsx
  - apps/skull-king/site/src/components/organisms/InviteScreen.tsx
  - apps/skull-king/site/src/routes/RootPage.test.tsx
  - apps/skull-king/site/src/lib/game-edits.core.test.ts
  - apps/skull-king/api/src/games/INVARIANTS.md
  - docs/features/skull-king/expansion-cards/spec/spec.md
  - docs/features/skull-king/expansion-cards/plan/plan.md
next:
  kind: validate
---

- **B01, fixed.** The title of the `isRefusalKept` test says a player change is
  kept, as its assertion does.
- **Pirate sheet, fixed.** The sheet drops its own copy once its change is
  answered, or at once when the tap changes nothing. Another phone's change then
  shows, and the next write carries it as seen. The spec gained a row under
  *Decided after the go*.
- **Quick taps behind a failed one, wording fixed and behaviour kept.** The
  invariant now holds while each tap lands. Storing a tap whose seen value the
  API never held would skip the comparison that protects the other phones.
- **plan.md, fixed.** The cache keeps the refusal of a round or player write.

Checked: the two new tests fail on the old `InviteScreen.tsx` and pass now, 83
core tests of the changed files, mutation score 100 on `game-edits.core.ts`, type
check and lint.

Not run: the end-to-end tests, because no api or domain code changed, and the
screen in a browser, because no markup or style changed.
