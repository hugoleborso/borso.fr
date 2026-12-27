# What the operator asked and corrected around PR #616

Restated in engineering words, with no quote, because the repository is public. One transcript read, the one of the session that shipped the pull request. Times are UTC.

## The ask

- 2026-12-26 10:38: after a real game on an iPhone, the gameplay is right and the look is not. The home logo is the wrong one. Corners, panels and the background are ugly. The board leans too much, its digits are cut, its ports and banners are ugly. A trade was lost because the button that ends the turn sat outside the trade panel. The building buttons take room for nothing. The bot icon is ugly. Some moments say nothing of what happens.
- He asked for several design systems, shown as mockups.

## Corrections of the mockups

- 10:57: the proposed looks ignored that the board is drawn in 3D, and the drawn boards were ugly. A look has to start from what the game already draws.
- 11:10: the lagoon look is chosen, without its typeface.
- 11:11: his comments on the mockup page had not been read. He had to say so in the chat.
- 11:11 to 11:21: the waves have to be better, then to move slowly, then he asked whether they would stutter in the real game.
- 11:14 to 11:27: the board closer, what stands on the tiles smaller, the probability dots of the 6 and the 8 narrower.
- 11:21 to 11:45: typefaces were settled one role at a time, over seven messages.
- 11:51: the ports are too big.
- 12:07: the go, with two additions: the log names the players, and the home logo is redrawn large with the tiles of the game.

## Corrections of the way of working

- 2026-12-26 23:24: he asked why the implementation runs the tests again at each step. A slow test and a repeated run are both waste.
- 2026-12-27 01:14: he called it a big problem. The flow does too much, and the tests must become much faster. PR #607 came from it, merged on his order at 01:46.
- 03:39: his order to open the pull request and merge once it is right.
- 05:37: a warning about bringing the branch up to date with `main`.
- 09:04: he asked for the merge again, more than five hours after the first order.

## Facts only that session holds

- Between 03:38 and 09:45 the branch went through several rounds of technical and visual validation. `ls docs/features/archipel/lagoon-look/validation` lists them. Most visual findings were contacts between long names and counts on short screens.
- Resolving the merge of PR #615 by hand made the absence panel scroll by 20 px at 375 x 540 after a failed return. The review of the merge found it.
- A push failed because about ten browsers left open by validators starved the bot tests, which timed out at 60 s.
- Four browser tests passed in the sandbox and failed in CI, because the runner rounds letters to whole pixels. `apps/archipel/browser/table-stage.test-utils.ts` now asks for the same letters in both.
- Three mutants survived in CI after the local run was green, two in `sea-shore.hook.ts` and one in `absence-panel.hook.ts`.
- The film of the preview took many tries. `agent-browser record` made the game ignore presses. In six new games without recording, each first press was answered. Playwright's `recordVideo` left no file. Frames taken with `Page.startScreencast` gave the film.
- The first run of `scripts/iphone.sh` with a tap stopped in the calibration of the simulator, before the game. Two others passed on the same steps.
- On a phone held sideways, the picture of the iPhone simulator looked like a cut board, and an agent called it a defect. Measured in production at 667 x 375 with real touch events, a swipe on the sea beside the board brings the action bar into view, and a swipe on the board does not. `docs/standards/05-frontend-architecture.md` asks that every part can be reached there, so it conforms.
