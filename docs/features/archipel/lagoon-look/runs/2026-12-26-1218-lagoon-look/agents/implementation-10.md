---
status: done
summary: The trade panel now closes, trades with the bank at its rate and sends the offer by itself, and « Finir le tour » is gone from the screen while a draft is open.
artifacts:
  - apps/archipel/site/src/components/organisms/TradeActions.tsx
  - apps/archipel/site/src/components/organisms/TradeTray.tsx
  - apps/archipel/site/src/components/organisms/GameDock.tsx
  - apps/archipel/site/src/components/organisms/GameActionRow.tsx
  - apps/archipel/site/src/lib/game-hand.core.ts
  - apps/archipel/site/src/lib/trade-desk.hook.ts
  - apps/archipel/VOCABULARY.md
---

A player can no longer lose an offer by ending the turn on a draft. The panel holds close, the bank with its rate and « Proposer ». Under it, the row of actions keeps its height and holds the log button alone.

Measured on this tree:

- 885 changed core tests pass, with the coverage gate at 100 %. 155 browser tests pass. The mutation run left no survivor (388 killed). The site builds. No api/ or domain/ file changed, so no e2e test was run.
- A solo game was played in English at 375x667 to the first own turn. A card was lifted, the main action was absent, the offer was sent from the panel, and « End turn » came back with the sent offer. The page did not scroll. The draft was also seen at 1280x720.
- Mocked scenes were looked at at 375, 360, 320, 1024 and 1280 px wide, and at 667x375: a draft, a bank trade, a cities draft, a received offer, a counter-offer, an own offer, a refusal, a rush draft and six seats. Not every scene was opened at every size.

What the player sees change:

- Both lines show every card, as in the mockup. A press on an empty card of « Tu donnes » gives one, when the hand holds it. A press on a given card takes one back, as before.
- The lines are written « Tu donnes » and « Tu reçois », on received and sent offers too. The arrows and the dashed slot are gone.
- The bank button writes the rate of the one card given before the trade is whole, and is off until then. It has a bank icon, from Lucide, which the app already ships.
- A counter-offer reads « Contre-offre » and has no bank.
- Close is pale and no longer red, because red marks a destructive action.

Choices the plan did not make:

- The panel stands under the menu, the clock and the dice. The mockup covers them, but a running clock and the menu stay reachable (behaviours 13 and 17).
- The log button stays in the row during a draft, because a refused action shows its sentence there (behaviour 13). The mockup draws an empty row.
- In a cities game on a phone the label stands over its eight cards, so the cards stay wide enough to press.
- On a sideways phone the actions stand beside the cards. Under them, they left the window in a cities game. A browser test now holds the panel whole and above the hand at 667x375 and 320x568 too.
- « Finir le tour » also goes when a draft starts under a purchase waiting for its confirmation.
- The test of the hidden end of turn is in `table-feel.test.tsx`, which mounts `GameScreen` with a real game, and not in `GameScreen.test.tsx`.

What the next slices find:

- `GameScreen.tsx` is at 298 lines of the 300 the lint allows.
- `docs/features/archipel/lagoon-look/spec` has no mockup of the trade panel at 1280 px. It keeps its place at the bottom of the board there.
