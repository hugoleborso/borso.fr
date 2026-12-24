# Technical validation — Mois des darons tells each request in one line

- Spec: [`../spec/spec.md`](../spec/spec.md), and for Pragma [`screens-fit`](../../../pragma/screens-fit/spec/spec.md) behaviour 49 and [`giveaway-winners`](../../../pragma/giveaway-winners/spec/spec.md) behaviour 7
- Plan: none (the brief passes `none`)
- Branch: claude/serene-ptolemy-trx06m
- Base: c039cf1e8230c1fdd65048f2e3e6521ee55805de
- Run at: 2026-12-24T00:35:57Z
- Round: 2
- Reviewed: fa6c975a4f748f60c215fcf5355290bbe8eb81b8
- Touched workspaces: @borso-app/mois-des-darons, @borso-app/pragma

Scope. `c039cf1e8..fa6c975a4` in the two apps, commits `cf2d37d5a` and `fa6a62532`. The previous reports are `technical-validation-2026-12-24-0030.md` here, and the one of the same name in `docs/features/pragma/screens-fit/validation/`, whose rows are prefixed "Pragma".

1 use case routed to /visual-validation; out of scope for this report. It is the new clip of the "Relié à" rows on a low screen (`StageItemCard.tsx:63`).

`api/` paths are under `apps/mois-des-darons/api/src/`, `site/` paths under `apps/pragma/site/src/`. "Probe" means a temporary test or page, run on the reviewed commit and deleted. The browser probe bundled the real `second-touch.adapter.ts` with the installed OrbitControls, in Chrome, driven by real mouse, pen and touch input. It is not the whole app.

