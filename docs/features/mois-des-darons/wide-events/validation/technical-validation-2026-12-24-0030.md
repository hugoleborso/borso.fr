# Technical validation — Mois des darons tells each request in one line

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (the brief passes `none`)
- Branch: claude/serene-ptolemy-trx06m
- Base: 307fedff716951d38906babf047c75afacaa7d0d
- Run at: 2026-12-24T00:22:28Z
- Round: 1
- Reviewed: c039cf1e8230c1fdd65048f2e3e6521ee55805de
- Touched workspaces: @borso-app/mois-des-darons, and the merge of 1be5e8881 in @borso-app/archipel

0 use cases routed to /visual-validation; the spec puts screens out of scope. Files are taken from the diff. `packages/shared` was read only where mois-des-darons calls it.

Paths without a prefix are under `apps/mois-des-darons/api/src/`. "Probe" means a temporary back-e2e test run on the reviewed commit against the local Postgres, then deleted. Its output is quoted.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 1 | Every service adds its business fields | `grep addWideEventFields` finds a call in each `*.service.ts` | `addWideEventFields({ 'team.member_count': rows.length });` members/members.service.ts:82 | PASS |
| A02 | Behaviour 1 | The id of the task touched is there before the first check that can refuse | tasks/tasks.service.ts:52-53 | `assertCompetitionIsOpen(reading.now);` comes before `addWideEventFields({ 'task.id': taskId, 'task.limit': limit });`. Probe: `PATCH /api/tasks/:id/limit` by an admin on 1 February answers 409, and the event holds `"refusal.reason":"competition-over"` and no `task.id`. The vote on the same task at the same time does carry it | FAIL (blocking) |
| A03 | Behaviour 1 | Same, for the vote, the success, the member and the grant | tasks/votes.service.ts:23, successes/successes.service.ts:69 and 104, members/members.service.ts:98, members/member-password.service.ts:10, oauth/oauth.service.ts:140 | `addWideEventFields({ 'success.id': successId });` then `assertCompetitionIsOpen(reading.now);` | PASS |
| A04 | Behaviour 2 | A read adds how many rows it returned | tasks/tasks.service.ts:18, successes/successes.service.ts:58, standings/standings.service.ts:37, members/members.service.ts:82, oauth/oauth.service.ts:135, tasks/task-tool.service.ts:26 | `'task.returned': listed.length` | PASS |
| A05 | Behaviour 2 | Same, for the paged assistant read `list_successes` | successes/successes.service.ts:122-124 | `return projectFeedForTool(await listSuccesses(reading), page);` adds nothing. Probe: 2 successes stored, `list_successes` with `count: 1` returns 1, and the event says `"success.listed":2` with no count of what was returned. `listTasksForTool` does add `task.returned` | FAIL (blocking) |
| A06 | Behaviour 3 | A refused request carries `refusal.reason`, and `unexplained` when the answer names none | helpers/observability/wide-event.core.ts, `selectRefusalReason` and `buildReturnedFields` | `return isUnexplained ? { [REFUSAL_REASON_FIELD]: UNEXPLAINED_REFUSAL } : {};` | PASS |
| A07 | Behaviour 4 | A failed request carries class, code and frames, never the message | packages/shared/observability/thrown-value.core.ts, `buildFailureFields` | `...(code === undefined ? {} : { 'error.code': code }),` and no message field | PASS |
| A08 | Behaviour 4 | A failed query carries its statement, never its parameters | mcp/mcp-server.adapter.ts:43-47, notifications/notifications.service.ts:145-150 | `'mcp.thrown_codes'` and `'mcp.thrown_stacks'` are added, `failure.failedQuery` is dropped. Probe: `list_tasks` with the vote table missing gives `"mcp.thrown_types":["Error"],"mcp.thrown_codes":["42P01"]` and no statement. `alertAdmins` drops it too, where the base logged the redacted statement in `push.alert_failure_message` | FAIL (blocking) |
| A09 | Behaviour 4 | Sentry receives the same redaction | helpers/observability/error-reporting.adapter.ts:58, packages/shared/observability/failed-query.core.ts `redactErrorEvent` | `beforeSend: redactErrorEvent` rewrites a failed query, and `if (description === null) return sent;` sends any other error with its message. The sentence can mean failed queries only, or every failure | UNVERIFIABLE |
| A10 | Behaviour 5 | A failure Better Auth catches itself is on the event | accounts/account-handling.adapter.ts:55 | `recordFailure: addWideEventFields,`. The e2e run shows a taken pseudo as `"account_handling.failure_codes":["23505"]` with its statement and no value | PASS |
| A11 | Behaviour 6 | Each query, parameter read and photo check adds its count, duration and failures | database/client.ts:91-95, helpers/secrets/parameter-store.adapter.ts:21, photos/s3-photo-store.adapter.ts:60 | `async (call) => await measureOutboundCall(DATABASE_DEPENDENCY, call),` | PASS |
| A12 | Behaviour 6 | Each query inside a transaction counts | packages/shared/persistence/database/conflict-abort.core.ts, `measuringCallsOf` | `await measure(async () => await target.begin(...transaction))`. A vote runs three statements in its transaction and adds 1 to `database.calls`. Duration and failure are right. The shared test `measures a transaction whole` shows it is deliberate | FAIL (non-blocking) |
| A13 | Behaviour 6 | Each push delivery adds its count, its duration and its failures | notifications/notifications.service.ts:100-116 | `measureOutboundCall('push_service', …)` wraps the `Promise.all` of every device, and `deliverWebPush` answers an outcome instead of throwing. Probe: 3 devices, each answered 500, gives `"push_service.calls":1,"push_service.failures":0` beside `"push.recipient_count":3,"push.delivered_count":0` | FAIL (blocking) |
| A14 | Behaviour 7 | No field holds the value of a vote | mcp/mcp-server.adapter.ts:46, tasks/tasks-tools.controller.ts:46 and 55 | `'mcp.thrown_stacks': listKnownTexts(failure.stack)`. `refuse_task` and `vote_on_task` share a route so that no log tells them apart, and the frame does. Probe, two tasks titled `Dup`, both calls refused as `task-title-ambiguous`: `refuse_task` logs `at Object.run (…/tasks-tools.controller.ts:55:37)`, `vote_on_task` logs `…:46:7`, each beside `member.id`. The admin then repeats the vote by id while it is still open, and the first event says which way it goes. It also breaks `tasks/INVARIANTS.md`, "no log line an amount or a refusal" | FAIL (blocking) |
| A15 | Behaviour 7 | No field holds a pseudo, a password, a title, a written reason, a photo key, a push address or a token | every `addWideEventFields` call of the app, read one by one | Ids, counts, booleans and enumerated words only, such as `'account_attempt.scope': budget.scope` | PASS |
| A16 | Behaviour 7 | The event says a vote was cast and how many there were before it | tasks/votes.service.ts:28 and 38 | `addWideEventFields({ 'vote.count_before': votes.length });` and `recordProductEvent({ event: 'vote_cast' });` | PASS |
| A17 | Behaviour 8 | No answer of the API changes | packages/shared/account-handling/account-handling.core.ts, `onAPIError: { throw: true }` | Probe: `POST /oauth/token` with the client table missing answers `500 {"error":"unexpected-failure"}`. With that option removed it answers `500` with an empty body. The status is the same | FAIL (non-blocking) |
| A18 | Decision | The observability files are the ones of Archipel, with the app's own name | helpers/observability/wide-event.core.ts | `const SERVICE_NAME = 'mois-des-darons-api';` | PASS |
| A19 | Out of scope | One site line changes, a lint reason | site/src/components/organisms/DayCalendar.tsx:109 | `-- the one list of the calendar, the successes of the shown day` | PASS |

