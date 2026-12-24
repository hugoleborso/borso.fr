---
status: done
summary: Members list the boards they may see, create one by its name and open them from the ranking or the countdown, over a seed that holds a board in every state.
artifacts:
  - apps/mois-des-darons/site/src/routes/BoardsPage.tsx
  - apps/mois-des-darons/site/src/components/organisms/BoardList.tsx
  - apps/mois-des-darons/site/src/components/organisms/board-list.core.ts
  - apps/mois-des-darons/site/src/components/organisms/CreateBoardForm.tsx
  - apps/mois-des-darons/site/src/lib/queries/boards.queries.ts
  - apps/mois-des-darons/site/src/lib/navigation.core.ts
  - apps/mois-des-darons/api/src/__test/test-seed-boards.core.ts
  - docs/features/mois-des-darons/custom-boards/spec/spec.md
---

Measured on this slice: `test:core --changed` 206 tests passed, `test:e2e --changed` 202 passed. Opened in the browser at 375 by 667 and 1280 by 720, in December and on 24 January, as an admin and as members. With the fifth tab the page is no wider than the screen at 375, 360 and 320 px.

What the next slices build on:

- A tap on a board opens `?ecran=tableaux&tableau=<id>` over the list, and shows its name and author alone. Slice 3 puts the board there, in `BoardsPage.tsx`.
- `PageHeader` with an `author` is the compact header of a board. A name of 40 characters takes two lines at 375 px, about 80 px high, more than the 56 px the plan counts.
- `selectListedFace` says which version a row shows. Opening a board on the same one keeps the name the reader touched.
- `Place` already holds `boardVersion` and `componentId`. Nothing reads them yet.
- The seed gives Grand Daron a draft, Moustache and Pantoufle a published board, Pantoufle a newer draft, Barbecue one that waits and Tondeuse a refused one. Between them they hold the nine types.
- With no board to read, the list shows `Aucun tableau` and its `Créer` button, as the empty task lists do, and no first row.

Three delegated rows join the spec: the version a row shows, the order after the waiting boards and the shape of the drawing. The rows on naming a board at `Créer` and on the countdown were challenged and kept.

`scripts/dev-server.sh` could not serve this checkout's API, because servers of a deleted worktree hold the ports. The screens were checked on an API and a site started on other ports, now stopped. The older servers still run.
