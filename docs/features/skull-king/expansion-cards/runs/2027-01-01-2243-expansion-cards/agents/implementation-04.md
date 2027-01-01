---
status: done
summary: A bonus tap writes its one card with the count the phone showed, and a refused one stays shown until the next tap, on whatever screen the player reached.
artifacts:
  - apps/skull-king/site/src/lib/bonus-count.core.ts
  - apps/skull-king/site/src/lib/game-edits.core.ts
  - apps/skull-king/site/src/lib/game-cache.core.ts
  - apps/skull-king/site/src/lib/game-scores.core.ts
  - apps/skull-king/site/src/lib/queries/game.queries.ts
  - apps/skull-king/site/src/lib/queries/game.queries.test.tsx
  - apps/skull-king/site/src/components/organisms/ScoringScreen.tsx
  - apps/skull-king/site/src/components/organisms/EntryCorrectionSheet.tsx
  - apps/skull-king/site/src/components/organisms/ScoresScreen.tsx
  - apps/skull-king/site/src/components/organisms/BiddingScreen.tsx
  - apps/skull-king/site/src/routes/RootPage.tsx
  - apps/skull-king/VOCABULARY.md
next:
  kind: validate
---

Two points differ from the plan, which is updated:

- The last refusal lives in the query cache, read by `useRoundRefusal`, and not
  in a hook that `ScoresScreen` hands to the sheet. A card tapped just before
  « Valider la manche » is refused after the results closed, and the plan's
  design dropped that refusal. The choice is a row under *Decided after the go*.
- `RootPage.test.tsx` said a failed correction left the scores silent once its
  sheet closed. The spec's fourth decision after the go says the opposite, so
  that test now expects the message until the next tap.

One defect found and fixed, older than this feature. After several quick taps,
the phone could keep one of its own answered edits for ever, over every later
count of the server. The query cache copies the edits it holds, and the phone
looked for the settled one by object identity. Each edit now carries its own id.
Seen on a local game, where a card stored as 2 stayed shown as 1 and every tap
on it was refused. The new test failed before the fix.

For slice 6: in a game with the expansion at 375x667, the correction sheet
scrolls by 14 px with five cards lit and no refusal (599 px shown of 613,
measured). Under a refusal its closing button is cut. This comes from the ten
cards of slice 1, and is not fixed here. The walk of slice 6 opens that sheet,
and should also open it with a refusal.

Checked: core tests of the changed files with the coverage threshold met, type
check, lint, and `pnpm screens` on the 28 existing bids, results, scores and
correction screens with no defect. On a local game with the expansion, a card
another phone had just changed was refused with its message on the results and in
the correction, the message stayed on the scores after the sheet closed, and the
7 read `−5` then `2×−5`. The other phone was a second request, not a second
browser.
