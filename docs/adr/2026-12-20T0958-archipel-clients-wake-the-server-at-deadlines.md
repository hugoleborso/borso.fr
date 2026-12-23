# ADR-2026-12-20T0958: Archipel clients wake the server at each deadline, the server alone decides, and a game with no human connected freezes

- **Status:** accepted
- **Date:** 2026-12-20
- **Deciders:** hugoleborso
- **Tags:** archipel-core-game, realtime, lambda

## Context

Archipel has work that falls due at a moment, not on a player's tap. The rush clock rolls the dice at its deadline. A bot's move is due after its think time. An absent human's seat goes to a bot after a grace delay, and an open rush offer expires at the next roll (`docs/features/archipel/core-game/spec/spec.md`, Q.O.D. and "Rules the plan had to settle"). The repository runs its games on Lambda behind an HTTP API, with a push-only API Gateway WebSocket and Aurora DSQL (`infra/cdk/src/constructs/lambda-api.ts`, `infra/cdk/src/constructs/web-socket-channel.ts`). Nothing in the repository runs on its own clock today: banana-rush's round deadline is posted by the phones and checked by the server (`docs/features/archipel/core-game/spec/research.md`). Each function is capped at 10 concurrent runs (`DEFAULT_RESERVED_CONCURRENCY` in `lambda-api.ts`), and `docs/dantotsus/forty-requests-at-a-ten-seat-function.md` measured what a client burst against that cap costs. CLAUDE.md forbids a recurring job or polling loop the operator did not ask for. The question is what makes due work happen.

## Criteria

| Criterion | Raised by | Weight | Why it matters | How it is measured |
|---|---|---|---|---|
| Does it change the app for its users | operator | high | A game never stalls on an absent human, and dice roll on the rush clock (spec input metrics) | A back-e2e test disconnects a seat, calls `advance` after the grace delay, and finds a bot record |
| Idle cost | operator | high | The operator ruled out an always-on server as too expensive (spec Q.O.D., 2026-12-19) | Resources that run or bill while no game is played, read from the CDK stack |
| No recurring job the operator did not ask for | author | high | A CLAUDE.md hard rule | No scheduler, cron or timer resource in `apps/archipel/cdk/` |
| Stays under 10 concurrent runs | author | high | A burst of wakes throttles every request of the app, the dantotsu's failure | CloudWatch `Throttles` stays 0 while six clients and three bots act at once (plan prototype P3) |
| A stall is detected | author | medium | Without a scheduler, due work nobody triggers is invisible to the server | `StalledGameError` reaches Sentry from the server on a late request and from the browser on a failed wake |

## Decision

**Clients wake the server at deadlines, and the server alone decides.** Each connected browser knows the next deadline from its seat view. When it passes, one designated waker, the lowest connected human seat, calls `POST /api/games/:code/advance`. The other browsers wait a stagger and cancel when the pushed revision shows the work was done. The server reads the clock itself, selects the due work with a pure `selectDueWork(state, connectedSeats, now)`, applies it as clock records in the log of ADR-2026-12-20T0957, and ignores any claim from the browser about time. `advance` is idempotent, so a repeated call appends nothing. When no human is connected, nobody wakes the server and the game freezes. The first `GET` or `resume` after a human returns applies every due record in order, bounded by `MAXIMUM_DUE_RECORDS_PER_REQUEST`. This option alone keeps idle cost at zero without a scheduler.

## Consequences

- `+` A game costs nothing while nobody plays it, and the stack adds no always-on resource.
- `+` The server stays the only authority on time and on what is due, so a browser cannot roll early or skip a bot.
- `+` One designated waker and staggered fallbacks keep each deadline to one request in the common case.
- `-` A stall nobody wakes is invisible to the server, because no process looks at the game between requests. The browser therefore reports a wake that failed, and the server raises `StalledGameError` on the first late request. A game whose only waker silently dies stays stalled until another client's fallback fires.
- `-` Lambda stays capped at 10 concurrent runs, shared by every action, wake and bot decision of every game. A bot decision that runs long holds a run, so the Expert placement waits for prototype P2.
- `-` Timing depends on the browser's clock and on when a locked phone's `$disconnect` arrives, which is unknown until measured. Takeover can start late.
- `~` A game with only bots and no human never advances. Solo games advance while their one human is connected, and freeze when that human leaves.
- `~` A new endpoint, `advance`, joins the API, and the site gains a deadline hook built on a clock read through an external store, because the repository bans `useEffect`.

## Alternatives considered

### Option A. Clients wake the server, the server decides (chosen)

