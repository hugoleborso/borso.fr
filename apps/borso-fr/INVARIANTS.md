# Invariants of borso-fr, in `./`

The rules the terms of [the vocabulary](./VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/borso-fr/`.

## Entry point

- Escape closes the open menu, except while a dialog is open, which takes
  Escape first.

Held by: `site/src/home-menu.core.test.ts` › leaves Escape to the dialog while the dialog is open
