# Invariants of borso-fr, in `./`

The rules the terms of [the vocabulary](./VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/borso-fr/`.

## Entry point

- Escape closes the open menu, except while a dialog is open, which takes
  Escape first.

Held by: `site/src/home-menu.core.test.ts` › closes an open menu on Escape
Held by: `site/src/home-menu.core.test.ts` › leaves Escape to the dialog while the dialog is open