- **Raised by:** operator
- **Summary:** as in *Decision*. The spec's Q.O.D. row "Where do the clock and the bots run?" lists "Repository base, clients wake the server".
- **Strengths:**
  - Zero idle cost.
  - No scheduler and no recurring job.
  - Reuses the HTTP, WebSocket and DSQL base of banana-rush and skull-king.
- **Costs:**
  - A designated-waker protocol in the site and a stall report from the browser.
  - A freeze when every human is gone, accepted as an edge case in the spec.
- **Rationale:** it is the only option that meets idle cost and the no-recurring-job rule together, and the operator chose it.

### Option B. An always-on game server (rejected)

- **Raised by:** operator
- **Summary:** a long-running process, for example a container, holds each live game in memory, runs the clocks and the bots, and pushes state.
- **Strengths:**
  - Deadlines fire on time with no client involved.
  - A game with no human still advances.
- **Costs:**
  - It bills every hour whether or not a game is played. Its monthly price was not looked up in this session (unknown).
  - A new runtime beside Lambda, with its own deploy and monitoring.
- **Rejection rationale:** it loses on idle cost.
- **Operator's answer:** "Repository base. An always-on server is too expensive" (spec Q.O.D., 2026-12-19).

### Option C. EventBridge Scheduler or a per-game timer (rejected)

- **Raised by:** author
- **Summary:** each deadline creates a one-time schedule that invokes the API when it falls due, so the server wakes itself.
- **Strengths:**
  - Deadlines fire with no client connected.
  - No always-on process.
- **Costs:**
  - A schedule per deadline, created and deleted on many actions of a rush game. Its price at that volume was not looked up (unknown).
  - A scheduled job the operator did not ask for, which CLAUDE.md forbids.
  - Its invocations share the 10 concurrent runs with players, with no client to stagger them.
- **Rejection rationale:** it loses on the no-recurring-job rule. If the operator asks for games that advance with nobody connected, this is the option to reopen.

### Option D. No deadlines, the game waits for humans (rejected)

- **Raised by:** operator
- **Summary:** the do-nothing option. Nothing falls due. A dropped seat waits for its player, bots move only when a human acts, and rush has no clock, only the "done" vote.
- **Strengths:**
  - No wake protocol at all.
- **Costs:**
  - A locked phone stalls the table, the first complaint the operator named about Colonist.io.
  - Rush loses its clock, which the operator set at 30 s by default.
- **Rejection rationale:** it loses on the users criterion.
- **Operator's answer:** "A bot takes over after a grace delay and hands the seat back" (spec Q.O.D. "A player drops mid-game", where "wait forever" was an option, 2026-12-19).

## Scores

|             | Option A | Option B | Option C | Option D |
|---|---|---|---|---|
| Does it change the app for its users | ✓ takeover and clock work while a human is connected | ✓ always on time | ✓ always on time | ✗ a locked phone stalls the table |
| Idle cost | ✓ nothing runs | ✗ bills every hour | ✓ pay per schedule | ✓ nothing runs |
| No recurring job the operator did not ask for | ✓ none | ✓ none, but a server | ✗ a scheduler | ✓ none |
| Stays under 10 concurrent runs | ✓ one waker per deadline | ✓ off Lambda | ✗ schedules fire unstaggered | ✓ no extra requests |
| A stall is detected | ✓ server and browser report it | ✓ the server sees it | ✓ the schedule fires | ✗ a stall is the normal state |

## Implementation pointers

- Spec: `docs/features/archipel/core-game/spec/spec.md` (Q.O.D. "Where do the clock and the bots run?", "A player drops mid-game", edge case "Every human is disconnected", Production strategy `StalledGameError`)
- Plan: `docs/features/archipel/core-game/plan/plan.md` (rows "Q.O.D. where clock and bots run", "Edge case, everyone disconnected", "Production strategy, `StalledGameError`", prototypes P2 and P3, risk register rows on wake bursts and invisible stalls)
- Commit: stamped by `/after-task-kaizen` on merge
- Files: `apps/archipel/api/src/play/due-work.core.ts`, `apps/archipel/site/src/lib/deadline-wake.hook.ts`, `apps/archipel/site/src/lib/designated-waker.core.ts`, `infra/cdk/src/constructs/lambda-api.ts` (`DEFAULT_RESERVED_CONCURRENCY`), `eslint-rules/no-request-fan-out-in-site.js`
- Related ADRs: ADR-2026-12-20T0957 (the log the clock records are appended to), ADR-2026-12-20T1000 (the bots whose moves fall due)