### The merge in Archipel (1be5e8881, parents 8c19dcf09 and 307fedff7, merge base a4751597a)

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A20 | Brief | SheetPanel keeps both sides | apps/archipel/site/src/components/atoms/SheetPanel.tsx, GameScreen.tsx | main's `lg:max-w-lg` centring is carried by the branch's `sm:mx-auto sm:w-full sm:max-w-(--sheet-width,28rem)`, with `[--sheet-width:32rem]` on the game screen, the same 32rem | PASS |
| A21 | Brief | GameScreen keeps both sides | organisms/GameScreen.tsx | `lg:max-w-none lg:flex-row-reverse [--sheet-width:32rem]`. The only difference with main is the variable | PASS |
| A22 | Brief | LogSheet and LogView keep both sides | organisms/LogSheet.tsx, organisms/LogView.tsx | main's split and `pinned` line, plus the branch's scroll reason on the `<ol>`, which moved with the list | PASS |
| A23 | Brief | LogLine keeps both sides | molecules/LogLine.tsx | main wrapped a log line from `lg`. The branch wraps it at every width: `flex min-w-0 flex-wrap`, and gains `min-w-0 flex-wrap` outside the bar | PASS |
| A24 | Brief | DockButtons keeps both sides | organisms/DockButtons.tsx | main's extracted component with the branch's `size="round"` on its three buttons | PASS |
| A25 | Brief | TradeTray keeps both sides | organisms/TradeTray.tsx | main's `listTrayCards(received, offered)` shows every commodity, with the branch's `shadow-tile` and `rowWrap`. main's wrapping of a row being drafted is replaced by the branch's single shrinking row, see Notes | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <changed files of mois-des-darons>` | exit 0, nothing printed | PASS |
| B02 | Types compile | `pnpm --filter @borso-app/mois-des-darons run typecheck` | exit 0 | PASS |
| B03 | No `any`, assertions limited to `as const` and `as unknown` | `grep -nP` on the changed files | Only `expect.any(…)`, `import * as Sentry` and prose match | PASS |
| B04 | "`reviewer` checks that no wide-event field can identify a person or open a door" | each field read | No name, token or address. The vote value is row A14 | PASS |
| B05 | Standards checklist, every other bullet | changed source files read against each `reviewer` bullet | No other finding | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/mois-des-darons | `pnpm --filter @borso-app/mois-des-darons run test:core --changed 307fedff716951d38906babf047c75afacaa7d0d --coverage --reporter=verbose` | 0. 10 files, 127 tests, coverage 100 % | PASS |
| C02 | @borso-app/mois-des-darons | `pnpm --filter @borso-app/mois-des-darons run test:e2e --changed 307fedff716951d38906babf047c75afacaa7d0d --reporter=verbose` | 0. 25 files, 187 tests, votes, successes, tasks, notifications and wide-event.middleware included | PASS |
| C03 | @borso-app/mois-des-darons | `scripts/mutate-changed.sh 307fedff716951d38906babf047c75afacaa7d0d apps/mois-des-darons` | 0. 341 mutants, 0 survived, 4 timed out | PASS |
| C04 | @borso-app/archipel | `pnpm exec vitest run` on wide-table, GameDock, GameScreen, TradeTray, board-work, trade-draft.core and wide-table.hook | 0. 7 files, 102 tests | PASS |
| C05 | @borso-app/mois-des-darons | A sibling test for each `*.utils.ts` | The diff changes none | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Every service adds its fields, the id before the first refusal | None found. No test of the app asserts `task.id`, `success.id`, `team.changed_member_id` or `assistant.grant_id` on an event, which is how A02 passed | FAIL (blocking) |
| D02 | A read adds how many rows it returned | None found. No test asserts `task.listed`, `task.returned`, `success.listed`, `standings.*`, `team.member_count` or `assistant.grants_listed` | FAIL (blocking) |
| D03 | A refusal carries its reason | `records a refusal as refused, with no error fields` at helpers/observability/wide-event.middleware.test.ts:69, asserting `'refusal.reason': 'row-not-found'` at :80 | PASS |
| D04 | `unexplained` when the answer names none | `calls a refusal whose answer gives no reason unexplained, a malformed body included` at wide-event.middleware.test.ts:85, asserting `'refusal.reason': 'unexplained'` at :105 | PASS |
| D05 | A failure carries class, code and frames, never its message | `names an error after its class and keeps its stack frames, never its message` at packages/shared/observability/thrown-value.core.test.ts:28, and `records the error that became a 500` at wide-event.core.test.ts:120 with a `toStrictEqual` that has no message | PASS |
| D06 | A failed query carries its statement and no parameter | `carries the statement of a failed query, and none of its values` at thrown-value.core.test.ts:110. The assistant path is A08 | PASS |
| D07 | Sentry gets a failed query redacted | `describe('redactErrorEvent')` in packages/shared/observability/failed-query.core.test.ts, and `beforeSend: fresh.redactErrorEvent` in helpers/observability/error-reporting.adapter.test.ts | PASS |
| D08 | A failure Better Auth catches is recorded | `records a failure logged %s by its statement, code and frames, with no value` in packages/shared/account-handling/account-handling.core.test.ts, asserting `toHaveBeenCalledExactlyOnceWith(RECORDED_INSERT)` | PASS |
| D09 | A query adds count, duration and failures | `adds the count, the time and the failures of each call to the event` at wide-event.adapter.test.ts:198, asserting `'database.calls': 2` and `'database.failures': 1` at :213, and `measures a statement once it is awaited` in conflict-abort.core.test.ts | PASS |
| D10 | A parameter read does | `answers nothing for an answer that holds no parameter` at helpers/secrets/parameter-store.adapter.test.ts, asserting `'parameter_store.calls': 1` at :74 | PASS |
| D11 | A photo check does | `counts the check of a photo on the wide event, without the key` at photos/s3-photo-store.adapter.test.ts, asserting `'photo_store.calls': 1` at :98 | PASS |
| D12 | Each push delivery does | Only the deadline is tested, notifications.controller.test.ts:172. The test at :122 has two devices answered 410 and 500 and never reads `push_service.calls` or `.failures` | FAIL (blocking) |
| D13 | No vote value on the event, from the site | `shows no amount, refusal, count or voter in any answer but the own vote, and no log says how one voted` at tasks/votes.controller.test.ts:138, asserting `not.toMatch(/"points"\|refusal/u)` at :148 | PASS |
| D14 | No vote value on the event, from an assistant | `no log says how one voted` at mcp/mcp.controller.test.ts:242 covers two votes that succeed. No test covers a refused one, which is A14 | FAIL (blocking) |
| D15 | No pseudo, password, title, push address, written reason or photo key | accounts.controller.test.ts:88 `not.toMatch(/sentinelle/iu)`, members.controller.test.ts:139 `not.toContain(first)`, notifications.controller.test.ts:136 `not.toMatch(/-phone\|Trier le garage/u)`, successes.controller.test.ts:263 `not.toContain(REASON)`, s3-photo-store.adapter.test.ts:99 `not.toContain(OBJECT_KEY)` | PASS |
| D16 | The count of votes before | None found for `vote.count_before` | FAIL (non-blocking) |
| D17 | No answer changes | The existing e2e tests of each controller pass, and the diff changes no assertion of theirs on an answer. The empty 500 body of A17 had none | PASS |

## E. Scale

The diff adds no write and no write condition. These are the existing writes of the files it touches.

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `castVote` → `upsertVote` (tasks/votes.service.ts:25-37) | Check-then-write on the votes already cast | The task row is locked first, `.for('update')` at votes.repository.ts:36, and the vote's key is `(task_id, admin_id)`. Concurrent test at votes.controller.test.ts:168 | PASS |
| E02 | `declareSuccess` → `insertSuccess` (successes/successes.service.ts) | Check-then-write on the limit | Each declaration first writes the same `member_task` row, `onConflictDoUpdate` on `(task_id, member_id)`. Concurrent tests at successes.controller.test.ts:150 and :164 | PASS |
| E03 | `refuseSuccess` → `didRefuseSuccess` | Two admins refuse at once | One conditional update, `isNull(successTable.refusedAt)` with `returning`. The test at successes.controller.test.ts:293 is sequential, and the diff does not touch this rule | PASS |
| E04 | `changeGoal` → `didSaveMissingGoal` | Two first goals at once | One conditional update, `isNull(authUserTable.goalPoints)`. Concurrent test at me/me.controller.test.ts:89 | PASS |
| E05 | `changeTaskLimit`, `proposeTask`, `changeAdminRight`, `givePassword`, `disconnectAssistant` | Decision read earlier | None depends on a count or a maximum. The first admin comes from the configuration, and the actor from the session | PASS |
| E06 | `spendAccountAttempt` | Rate limit across instances | One `onConflictDoUpdate` in accounts/accounts.repository.ts:34 returns the count, which the event now records | PASS |
| E07 | `isColdStart` and the event scope (helpers/observability/wide-event.adapter.ts) | Per-process state | A cold start is a fact of one instance, and the scope is an `AsyncLocalStorage` per request | PASS |

## Blocking findings

- A02 — changing the limit of a task after the end is refused with no `task.id` on the event. Move the call above `assertCompetitionIsOpen` in tasks/tasks.service.ts. Fix size: one line.
- A05 — `list_successes` by an assistant logs the total, not what it returned. Fix size: one file.
- A08 — an assistant call or a push alert that dies on a query logs no statement. Add `listKnownTexts(failure.failedQuery)` at both places. Fix size: two call sites.
- A13 — three failed pushes read as one call and no failure. Measure each device, and count an outcome that is not `delivered` as a failure. Fix size: one file.
- A14 — the stack of a refused assistant vote tells a refusal from points. Leaving stacks out for named refusals does not cover a query that fails after the vote. Giving both tools one shared `run` line, or dropping the frame of the tool, does. Fix size: one file.
- D01, D02 — no test reads a business field, an id or a row count from an event.
- D12 — no test reads the push figures when devices fail.
- D14 — no test compares the events of `refuse_task` and `vote_on_task` when the call is refused.

## Non-blocking findings

- A12 — a transaction counts as one database call whatever it runs. The shared code does it on purpose, so the spec sentence is what to correct.
- A17 — a Better Auth endpoint that crashes now answers a JSON body where it answered an empty one, same status. Behaviour 8 should name it.
- D16 — `vote.count_before` has no test.

## Notes

- A09 is UNVERIFIABLE because "the same redaction" has two readings. Should Sentry also lose the message of an error that is not a failed query? The shared test `sends every other event as it is` says no. I found no message of this app that quotes a member, so this names no failing case.
- `requireAdmin` refuses before the service runs, so a member who tries `PUT /api/tasks/:id/vote` gets a 403 event with `member.id` and no `task.id`. I read behaviour 1 as a rule on services, as the standard does. Should the id be there too?
- An assistant call that crashes keeps `"outcome":"success"` with status 200, and only `mcp.tool_outcomes` says `failed`. Is that enough for whoever searches failures by `outcome`?
- `photo_store.failures` counts a photo nobody uploaded as a failure, since S3 answers it with an error. Is it meant?
- A14 was observed on the source files. In the deployed bundle the frame differs by line or column. That is inferred, I did not build the bundle.
- `recordProductEvent` and Better Auth warnings such as `Invalid password` still print a line of their own beside the event. Both predate this branch, and neither holds private data.
- TradeTray (A25): with eight cards to ask for at 375 px, each card is about 34 px wide, where main kept at least 32 px and wrapped. With eight kinds given plus the drop slot, a card is about 29 px. Both are computed from the classes, not measured in a browser. `/visual-validation` can measure it.

## Verdict: FAIL
