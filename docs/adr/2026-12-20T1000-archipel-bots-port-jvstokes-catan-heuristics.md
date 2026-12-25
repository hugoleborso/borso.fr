# ADR-2026-12-20T1000: Archipel's four bot levels port the scripted heuristics of the MIT-licensed jvstokes/catan to TypeScript, with no trained model

- **Status:** accepted
- **Date:** 2026-12-20
- **Deciders:** hugoleborso
- **Tags:** archipel-core-game, bots, dependencies, licensing

## Context

Weak bots are one of the complaints the operator named about Colonist.io (`docs/features/archipel/core-game/spec/spec.md`, Why). Archipel needs bots at four levels, Débutant, Amateur, Confirmé and Expert, with three play styles. They fill solo games, take over a dropped seat, trade with humans, and play both modes and both expansions. The operator chose four levels without a trained model, and one scenario test per rule with no simulated-games gate in CI (spec Q.O.D., 2026-12-19). The research found no source with a bot that trades with humans, plays 4 to 6 seats with trades, or plays an expansion (`docs/features/archipel/core-game/spec/research.md`). Two sources hold reusable bot logic. `github.com/jvstokes/catan` holds scripted bots in C++ under MIT, and Catanatron holds a stronger ladder under GPL-3.0. The question is where the bots' heuristics come from.

## Criteria

| Criterion | Raised by | Weight | Why it matters | How it is measured |
|---|---|---|---|---|
| Does it change the app for its users | operator | high | A solo game and a taken-over seat play sensibly, and the four levels feel different | Decision fixtures per level ("a city beats a settlement here") pass, and a local tournament table is pasted in the pull request |
| No trained model | operator | high | The operator chose four levels without one (spec Q.O.D., 2026-12-19) | No model file, no training script, no inference dependency in `apps/archipel/` |
| A licence the app can honour | author | high | The site is public and its JavaScript is distributed to every browser | Licence read from the source repository, notice shipped with the port |
| A tested starting point | author | medium | Writing value functions from nothing means tuning every weight blind | A source whose weights and value function are readable and already play |

## Decision

**Port the scripted heuristics of `jvstokes/catan` to TypeScript, keep its licence notice, and build four levels on them without a trained model.** The source is `engine/catan.cpp`, read on 2026-12-20. Its `greedy_value` scores a position from victory points, production weighted per resource, distinct resources, reachable settlement spots, road length, knights and development cards held. Its `BotStyle` struct carries one weight vector per style, and `STYLES` holds five (`BOT_RANDOM`, `BOT_GREEDY`, `BOT_DEVRUSH`, `BOT_CITY`, `BOT_ROAD`). Its LICENSE is MIT, "Copyright (c) 2026 Jackson Stokes". Débutant plays random-weighted legal moves. Amateur is the greedy port. Confirmé adds a one-ply trade evaluation and a dice lookahead. Expert adds a depth-2 expectimax under a deadline, with its placement decided by plan prototype P2. Ideas only are taken from Catanatron, never its code, because it is GPL-3.0. This option alone gives readable, playing weights under a licence the app can honour, with no model.

## Consequences

- `+` Amateur starts from a value function and weights that already play, instead of blind tuning.
- `+` The three styles map onto existing weight vectors: builder on `BOT_CITY`, cautious on `BOT_ROAD` with a stricter trade filter, merchant on `BOT_GREEDY` with a higher trade eagerness (plan open question, default taken 2026-12-20).
- `+` No model, no training pipeline and no inference runtime enter the repository.
- `-` No CI test proves that a higher level beats a lower one. The operator chose scenario tests only, so the ladder rests on decision fixtures and on a local tournament the main session runs and pastes into the pull request. A change that weakens Expert passes CI. The plan records it as a known gap, accepted by the operator on 2026-12-19.
- `-` The source plays two players only: `greedy_value` sets the opponent as `op = 1 - p` and reads one opponent's spots. Archipel's 3 to 6 seats need that term generalized, which is our own design with no source to check against.
- `-` The source's bots never trade with players (`research.md`), and it has no rush mode and no expansion. Trading, rush timing, and the sea and cities heuristics are our own design.
- `~` The MIT notice must ship with the port. The ported files carry `SPDX-License-Identifier: MIT` and `SPDX-FileCopyrightText` lines, which `eslint-rules/no-comments.js` accepts, and the full licence text sits in `apps/archipel/CREDITS.md`.
- `~` The latency of each level in TypeScript is unknown until prototype P2 measures it.

## Amendment, 2026-12-23: what separates the levels