## Round-1 findings

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A02, no `task.id` when the limit is refused | `fa6a62532` api/tasks/tasks.service.ts:52-53: `addWideEventFields({ 'task.id': taskId, 'task.limit': limit });` now comes before `assertCompetitionIsOpen`. The proposal does the same at :32-33 | PASS |
| R02 | A05, `list_successes` does not say what it returned | `fa6a62532` api/successes/successes.service.ts:124: `addWideEventFields({ 'success.returned': feed.successes.length });` | PASS |
| R03 | A08, no statement for a failed query of an assistant call or an alert | `fa6a62532` api/mcp/mcp-server.adapter.ts:46 `'mcp.thrown_failed_queries': listKnownTexts(failure.failedQuery)` and api/notifications/notifications.service.ts:149 `'push.alert_failure_queries'`. Tests at mcp-server.adapter.test.ts:154 and notifications.controller.test.ts:154, each also asserting that no value shows | PASS |
| R04 | A09, two readings of the redaction | `fa6a62532`: the spec now says "Sentry receives a failed query with the same redaction", which is what `redactErrorEvent` does | PASS |
| R05 | A12, a transaction counts once | `fa6a62532`: the spec now says "Each query or whole transaction" | PASS |
| R06 | A13, failed pushes read as one call and no failure | `fa6a62532` api/notifications/notifications.service.ts:110-113, one `measureOutboundCall` per device with `({ delivery }) => delivery !== 'delivered'` | PASS |
| R07 | A14, the stack tells a refusal from points | `fa6a62532` api/tasks/tasks-tools.controller.ts:45 and :54, both tools run the one closure of `runVoteTool`. See A01 | PASS |
| R08 | A17, the body of a Better Auth crash | `fa6a62532`: behaviour 8 names it. It matches what round 1 measured | PASS |
| R09 | D01, no test of an id on a refusal | `names the task, the success, the member or the grant it was about, once the month is over`, api/wide-event-fields.test.ts:53, `toMatchObject({ 'success.id': UNKNOWN_ID, ...over })` and five others | PASS |
| R10 | D02, no test of a row count | `says how many rows the site was given` :87 and `says how many rows the assistant was given, apart from how many were read` :103, `{ 'success.listed': 2, 'success.returned': 1 }` | PASS |
| R11 | D12, no test of the push figures | api/notifications/notifications.controller.test.ts:135-136, `"push_service.calls":2` and `"push_service.failures":2` | PASS |
| R12 | D14, no test of a refused assistant vote | `logs the same event whether the assistant gave points or a refusal`, api/mcp/mcp.controller.test.ts:276, `expect(refused).toEqual(points)` at :292. It fails when each tool gets its own `run` line back (red probe) | PASS |
| R13 | D16, `vote.count_before` has no test | `counts the votes there were before it`, api/wide-event-fields.test.ts:117 | PASS |
| R14 | Pragma A01, a second touch that ends late still clicks | `cf2d37d5a` site/lib/second-touch.adapter.ts:23-32, 41. The filter follows a press to its click. Measured in Chrome: pressed about 430 ms after leaving and held 150, or 480 and held 200, the button behind hears nothing, with a mouse, a pen and a touch. The next touch is heard | PASS |
| R15 | Pragma A02, the stage keeps turning after Escape during a drag | `cf2d37d5a` site/lib/second-touch.adapter.ts:28: `if (!isPressAbsorbed \|\| isKeyPress) return;`. Measured in Chrome: camera at (-2.752, 2.018, 3.788) at the release, and the same after the pointer moves on, with a mouse and a pen | PASS |
| R16 | Pragma A03, the buttons come back on when the tab is reopened | `cf2d37d5a` site/lib/queries/concert-draw.queries.ts:18: `useIsMutating({ mutationKey: concertRegistrationKeys.all }) > 0`. Test ConcertRegistrationsCard.test.tsx:421. The missing alert of the same row is A04 | PASS |
| R17 | Pragma A04, the back gesture | `cf2d37d5a`: the spec now says "after leaving by a button or Escape" | PASS |
| R18 | Pragma D02, no test across the ends of the half second | `keeps the end of a touch begun in time from the page, and lets the next one through` site/lib/second-touch.adapter.test.ts:64, and `lets a touch begun before it end on the page` :83, `expect(readHeard()).toEqual(REST_OF_PRESS)` | PASS |
| R19 | Pragma D04, no test that a draw holds the removals | `waits for the answer to a draw before it takes a removal or another draw`, ConcertRegistrationsCard.test.tsx:409 | PASS |
| R20 | Pragma B04, dismissed: the second read shows an earlier removal whose answer was lost, and a test holds it | The claim holds. Without the `invalidateQueries` of `onSuccess`, `reads the list again after a removal, so an earlier one whose answer was lost shows` fails and the other 22 pass (red probe) | PASS |
| R21 | Pragma B05, wrong blueprint marker | `cf2d37d5a`: `// @FollowsBlueprint injected-browser-api`, and the window now arrives as a parameter, as that blueprint asks | PASS |

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 7 | No field of the event tells a points vote from a refusal | api/tasks/task-tool.service.ts:40-45, api/tasks/tasks-tools.controller.ts:45, 54 | `await castVoteForTool(input.task, readVote(input), reading)` is one line for both. Probe: the whole events of the two votes were compared, without the request id, the task id and the durations. They are equal in four cases: from an assistant and from the site, each accepted and failing on the insert. The failed statement is the same text, `values ($1, $2, $3, $4, $5)`, with `points` a parameter even when null. Outside the event the only line is `{"event":"vote_cast"}`. The named refusal is held by R12 | PASS |
| A02 | Behaviour 6 | Each push delivery adds its count, duration and failures, at the deadline too | api/notifications/notifications.service.ts:78-92, 107-116 | `async () => await sendWithinDeadline(deliverTo(device))`. The timers start together, so the total wait stays 5 s. Probe with real timers: three hung devices give a 201 in 5014 ms with `calls 3, failures 3`. One hung device of three gives `calls 3, failures 1` in 5010 ms | PASS |
| A03 | Pragma 49 | A touch that begins in the half second never reaches the page, and nothing after it is lost | site/lib/second-touch.adapter.ts:18-42 | Measured with a mouse, a pen and a touch: a press at 650 ms goes through whole. A drag in the half second, which ends in no click, does not swallow the next press, `if (isHalfSecondOver) { absorption.abort(); return; }` | PASS |
| A04 | Winners 7 | "A removal without an answer says, beside the search, that it is not confirmed" | site/components/organisms/ConcertRegistrationsCard.tsx, `remove.isError` | The error lives in the mounted tab. Failing case, measured with a probe: remove Léa, leave the tab and come back, then the server answers 500. Léa is listed again and no alert shows. This is the rest of round-1 row A03, with its severity. Nothing is lost, and the list shown is the server's. Introduced: this branch; Fix size: one file | FAIL (non-blocking) |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <the 21 changed files>` | exit 0, nothing printed | PASS |
| B02 | Only `as const` and `as unknown`, no `any` | `grep -nP` on the same files | Matches are test titles, `expect.any(String)` and the text `'any'` | PASS |
| B03 | Types | `pnpm run typecheck` in both apps | exit 0 twice | PASS |
| B04 | "no wide-event field can identify a person or open a door" | the four new fields read | `success.returned` is a count. The two query fields hold a statement and no value, and the ids were there already | PASS |
| B05 | Standards checklist, every other bullet | changed source files read against each `reviewer` bullet | No finding | PASS |

