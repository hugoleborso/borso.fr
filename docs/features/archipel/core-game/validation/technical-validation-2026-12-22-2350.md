# Technical validation — Friends play Archipel, an original island-settling board game, on their phones

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: [`../plan/plan.md`](../plan/plan.md)
- Branch: claude/festive-knuth-c5cowa
- Base: 007170adc49265d78e1e305bd55a59e68f3552e4
- Run at: 2026-12-23T00:08:21+00:00
- Round: 1
- Reviewed: 375780eef0553be9ade833bf6d7d9ae151ff0a22
- Touched workspaces: `@borso-app/archipel`

No blocking defect. One non-blocking finding asks for a concurrent test of the table entry, whose rule a probe showed to hold.

The review covers `git diff <base> HEAD -- apps/archipel docs/features/archipel`, as the brief asks, because the range also crosses merges of `main`. The base is the SHA the previous report reviewed, so categories A and D cover what changed since it, not the whole spec: the entry of a phone at the table, the clock, the board that is no longer redrawn, the room for the brass disc, the shake of a refusal, and the four decisions added to the spec.

3 use cases routed to /visual-validation; out of scope for this report. They are the look of the brass disc at the edge of the frame, the visible replay of the shake, and the speed of a late board on a slow phone.

Paths are under `apps/archipel/` unless they start elsewhere. The one probe file was deleted before this report.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Plan, WebSocket messages | "`$connect` only checks the code and the token. It writes nothing" | api/src/realtime/socket.service.ts:22 | `const subject = await findSocketSubject(route.joinCode, route.token);` then `return { statusCode: subject === null ? REFUSED : ACCEPTED };` | PASS |
| A02 | Plan, WebSocket messages | "On `open`, the phone sends its one frame" | site/src/lib/live-game.hook.ts:87 | `opened.send(buildTableEntryFrame(code, token));` inside the `open` listener | PASS |
| A03 | Plan, WebSocket messages | "The `$default` route writes the connection, ends the seat's absence and pushes `presence` to the whole table" | api/src/realtime/realtime.service.ts:115-119, socket.service.ts:36 | `didRememberConnection(executor, connection)`, `lockSeat`, `closeAbsences`, then `if (hasEntered) await broadcastPresence(subject.code);`. `infra/cdk/src/constructs/web-socket-channel.ts` wires `defaultRouteOptions: { integration }` | PASS |
| A04 | Plan, WebSocket messages | "the first message it receives confirms the entry, and it then refetches the game" | site/src/lib/live-game.hook.ts:95-98 | `if (!hasEntered) { hasEntered = true; clearTimeout(entryTimer); refetch(); }` | PASS |
| A05 | Plan, WebSocket messages | "With no message within `ENTRY_TIMEOUT_MILLISECONDS` it closes the socket and reconnects" | site/src/lib/live-game.hook.ts:89 | `opened.close();` in the entry timer. The `close` listener schedules `open()` | PASS |
| A06 | Result, WebSocket push | The socket function may push who is connected | cdk/lib/stack.ts:123 | `channel.grantManageConnections(channel.handler);`. The construct already gives that function the callback URL | PASS |
| A07 | Q.O.D. dropped player | A connection the gateway reports gone opens the absence, and the table learns it | api/src/realtime/realtime.service.ts:152-156 | `return delivery.isGone ? await leaveConnection(...) : null;` then `if (emptiedGame !== null) await broadcastPresence(emptiedGame);`. It ends, because each pass closes the rows it found gone | PASS |
| A08 | Q.O.D. colony beside a knight | "Nobody builds a colony on a corner a knight holds, whoever owns the knight" | domain/rules/placement.core.ts:27 | `if (findBuilding(state, vertex) !== null \|\| isDefenderOn(state, vertex)) return 'spot-taken';` | PASS |
| A09 | Q.O.D. board opening | "Whole, with room for a piece on any corner and every number, port and control in sight" | site/src/components/organisms/board-opening.core.ts:115, site/src/lib/board/figure-atlas.core.ts:213-216 | `const opened = frameOpening(layout, viewport);`, on bounds that now also hold `...CORNER_SPRITES.flatMap(boxChosenDisc),` | PASS |
| A10 | Q.O.D. build tile | "Also when the board has no spot for it, to build as to plan" | site/src/lib/build-choices.core.ts:104, site/src/lib/planned-builds.core.ts:152 | To build, `BUILD_ACTIONS[choice].some((type) => legalTypes.has(type))`. To plan, `listPlanActions(view, plans, choice).length > 0` | PASS |
| A11 | Q.O.D. sent answer | "The button of the sent answer keeps a gold ring, and the offer stays answerable" | site/src/components/organisms/GameDock.tsx:129, :140, domain/rules/trade.core.ts:149 | `{ 'ring-gold ring-4': sent.hasAccepted }`, `{ 'ring-gold ring-4': sent.hasRefused }`. An answer replaces the seat's earlier one: `open.answers.filter((entry) => entry.seat !== seat)` | PASS |
| A12 | Result, rush | "Dice roll on a clock the host sets (30 s by default)" | site/src/lib/countdown.hook.ts:15 | `const nextTick = useLastTick() + TICK_MILLISECONDS;` so a new delay starts at its whole length | PASS |
| A13 | Q.O.D. plan defaults | "a refused action shows a shake and an icon on the spot" | site/src/components/organisms/BoardStage.tsx:85 | `selectReplayedShake(refusal)` swaps two class names, so each refusal shakes and the board is no longer mounted again. `useRefusedSend` numbers refusals one by one, so the parity always changes | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on every changed `.ts` and `.tsx` file of the app | exit 0, no output | PASS |
| B02 | Assertions limited to `as const` and `as unknown`, no `any` | `grep -nP '\bany\b'` and a grep for other `as` forms on the same files | only prose, `expect.any(Number)` and test titles | PASS |
| B03 | Standards checklist: a definition in `VOCABULARY.md` and a rule in `INVARIANTS.md` are still true, and each named test asserts its rule | "Table entry" and the seven changed rules of `api/src/realtime/INVARIANTS.md` read against the code and the bodies of their tests | each rule matches the code, and each named test asserts it. See D01 to D07 | PASS |
| B04 | Standards checklist, the other `reviewer` bullets | the changed source read against them, within the limit stated in Notes | no finding. The entry frame is parsed with Zod and its type is `z.infer<typeof tableEntrySchema>` | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/archipel | `pnpm --filter @borso-app/archipel exec vitest run --project core --changed 007170adc49265d78e1e305bd55a59e68f3552e4 --coverage --reporter=verbose` | 0. 74 files, 967 tests, 100% coverage | PASS |
| C02 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run test:e2e --changed 007170adc49265d78e1e305bd55a59e68f3552e4 --reporter=verbose` | 0. 10 files, 137 tests, `socket.service.test.ts` and `main.websocket.test.ts` included | PASS |
| C03 | @borso-app/archipel | `scripts/mutate-changed.sh 007170adc49265d78e1e305bd55a59e68f3552e4 apps/archipel` | 0. 22 files, 1302 mutants, score 100, no survivor | PASS |
| C04 | @borso-app/archipel | `pnpm --filter @borso-app/archipel exec vitest run --project core`, because a merge of `main` moved `vite` in the lockfile | 0. 294 files, 3000 tests | PASS |
| C05 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run typecheck` | 0 | PASS |
| C06 | @borso-app/archipel | every `*.utils.ts` has a sibling `*.utils.test.ts` | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | A handshake writes and pushes nothing | `it('accepts a handshake without writing or pushing anything, …')` at api/src/realtime/socket.service.test.ts:116; `expect(posted).toStrictEqual([]);` :127 | PASS |
| D02 | An entry registers the phone and tells the whole table | `it('registers a connection when its phone enters, …')` at socket.service.test.ts:130; `.connectedSeats).toStrictEqual([0, 1]);` :138, for host and guest | PASS |
| D03 | An entry sent twice counts once | `it('enters once when the phone sends its entry twice')` at socket.service.test.ts:142; `expect(posted).toStrictEqual([]);` :151 | PASS |
| D04 | A malformed frame or an unknown game writes nothing | `it('writes nothing for a malformed frame or an entry to a game that does not exist')` at socket.service.test.ts:154; `expect(await listConnections(hosted.code)).toStrictEqual([]);` :158 | PASS |
| D05 | A connection that never entered closes in silence | `it('writes and pushes nothing when a connection that never entered closes')` at socket.service.test.ts:162; `expect(await listAbsences(hosted.code)).toStrictEqual([]);` :169 | PASS |
| D06 | An entry handled after its socket closed leaves the seat absent | `it('marks a seat absent for the table when its entry lands after its socket closed')` at socket.service.test.ts:173; `absences: [{ seat: 1 }],` :186 | PASS |
| D07 | A phone the gateway reports gone is shown absent to the others | `it('closes a connection the gateway reports gone and opens the absence of its seat')` at socket.service.test.ts:303; `absences: [{ seat: 1 }],` :316 | PASS |
| D08 | The phone enters once its socket is open | `it('enters the table once its socket is open, and not before')` at site/src/lib/live-game.hook.test.tsx:201; `{ kind: 'enter', code: CODE, token: TOKEN },` :206 | PASS |
| D09 | The client refetches the state when its entry is confirmed | `it('refetches the game once, on the first message that confirms the entry')` at live-game.hook.test.tsx:210; :216 and :218 | PASS |
| D10 | An entry nothing confirms closes the socket, so it reconnects | `it('closes a socket whose entry nothing confirms, so it reconnects')` at live-game.hook.test.tsx:221; `expect(latestSocket().closeCount).toBe(1);` :227. A confirmed one stays open, :230 | PASS |
| D11 | Both functions may post to connections, in prod and in a preview | `'lets the role of the %s manage connections'` at cdk/test/stack.test.ts:196; `Roles: [{ Ref: Match.stringLikeRegexp(role) }],` :201 | PASS |
| D12 | No colony on a corner a knight holds, whoever owns it | `'keeps every seat from building a settlement on the vertex a defender holds: seat %i'` at domain/cities/defender.core.test.ts:99; `expect(refusalOf(guarded, 0, build)).toBe('spot-taken');` :106 | PASS |
| D13 | The board opens with every number and port in sight | `it('shows every tile, number and port whole and clear, with no piece')` at site/src/components/organisms/opened-boards.test.ts:102; `listFaults(scene, frame))).toEqual([]);` :105 | PASS |
| D14 | The board opens with room for a piece on any corner, its chosen disc included | `it('cuts no piece and no brass disc under a chosen one, wherever it may stand')` at opened-boards.test.ts:127; `expect(Math.max(...spills)).toBeLessThan(ROUNDING);` :134 | PASS |
| D15 | A tile is off to plan when the board has no spot | `it('plans no settlement with no free corner in reach, …')` at site/src/lib/planned-builds.core.test.ts:354; `expect(canPlanBuild(FRESH, [], 'settlement')).toBe(false);` :355. The tile at GameBottomRow.test.tsx:148 | PASS |
| D16 | A tile is off to build when no such action is legal | `it('offers the purchases the server lists, with what is left')` at site/src/lib/build-choices.core.test.ts:50; `['settlement', 'action.place-settlement', false],` | PASS |
| D17 | The sent answer keeps a gold ring | `'marks the button of the sent %s'` at site/src/components/organisms/GameDock.test.tsx:170; `expect(sent.parentElement?.className).toContain('ring-gold');` :177 | PASS |
| D18 | The offer stays answerable | `it('records the answer of a recipient, replacing an earlier one')` at domain/rules/trade.core.test.ts:241 | PASS |
| D19 | The rush clock starts at its setting | `'starts a new delay at its whole length, %s ms after a tick'` at site/src/lib/countdown.hook.test.tsx:88; `expect(readClock()).toBe('0:30');` :94 | PASS |
| D20 | The clock costs the board nothing | `it('is nothing when only the time moves, for a player as for a spectator')` at site/src/components/organisms/board-work.test.tsx:109; `expect(work).toEqual(NO_WORK);` :118 | PASS |
| D21 | A refusal keeps the zoom, and each one shakes | `it('keeps the board, its zoom and its place through two refusals')` at site/src/components/organisms/BoardStage.test.tsx:158; `expect(findBoard()).toBe(board);` :168 and `.not.toBe(first);` :169 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `didEnterConnection` → `didRememberConnection` (api/src/realtime/realtime.repository.ts:36) | Check-then-write: one connection registered once | No read comes first. The primary key `connectionId: text('connection_id').primaryKey()` holds it, through `.onConflictDoNothing()` and its `RETURNING` | PASS |
| E02 | The same write | Concurrent proof | The only test of the rule, socket.service.test.ts:142, sends the second entry after the first has ended. A change that read before writing would register once there and push `presence` once per entry under eight overlapping ones. A probe sent eight entries at once for one connection: one row, one push. So the code is right and only the test is missing. Fix size: one test | FAIL (non-blocking) |
| E03 | `closeAbsences` in `didEnterConnection`, beside `leaveConnection` (api/src/realtime/realtime.service.ts:44, :118) | Check-then-write: a disconnect that overlaps a return | Both lock the seat row first, `lockSeat(executor, …)` at :50 and :118. Overlap test at socket.service.test.ts:371, which now enters by frame | PASS |
| E04 | `leaveConnection` from `deliver` (realtime.service.ts:152) | Two pushes that find the same phone gone | One conditional `UPDATE … WHERE disconnected_at IS NULL … RETURNING` in `closeConnection` decides, and the loser gets `null` | PASS |
| E05 | Module-level state in the changed API files | Per-process state | `const acceptedSockets = new Map<string, WebSocket>();` at api/src/main.dev.ts:26 is the local server only. The deployed functions add none | PASS |

## Blocking findings

None.

## Non-blocking findings

- E02 — no test sends the same table entry several times at once. A probe shows the rule holds today.

## Notes

- Limit of B04: files were read through their diff, and whole for the realtime service and repository, the socket hook, `BoardStage`, `TargetButton` and `RunningClock`. Unchanged parts of the other files were not read again. Only the two clock blueprints were printed and compared.
- Limit of C04: the lockfile change comes from `main`, so the core tests of the other apps that use `vite` were not run here.
- That API Gateway behaves as the local server now does was not observed in this review. It rests on the AWS pages quoted in `docs/knowledge/a-websocket-connection-is-not-writable-inside-connect.md`.
- The spec is silent on the clock showing 0:00 up to half a second before the deadline. The commit that introduced it says so.

## Verdict: PASS
