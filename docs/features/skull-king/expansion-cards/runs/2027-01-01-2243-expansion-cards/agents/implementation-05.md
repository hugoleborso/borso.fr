---
status: done
summary: The home screen has the Extension switch left of Jouer, remembered on the tap, and seats one player per card of the deck in play.
artifacts:
  - apps/skull-king/site/src/components/molecules/ExpansionSwitch.tsx
  - apps/skull-king/site/src/components/organisms/HomeScreen.tsx
  - apps/skull-king/site/src/components/organisms/HomeScreen.test.tsx
  - apps/skull-king/site/src/components/organisms/JoinGameForm.tsx
  - apps/skull-king/site/src/components/atoms/Button.tsx
  - apps/skull-king/site/src/components/atoms/Glyph.tsx
  - apps/skull-king/site/src/lib/roster.core.ts
  - apps/skull-king/site/src/lib/roster.core.test.ts
  - apps/skull-king/site/src/lib/roster.store.ts
  - apps/skull-king/site/src/lib/queries/game.queries.ts
  - apps/skull-king/site/src/small-window.test.tsx
  - apps/skull-king/domain/player-mark.core.test.ts
  - apps/skull-king/VOCABULARY.md
next:
  kind: validate
---

Two points differ from the plan, which is updated:

- The code form moved to `JoinGameForm.tsx`, unchanged. The switch took
  `HomeScreen.tsx` over the 300 lines lint allows.
- The function that reads the memory is `hasRememberedExpansion`. Lint refuses
  `loadHasExpansion`, because it answers a boolean.

The name field closes when the switch is turned off with the base deck already
full. Otherwise it stayed open and dropped the name typed in it. The name comes
back if the switch is turned on again.

Checked: core tests of the changed files with the coverage threshold met, type
check, lint, and `pnpm screens` on the 18 home screens and sheets with no
defect, all with the switch off. On a local server at 375x667, a real touch on
the switch lit it, and Jouer created a game whose API answer reads
`hasExpansion: true`. The switch was still on when the home screen opened again.
Looked at on and off at 375x667, and on at 320x540, against the mockup. The
English label was not opened in a browser. No API or domain code changed, so no
end-to-end test was selected.

For slice 6: the walk has no home screen with the switch on yet.