The first measured ladder showed Confirmé level with Amateur on the plain map and in rush, 50.3 % of 1000 and of 600 games. Two of its rules brought nothing, 47.7 % with the threat-aimed robber and 50.8 % with the refusal of trades that help the leader, so both are deleted. Confirmé now opens on a weighted harvest, plans one build two trades ahead and counts the points a move takes. Expert plans its opening and its first road, values commodities in hand, and searches its own turn only when a win is within reach.

Each cell is how often the higher level wins, four seats, two per level, on generated maps. One standard error is 1.6 points on the plain map, 2.0 in rush and 2.5 elsewhere.

| Mode | Games | Confirmé over Amateur | Expert over Confirmé |
|---|---|---|---|
| plain | 1000 | 56.4 % | 57.5 % |
| rush | 600 | 56.2 % | 56.2 % |
| sea | 400 | 55.3 % | 59.3 % |
| cities | 400 | 67.0 % | 62.0 % |
| sea and cities | 400 | 71.8 % | 60.3 % |

The target was 65 % on the plain map and 60 % elsewhere. Purchases, robber play, trades and random playouts were each tried on the plain map, and none moved the result further.

A bot then stopped trading with a partner its view says could win that turn, whatever the distance to the target (`canWinInATurn`). Over 200 games a cell the higher level still wins 53.5 to 66.5 % on plain, rush and cities and 57 to 75 % with the sea, no cell more than two standard errors under the table. Bots make 8 to 28 % fewer trades a game, and none of 3,000 games ended on the turn of a trade, where 121 did before.

## Amendment, 2026-12-24: an Amateur a casual player can beat and trade with

The operator lost clearly to Amateurs, which took none of their offers of two or three cards for one. Over the hands of 40 simulated games, an Amateur accepted 17.4 % of the three-for-one offers it could honour and 7.1 % of the two-for-one ones, one offer drawn per seat and position.

The cause was mostly the style margins. An extra card is worth 0.25 to the greedy value, and the margins are 0.25, 0.5 and 1.0, so two for one never passed on its own. The penalty of a hand over seven cards came next. The cap of four counted cards of a kind touched 17 % of the two-for-one offers. So an answer now counts 0.5 per extra card, at every level, and the greedy value itself is unchanged, so no bot hoards.

Amateur has its own rules since. It takes two cards or more for one unless that breaks a purchase it can make now other than a road or a ship, draws its corners among those of at least 65 % of the best harvest, blocks and steals without looking at the leader, and plays its second idea 30 % of the time. Confirmé and Expert keep the unweakened greedy move. In 25 games on each of plain, rush, sea and cities, with no Amateur at the table, every record is identical before and after, because bots only offer one for one.

In a cities game those purchases include a defender and a city wall.

An offer to an Amateur is accepted this often on the plain map, over 40 games. "Every offer" weighs each pair of cards, so large late hands count most.

| Offer | One per seat and position | Every offer | Partner could not win that turn |
|---|---|---|---|
| three for one | 81.9 % | 76.6 % | 94.7 % |
| two for one | 82.1 % | 76.9 % | 94.6 % |

Over 40 cities games, one offer per seat and position is accepted 87.3 % of the time at three for one and 87.5 % at two for one. Keeping the cards of a defender and a city wall costs about two points there. A seeded test in `bot-policy.core.test.ts` holds the floors of 80 % and 65 %, for partners who could not win that turn.

The Amateur of before wins this often against three new ones, where equal players win 25 %. One standard error is 1.6 points on the plain map, 2.9 in rush, 2.0 at sea and 1.4 in cities. The sea stays just under the 40 % aimed at.

| plain, 1000 games | rush, 300 | sea, 600 | cities, 1200 |
|---|---|---|---|
| 42.8 % | 45.0 % | 39.2 % | 42.3 % |

Confirmé over Amateur, two seats each, on the same maps before and after:

| Mode | Games | Before | After |
|---|---|---|---|
| plain | 400 | 62.5 % | 78.8 % |
| rush | 400 | 57.3 % | 77.5 % |
| sea | 200 | 54.0 % | 75.5 % |
| cities | 200 | 69.0 % | 81.5 % |

The rush and sea rows, and the two sentences below, were measured while an Amateur still kept its road cards.

Amateur still wins every game against Débutant, 1200 of 1200. Four Amateurs finish in 81.6 rolls against 81.7 before, over 200 games, and trade 6.4 times a game against 2.8.

## Alternatives considered

### Option A. Port jvstokes/catan's scripted heuristics, MIT (chosen)

- **Raised by:** author
- **Summary:** as in *Decision*. The spec's Architectural choices table names it, and the plan's bot rows build on it.
- **Strengths:**
  - A readable value function with five tuned weight vectors.
  - MIT, which asks only that the notice travel with the code.
