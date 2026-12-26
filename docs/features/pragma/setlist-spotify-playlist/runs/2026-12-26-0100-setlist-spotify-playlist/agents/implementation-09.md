---
status: done
summary: The three failed rows of the visual validation are fixed, and its two unverifiable rows and five questions are dismissed with their reasons in commit 39e90c732.
artifacts:
  - apps/pragma/site/src/components/molecules/Menu.tsx
  - apps/pragma/site/src/components/organisms/BandSpotifyRow.tsx
  - apps/pragma/site/src/routes/setlists/SetlistEditorPage.tsx
next:
  kind: validate
---

# implementation-09

The three FAIL rows are fixed. No answer is needed from the operator.

## Fixed, measured in the browser on the dev server

- **D1.** The menu scrolls inside the height the screen leaves it. At 667 x 375, a touch swipe brings "Supprimer" to 332 of 375 px, and a tap on it opens the confirmation. At 375 x 553 the seven entries still fit without a scroll. The fix is in `Menu`, so every pragma menu has it.
- **T1.** The account name stays on one line and ends in an ellipsis. At 375 x 553, five names, from "Hugo B." to 264 letters, leave the row at 443 to 487 px, the tab bar at 496 and the document at 553 of 553. A phone does not show the hidden end of a long name.
- **I4.** The header names the concert or the practice once, in the back link. The line under the title keeps the song count and the duration, as the spec draws it. The repeated label was on `main` too.

`scripts/browser/screens.ts` prints `fits` on the four screens that must fit, for the Band tab and the exported setlist.

## Dismissed

The reasons are in the message of commit 39e90c732. The five questions are settled by the ratified spec or its plan. Rows 28 and 34 are held by `stack.test.ts`, `spotify-state.utils.test.ts` and `spotify.controller.test.ts`.

## Gates

- Tests on changed files: 23 files and 370 tests passed. Three tests are new, one per fix.
- `scripts/mutate-changed.sh` found no gated file to mutate.
- oxlint, oxfmt and `tsc` pass. The end-to-end tests did not run, because no file of `api/` or `domain/` changed.

## Not done

The four screenshots of the FAIL rows are still not published. Auto mode refused that to the validator, and this round did not try again.
