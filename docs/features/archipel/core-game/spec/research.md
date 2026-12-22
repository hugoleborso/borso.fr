# Research behind the Archipel spec

Read on 2026-12-19 by three research agents of the spec session. Every link below was opened by one of them. A claim with no link is labelled.

## What players reproach Colonist.io

- Dice fairness is the top theme of the visible reviews on [Trustpilot](https://www.trustpilot.com/review/colonist.io?page=2) and on the [App Store page](https://apps.apple.com/us/app/id6444831129).
- Bots: a review titled "bots cheating" on the [App Store page](https://apps.apple.com/us/app/id6444831129).
- Stability and disconnects are the most mentioned issue on [Gamebrain](https://gamebrain.co/game/colonist), which also reports full-screen ads, a broken rematch flow and mobile frame-rate complaints.
- Paid content: "Prices for the extra content are just outrageous" on [Trustpilot](https://www.trustpilot.com/review/colonist.io?page=2).
- Trading: Colonist listed its own trade problems (unclear give and receive, no visible responses) in its [trade post](https://blog.colonist.io/improving-the-colonist-trade-system).
- Not read: Reddit (blocked), Colonist's FAQ (needs JavaScript), its current prices.

## Rush

Colonist describes its rush mode as real time with the whole table playing at once, dice on a timer or on a unanimous vote, a pause only on a 7, a rotating right to move the blocker, and most games under 10 minutes ([Colonist Rush FAQ](https://blog.colonist.io/colonist-rush-faq/)). Its online default timer is unknown. The operator confirmed this is the mode he means.

## What can be reused from the genre

General information, not legal advice. The US Copyright Office says the idea of a game and the methods for playing it are not protected, while written rules and artwork can be ([copyright.gov](https://www.copyright.gov/register/tx-games.html), [Copyright Alliance](https://copyrightalliance.org/copyrightability-of-board-games/)). Archipel therefore reuses mechanics only, and uses its own name, art, card names, rule text and maps. Patents were not checked.

## Bots

- [`jvstokes/catan`](https://github.com/jvstokes/catan) is mainly a neural network for two-player games. Its C++ engine (`engine/catan.cpp`) also holds five scripted bots that share one value function with a weight vector per style (greedy, development rush, city, road). License MIT ([LICENSE](https://raw.githubusercontent.com/jvstokes/catan/HEAD/LICENSE)). Its bots never trade with players.
- [Catanatron](https://github.com/bcollazo/catanatron) (GPL-3.0, ideas only) reports this ladder in one-against-one play: depth-2 alpha-beta beats its value-function player, which beats greedy playouts, which beat plain MCTS, which barely beats weighted random ([leaderboard](https://docs.catanatron.com/advanced/making-catanatron-stronger.md)). Most rows rest on 15 to 25 games, so the order is weak evidence (inferred).
- [Deep Catan](https://www.lamsade.dauphine.fr/~cazenave/papers/DeepCatan.pdf) reports that plain MCTS with 10,000 simulations is still easy to beat, and that its agent refuses every player trade.
- No source read has a bot that trades with humans, plays 4 to 6 players with trades, or plays an expansion. Those parts are our own design.
- The latency of each bot level in TypeScript is unknown until measured.

## What the repository already has

`banana-rush` and `skull-king` push game state over an API Gateway WebSocket (`infra/cdk/src/constructs/web-socket-channel.ts`), write through the Hono HTTP API, store in Aurora DSQL with a revision per game, and seat anonymous players with a hashed token. A function is capped at 10 concurrent runs (`infra/cdk/src/constructs/lambda-api.ts`), and `docs/dantotsus/forty-requests-at-a-ten-seat-function.md` records what a burst costs. No app has bots or a server-driven clock: the round deadline of `banana-rush` is posted by the phones and checked by the server.
