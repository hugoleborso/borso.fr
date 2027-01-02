---
status: done
summary: The digit of a counted 8 or 7 is whole on the six sizes, and the round grid shows its wood with no seam, at rest and scrolled.
artifacts:
  - apps/skull-king/site/public/cards/expansion-eight.svg
  - apps/skull-king/site/public/cards/expansion-seven.svg
  - apps/skull-king/site/src/components/molecules/ScoreGrid.tsx
  - apps/skull-king/site/src/small-window.test.tsx
  - docs/features/skull-king/expansion-cards/spec/spec.md
  - docs/features/skull-king/expansion-cards/plan/plan.md
next:
  kind: validate
---

- **D1, fixed.** The two drawn cards carry their digit higher and 15 % smaller.
  It ends at 39.3 px and the badge starts at 40.8 px on the four short sizes, and
  at 49.6 px on the two others (measured on the results). The correction sheet
  gives 40.8 px at 375x553 and 55.2 px at 412x720. A test reads the digit's box
  in each file and fails if it reaches the badge of a short card.
- **D2, fixed.** Each round number drew the wood again from its own corner. One
  backdrop now stays at the top left of the grid, so its wood lies on the
  grid's own. The row of players had the same break once scrolled sideways, and
  got the same backdrop. With texts and marks hidden, the grid drawn with and
  without the backdrops differs by 2 of 255 at most, outside the 1 px line along
  its frame. Measured at 8 and 12 players, 375x667 and 1280x720, at three scroll
  positions. No test holds it, because jsdom draws nothing.
- **11, fixed.** The spec now says two rows at every width.
- **Refusals not raced, settled.** Raced in the browser at 375x667: « Constantinopolis,
  Rascal 10 : trop tard », « Constantinopolis → Hugo : trop tard », and a
  missed mark taken back while the bid moved, « WWWWWWWWWWWWWWWW, plis 0 : trop
  tard ». Marking a bid missed while it moves lands, as the plan links the two
  only on a made bid.
- **`pnpm screens` crash, dismissed here.** The walk and `dev-server.sh start
  --built` both build into the app's `dist`, and a build empties it first (read
  in `vite.config.ts` and `check-screens.ts`). It touches no screen of this
  feature, and the change would reach the scripts every app shares. It is in the
  friction log, `docs/kaizen/worktree-wf_1d456768-a6d-8.md`, for the kaizen.
- **31 and 54.** The app opens in French only, so no screen can show the English
  texts. Nothing to fix.

Checked: 60 core tests of the changed files, type check, and `pnpm screens
skull-king`, "no defect on 81 screens and sheets, 1752 measures". The mutation
run found no gated file changed.

Not run: the end-to-end tests, because no api or domain code changed.