## C. Tests pass

Only the test files the diff touches, as the brief asks, so without coverage.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/mois-des-darons | `pnpm run test:core wide-event.adapter mcp-server.adapter --reporter=verbose` | 0. 2 files, 21 tests | PASS |
| C02 | @borso-app/mois-des-darons | `pnpm run test:e2e wide-event-fields mcp.controller notifications.controller votes.controller --reporter=verbose` | 0. 4 files, 43 tests | PASS |
| C03 | @borso-app/mois-des-darons | `scripts/mutate-changed.sh c039cf1e8230c1fdd65048f2e3e6521ee55805de apps/mois-des-darons` | 0. 57 mutants, 0 survived, 4 timed out | PASS |
| C04 | @borso-app/pragma | `pnpm run test:core src/lib/second-touch.adapter.test.ts stage-full-screen.hook ConcertRegistrationsCard StageItemCard --reporter=verbose` | 0. 4 files, 41 tests | PASS |
| C05 | @borso-app/pragma | `scripts/mutate-changed.sh c039cf1e8230c1fdd65048f2e3e6521ee55805de apps/pragma/site/src` | 0. 65 mutants, 0 survived | PASS |
| C06 | @borso-app/pragma | e2e | not run: no api/ or domain/ file changed | PASS |
| C07 | both | A sibling test for each `*.utils.ts` | The diff changes none | PASS |

## D. Test coverage of spec

The rows that were open are R09 to R13, R18 and R19. The fixes add one behaviour of their own.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | An answer that says it failed counts as a failure and is still answered | `counts an answer that says it failed as a failure, and still answers it`, api/helpers/observability/wide-event.adapter.test.ts:219, `{ 'push_service.calls': 3, 'push_service.failures': 1 }` | PASS |
| D02 | A push that never answers counts as a failure, and the proposal is answered | `answers the proposal when a push service never does`, api/notifications/notifications.controller.test.ts, `expect(lines).toContain('"push_service.failures":1')` at :175. It has one device. Several are proved by the probe of A02 only | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `proposeTask` → `insertTask`, `changeTaskLimit` → `didUpdateTaskLimit` (api/tasks/tasks.service.ts) | Did the reordering change a write condition | No. Only the event call moved above `assertCompetitionIsOpen`, which still runs before the write, and no count or maximum decides either | PASS |
| E02 | `castVote` → `upsertVote`, reached through `runVoteTool` | Check-then-write | `votes.service.ts` is not in the diff. The task row is locked first, `.for('update')` at votes.repository.ts, and votes.controller.test.ts passes, its concurrent test included | PASS |
| E03 | `alertAdmins` → `deleteSubscriptions` | Did the deadline per device change what is deleted | No. A late device still rejects the whole `Promise.all`, so nothing is deleted then, as before | PASS |
| E04 | Module-level state | Any added | None. `isPressAbsorbed` and `isHalfSecondOver` live in one call, in the browser | PASS |

## Blocking findings

None.

## Non-blocking findings

- A04 — a removal that fails after its tab was left and reopened puts the name back without saying why.

## Notes

- When one device passes the deadline, the event still holds no `push.delivered_count`, no `push.failed_hosts`, and an expired device is not forgotten that time. The base did the same, and `push_service.failures` now tells it. Should a late device become one more outcome instead of an error?
- `StageItemCard.tsx:63` clips each "Relié à" row on a low screen. The row's button draws a 3 px focus outline, which the clip may cut for whoever uses a keyboard there. Read in the classes, not measured. `/visual-validation` can look at it.
- A finger that drags the stage while Escape is pressed, followed by a second finger on the page within half a second, would have its release swallowed, because the filter does not read `pointerId`. Read in the code, not run. It needs a keyboard and two fingers, so I raise no finding.

## Verdict: PASS
