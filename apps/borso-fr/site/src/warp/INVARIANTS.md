# Invariants of borso-fr, in `site/src/warp`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/borso-fr/`.

## Jump

- Only a plain left click on a link to another page of this site, opening in
  this tab, earns a jump. Every other click is left to the browser.

Held by: `site/src/warp/warp-navigation.core.test.ts` › warps a plain click on a link to another page of the site
Held by: `site/src/warp/warp-navigation.core.test.ts` › leaves a modified click to the browser, which opens it elsewhere
Held by: `site/src/warp/warp-navigation.core.test.ts` › leaves a download alone, because the page it was clicked from stays
Held by: `site/src/warp/warp-navigation.core.test.ts` › leaves a link that opens another tab alone
Held by: `site/src/warp/warp-navigation.core.test.ts` › leaves another site alone
Held by: `site/src/warp/warp-navigation.core.test.ts` › leaves a jump to an anchor on the page already open alone

- The jump keeps building after the browser is asked to leave, because the
  page stays on screen until the destination answers.

Held by: `site/src/warp/warp-jump.core.test.ts` › keeps building past the end, because the page is still on screen