- **Costs:**
  - A port of roughly the `greedy_value`, `spot_value` and `greedy_action` functions, generalized from two to six players.
  - Trading and expansions written by us.
- **Rationale:** it is the only option that meets the licence and no-model criteria while starting from weights that already play.

### Option B. A trained model (rejected)

- **Raised by:** operator
- **Summary:** a fifth, stronger level from a model trained by self-play, as the main part of `jvstokes/catan` does for two players.
- **Strengths:**
  - The strongest play the sources report.
- **Costs:**
  - A training pipeline, a model file and an inference runtime, none of which the repository has.
  - Training for 2 to 6 players with trades and expansions has no source to start from.
- **Rejection rationale:** it loses on the operator's no-model criterion.
- **Operator's answer:** "4, without a trained model" (spec Q.O.D. "How many bot levels?", where "5 with a trained model" was an option, 2026-12-19). The spec lists a trained-model bot as out of scope.

### Option C. Write heuristics from nothing (rejected)

- **Raised by:** author
- **Summary:** design Archipel's own value function and weights with no source.
- **Strengths:**
  - No licence notice, and a design fitted to 2 to 6 seats from the start.
- **Costs:**
  - Every weight tuned blind, with no CI tournament to tell whether a change helps.
- **Rejection rationale:** it loses on a tested starting point. If the port's two-player assumptions prove too deep to generalize, this option absorbs the work anyway.

### Option D. Depend on or port Catanatron, GPL-3.0 (rejected)

- **Raised by:** author
- **Summary:** use Catanatron's engine or port its players, the strongest ladder found in research.
- **Strengths:**
  - A depth-2 alpha-beta player that beats its value-function player in its own leaderboard, on weak evidence of 15 to 25 games a row (`research.md`).
- **Costs:**
  - GPL-3.0 copyleft. Code that reaches the browser, as Expert would if P2 puts it there, would bring the copyleft terms with it. This is general information, not legal advice.
  - An engine outside the TypeScript workspace, whose runtime was not checked in this session.
- **Rejection rationale:** it loses on the licence criterion. Its ideas, such as depth-2 search, are kept.

### Option E. One random-legal bot for every level (rejected)

- **Raised by:** author
- **Summary:** the do-nothing option. Every bot seat plays a random legal move. Solo games and takeovers still work.
- **Strengths:**
  - No port, no weights, no tuning.
- **Costs:**
  - Four levels with one behaviour, and bots weaker than the ones the operator complained about.
- **Rejection rationale:** it loses on the users criterion. It survives as Débutant.

## Scores

|             | Option A | Option B | Option C | Option D | Option E |
|---|---|---|---|---|---|
| Does it change the app for its users | ✓ four distinct levels | ✓ strongest play | ✓ four levels, untuned | ✓ strong play | ✗ one weak behaviour |
| No trained model | ✓ heuristics only | ✗ a model | ✓ heuristics only | ✓ search and heuristics | ✓ none |
| A licence the app can honour | ✓ MIT with notice | ✓ our own | ✓ our own | ✗ GPL-3.0 | ✓ our own |
| A tested starting point | ✓ playing weights | ✗ no 6-seat source | ✗ blind | ✓ a measured ladder | ✗ none needed, none had |

## Implementation pointers

- Spec: `docs/features/archipel/core-game/spec/spec.md` (Q.O.D. "How many bot levels?", "What proves the rules and bots?", Architectural choices, Out of scope)
- Plan: `docs/features/archipel/core-game/plan/plan.md` (rows "Q.O.D. bots, four levels", "Q.O.D. bots see what a human sees", "Q.O.D. bot styles", "Q.O.D. Expert placement", prototype P2, risk register row "No CI test proves a higher bot level beats a lower one", pre-flight gate 9)
- Source: `https://github.com/jvstokes/catan`, `engine/catan.cpp` (`BotStyle`, `STYLES`, `spot_value`, `greedy_value`, `greedy_action`) and its MIT `LICENSE`, both read 2026-12-20
- Commit: stamped by `/after-task-kaizen` on merge
- Files: `apps/archipel/api/src/bots/greedy-value.core.ts`, `apps/archipel/api/src/bots/bot-styles.core.ts`, `apps/archipel/api/src/bots/bot-policy.core.ts`, `apps/archipel/api/scripts/bot-tournament.ts`, `apps/archipel/CREDITS.md`
- Related ADRs: ADR-2026-12-20T0957 (bots read a seat view of the logged state), ADR-2026-12-20T0958 (a bot's move falls due and a client wakes the server)
