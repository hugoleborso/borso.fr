# Invariants of borso-fr, in `./`

The rules the terms of [the vocabulary](./VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/borso-fr/`.

## Entry point

- Escape closes the open menu.

Held by: `site/src/home-menu.core.test.ts` › closes an open menu on Escape

- While a dialog is open, Escape goes to the dialog and the menu stays open.

Held by: `site/src/home-menu.core.test.ts` › leaves Escape to the dialog while the dialog is open
