# Invariants of borso-fr, in `site/src/warp`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/borso-fr/`.

## Jump

- A plain left click on a link to another page of this site earns a jump.

Held by: `warp-navigation.core.test.ts` › warps a plain click on a link to another page of the site

- A click made with a modifier key is left to the browser.

Held by: `warp-navigation.core.test.ts` › leaves a modified click to the browser, which opens it elsewhere

- A click on a download is left to the browser.

Held by: `warp-navigation.core.test.ts` › leaves a download alone, because the page it was clicked from stays

- A click on a link that opens another tab is left to the browser.

Held by: `warp-navigation.core.test.ts` › leaves a link that opens another tab alone

- A click on a link to another site is left to the browser.

Held by: `warp-navigation.core.test.ts` › leaves another site alone

- A click on a link to a place on the page already open is left to the
  browser.

Held by: `warp-navigation.core.test.ts` › leaves a jump to an anchor on the page already open alone

- The jump keeps building after the browser is asked to leave, because the
  page stays on screen until the destination answers.

Held by: `warp-jump.core.test.ts` › keeps building past the end, because the page is still on screen
