# Invariants of pragma, in `site/src/routes/band`

The rules the terms of [the vocabulary](../../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/pragma/`.

## Band tab

- Tasks opens on the signed-in member's own tasks.

Held by: `TasksPage.test.tsx` › opens on the signed-in member tasks only

- New task is the one primary action of the tasks page.

Held by: `TasksPage.test.tsx` › carries New task as its one primary action and no quick add field

- The band links stay on the tab, under the menu of band pages.

Held by: `BandPage.test.tsx` › keeps the band links under the menu
