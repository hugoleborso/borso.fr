# Invariants of borso-fr, in `site/src/warp`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/borso-fr/`.

## Jump

- Only a plain left click on a link to another page of this site, opening in
  this tab, earns a jump. Every other click is left to the browser.

Held by: `warp-navigation.core.test.ts` › warps a plain click on a link to another page of the site

- The jump keeps building after the browser is asked to leave, because the
  page stays on screen until the destination answers.

Held by: `warp-jump.core.test.ts` › keeps building past the end, because the page is still on screen
