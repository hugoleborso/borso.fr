---
status: done
summary: An author proposes or deletes their board, an admin accepts or refuses it, and everyone then sees the published copy.
artifacts:
  - apps/mois-des-darons/site/src/components/organisms/ProposeBoardButton.tsx
  - apps/mois-des-darons/site/src/components/organisms/DeleteBoardButton.tsx
  - apps/mois-des-darons/site/src/components/organisms/BoardDecision.tsx
  - apps/mois-des-darons/site/src/components/organisms/board-actions.core.ts
  - apps/mois-des-darons/site/src/components/organisms/BoardComposer.tsx
  - apps/mois-des-darons/site/src/components/organisms/BoardView.tsx
  - apps/mois-des-darons/site/src/components/atoms/heat-drawing.utils.ts
  - apps/mois-des-darons/site/src/components/atoms/ActionBar.tsx
  - apps/mois-des-darons/site/src/lib/queries/boards.queries.ts
  - apps/mois-des-darons/site/src/routes/BoardsPage.tsx
  - apps/mois-des-darons/site/src/routes/BoardsPage.test.tsx
  - docs/features/mois-des-darons/custom-boards/spec/spec.md
  - docs/features/mois-des-darons/custom-boards/plan/plan.md
next:
  kind: validate
---

Measured on this slice: the whole `test:core` passed, 1583 tests, before the last change, which touches `heat-drawing.utils.ts` and its test. The component, atom and page tests it reaches passed after it. Mutation leaves no survivor on the changed pure files. No API or domain file changed, so `test:e2e` did not run. Site build 870.33 kB, 274.32 kB compressed, against 866.19 and 273.21 after slice 7, taken before that same last change.

Walked in the browser on 24 January, the author and a member at 375 by 667, an admin at 375 by 667 and 1280 by 720: propose, accept, change, propose again, a decision on a copy just replaced, refuse, look as somebody else, delete, and a proposal without network then `Réessayer`. An accept was also tapped with `scripts/phone.sh`, on an emulated phone of 375 by 812. No real phone was used.

A defect found on the way is fixed: in a tile of a phone with room for one row, a heat map wrote a name over the count of the names left out. It showed at 375 by 667 when a failure takes a line above a full board.

Known limit, outside the sizes the spec checks: at 375 by 560, a full board of three versions in `Ma version` clips the names of its bars. A touch opens its settings, where the preview is larger.

Also changed beyond the plan: the sentence of `board-version-decided` is now `Cette proposition a changé entre-temps.`, because the old one stood over a copy that does wait.

Seven delegated rows join the spec, from the heat map with room for one row to where a board is deleted.
