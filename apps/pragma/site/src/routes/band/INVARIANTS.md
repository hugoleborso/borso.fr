# Invariants of pragma, in `site/src/routes/band`

The rules the terms of [the vocabulary](../../../../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/pragma/`.

## Band tab

- Tasks opens on the signed-in member's own tasks.

Held by: `site/src/routes/band/TasksPage.test.tsx` › opens on the signed-in member tasks only

- New task is the one primary action of the tasks page.

Held by: `site/src/routes/band/TasksPage.test.tsx` › carries New task as its one primary action and no quick add field

- The band links stay on the tab, under the menu of band pages.

Held by: `site/src/routes/band/BandPage.test.tsx` › keeps the band links under the menu
