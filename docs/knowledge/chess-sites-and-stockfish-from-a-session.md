---
summary: 'Chess.com blocks a cloud session after a burst of archive reads, on the monthly games only, and says so in the body; stop there. Lichess answers 404 to curl on games and 200 to a browser user agent. The vendored Stockfish throws in Node from inside the app, whose package is an ES module.'
triggers:
  commands:
    - 'lichess\.org/api'
    - 'api\.chess\.com'
    - 'node\s+\S*stockfish\S*\.js'
  output:
    - 'Archive crawl was too heavy for this API'
---

# Chess sites and Stockfish from a cloud session

Met on PR #552, measured again on 2026-12-22 by its sweep.

## Chess.com

| Request, with curl's own user agent | Answer |
| --- | --- |
| `/pub/player/<name>/stats`, `/games/archives` | 200, with `access-control-allow-origin: *` |
| `/pub/player/<name>/games/<year>/<month>` | 403, « Archive crawl was too heavy for this API » |

The session had sent 13 fast requests that night, and the refusal still held
hours later. A 200 on the player says nothing about the games. The refusal is a
deliberate limit, so do not look for a way around it: use recorded shapes, and
say the live import stays unchecked. A browser user agent from curl gets 403 on
every route, from an anti-bot page.

## Lichess

`/api/games/user/<name>` answers 404 « Not found » to curl's default user agent
and 200 to a browser's. `/api/user/<name>` answers 200 to both. Read that 404 as
a refused client, not as an unknown player.

## Stockfish in Node

`node apps/borsouvertures/site/public/stockfish/<file>.js` throws `require is
not defined in ES module scope`, because the app's `package.json` sets
`"type": "module"`. Copy the script and its `.wasm` to a scratch folder outside
the repository and run it there.
