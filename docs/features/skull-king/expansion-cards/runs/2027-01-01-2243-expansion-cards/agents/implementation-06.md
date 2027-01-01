---
status: done
summary: The ranking, the invitation and the round grid hold twelve players with the button in view, and the walk opens every screen of an expansion game.
artifacts:
  - apps/skull-king/site/src/components/atoms/ScrollList.tsx
  - apps/skull-king/site/src/components/molecules/AbilityStrip.tsx
  - apps/skull-king/site/src/components/molecules/ScoreGrid.tsx
  - apps/skull-king/site/src/components/organisms/EntryCorrectionSheet.tsx
  - apps/skull-king/site/src/components/organisms/InviteScreen.tsx
  - apps/skull-king/site/src/components/organisms/ScoresScreen.tsx
  - apps/skull-king/site/src/components/organisms/ScoresScreen.test.tsx
  - apps/skull-king/site/src/small-window.test.tsx
  - apps/skull-king/test/screens/screen-walk.ts
  - apps/skull-king/test/screens/table.fixture.ts
  - docs/standards/10-testing.md
next:
  kind: validate
---

The walk found a defect the plan had not named. With ten cards lit and an
ability open, the correction sheet ran 17 px over at 375x553. A browser then
measured 14 px over at 375x667, a size the walk does not open. In an expansion
game the two ability cards now sit right of the bonuses, with the open one's
buttons under them. In every game, a refused correction now shows above the
sheet, as on the pirate sheet. Both are rows under the spec's *Decided after the
go*.

`docs/standards/10-testing.md` now lets `data-scrolls-sideways` mark a grid with
one column per player. It named a time axis only.

Checked: `pnpm screens skull-king` on 73 screens and sheets with no defect, core
tests of the changed files, type check and lint. On a local server, a game of
twelve players was played through the API to round 8. At 375x553 the grid
scrolled sideways and down with its round numbers in view, and its columns
measured 43.9 px. The correction sheet with an ability open and a refused card
fitted at 375x553, 375x667, 320x568 and 1280x720. The refusal came from a
stubbed answer in the page. No API or domain code changed, so no end-to-end test
was run.
