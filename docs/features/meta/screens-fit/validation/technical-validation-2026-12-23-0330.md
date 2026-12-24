# Technical validation — One wide event per unit of work, and gates for the two product invariants

- Spec: [`docs/standards/04-backend-architecture.md`](../../../../standards/04-backend-architecture.md) (*One wide event per unit of work*), [`docs/standards/12-linting-and-gates.md`](../../../../standards/12-linting-and-gates.md), and the *Logging invariant* and *Product invariants* lines of `CLAUDE.md`
- Plan: none, by the brief
- Branch: `claude/serene-ptolemy-trx06m`
- Base: 95a0b8cc788213457d6e43ba4cf61ee678ee83bc
- Run at: 2026-12-23T04:34:03Z
- Round: 1
- Reviewed: 623cd3236b545bcb148af5a61c15ebd1d389852a
- Touched workspaces: `@borso-app/{archipel,banana-rush,borso-fr,borsouvertures,last-loop-lepin,pragma,skull-king,talos}`, `@borso/infra`, `@borso/shared`, and the root tooling (`lint-rules/`, `scripts/`, `.claude/`, `.github/`)

The `site/` of each app is graded in its own report. Whether a given screen obeys the two product invariants is routed to `/visual-validation`; this report grades only the gates that hold them.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 04, "Every request" | Every API mounts the recorder on every route | `app.ts` of archipel:20, banana-rush:19, borsouvertures:28, last-loop-lepin:31, pragma:73, skull-king:17, talos:39 | `.use('*', recordWideEvents)` | PASS |
| A02 | 04, "socket message" | Each socket Lambda runs in one event | apps/skull-king/api/src/main.websocket.ts:14, archipel:15, banana-rush:14, pragma:7 | `return await runInWideEvent({ 'event.kind': 'socket', 'socket.route_key': event.requestContext.routeKey }, …` | PASS |
| A03 | 04, "scheduled run" | Each scheduled run runs in one event, and the HTTP branch beside it is not wrapped twice | apps/last-loop-lepin/api/src/main.ts:46, apps/pragma/api/src/main.ts:41, apps/talos/api/src/main.export.ts:6, apps/talos/api/src/main.restore-drill.ts:6 | `await runInWideEvent({ 'event.kind': 'scheduled', 'scheduled.job': event.job }, () => …); return;` | PASS |
| A04 | 04, "custom resource" | The three internal Lambdas run in one event | infra/cdk/src/internal/agent-reader/index.ts:110, migration-runner/index.ts:287, origin-verify-generator/index.ts:41 | `return await runInWideEvent(SERVICE_NAME, async (addWideEventFields) => {` | PASS |
| A05 | 04, "exactly one JSON line" | A throw still emits, once, and is rethrown; the line is written before the handler returns | apps/talos/api/src/helpers/observability/wide-event.adapter.ts:53-57 | `throw error; } finally { scope.fields = mergeWideEventFields(scope.fields, endingFields); emitWideEvent(scope.fields); }` | PASS |
| A06 | 04, one event per unit of work | Fields of one invocation cannot reach the next | apps/talos/api/src/helpers/observability/wide-event.adapter.ts:24-48 | `const scope: WideEventScope = { fields: buildOpeningFields(…) }` then `openScopes.run(scope, work)`: the scope is built per call | PASS |
| A07 | 04, "`refusal.reason` on a 4xx" | A refusal says why | apps/last-loop-lepin/api/src/punch/punch.controller.ts:62,72; punch.service.ts:194,207; apps/last-loop-lepin/api/src/helpers/validation/invalid-input.middleware.ts | `context.json({ error: error.message }, 404)` with `throw new PunchNotFoundError(id)`. Correcting or deleting the unknown punch `c0ffee00-…` writes `refusal.reason: "c0ffee00-1111-4222-8333-444455556666"`, an id in place of a reason, and `10ffee00-…` writes none (ran `selectRefusalReason` on both bodies). A last-loop-lepin body refused by Zod writes `status_code: 400, outcome: "refused"` with no reason (ran the middleware with `answerInvalidInput`), as does `edition has already started; setup is locked` (its `;` fails the reason pattern) | FAIL (blocking) |
| A08 | 04, "what was decided" | The migration runner names the migrations it applied | infra/cdk/src/internal/migration-runner/index.ts:113, 206-208, 294 | `migrateFromSource` awaits `applyMigrations(…)` and drops the names. A `Create` with `cloneFromSchema: prod`, where `prod` already applied both files, runs both on the new schema and writes `"migration.declared": 2, "migration.applied": []`. Probed against the test mock: `ran: ["0001_init.sql","0002_more.sql"]` | FAIL (blocking) |
| A09 | 04, "An error message is a field too, so it quotes none of them" | Infra events quote no personal data | infra/cdk/src/internal/wide-event/wide-event.utils.ts:19-20 | `'error.message': thrown.message` is unfiltered. The agent-reader query `SELECT 'ada@example.test'::int` makes Postgres answer `invalid input syntax for type integer: "ada@example.test"` (run on the local Postgres), and `buildFailureFields` returned that kind of message whole, so the email is in `error.message` and `error.stack` | FAIL (blocking) |
| A10 | 04, same sentence | App events drop the parameters of a failed statement | apps/*/api/src/helpers/observability/wide-event.core.ts (`dropStatementParameters`, talos:73) | `/\nparams: [\s\S]*?(?=\n {4}at \|$)/u` stops at the first line that looks like a stack frame, even inside a value. A failed insert of the text `first line\n    at 12 rue des Lilas, ada@example.test` logged `Failed query: insert into "fact"\n    at 12 rue des Lilas, ada@example.test` (ran `describeThrownValue`). Rare, since the text must hold a line starting with four spaces and `at ` | FAIL (blocking) |
| A11 | 04, "ids, figures and enumerated words only" | No free client string is a field | apps/pragma/api/src/oauth/oauth.service.ts:155; apps/last-loop-lepin/api/src/registration/waiver.service.ts:29 | `'oauth.grant_type': params.form.grant_type` and `'waiver.version': textVersion` are logged before they are checked, and both schemas accept any bounded string. `POST` the token route with `grant_type=ada@example.test` → the event carries the address (read, not run) | FAIL (non-blocking) |
| A12 | 04, "the names of the changed fields" | A change is told once | apps/last-loop-lepin/api/src/registration/registration-facts.service.ts:215 | `addWideEventFields({ 'registration.changed': Object.keys(change) })` runs inside a transaction that is replayed on a conflict abort, and lists append (`[...held, ...value]`, wide-event.core.ts:169). A `paid` that loses one conflict writes each changed name twice (read, not run) | FAIL (non-blocking) |
| A13 | 04, "what each outside call cost" | Every call that leaves the process is measured | apps/talos/api/src/helpers/backup/backup-vault.client.ts:46-50 | `for await (const page of pages)` reads AWS Backup outside `measureOutboundCall`. A restore drill that lists recovery points reports `backup_vault.calls` without those pages | FAIL (non-blocking) |
| A14 | 04, database calls | The database client measures each query, a retried one included | packages/shared/persistence/database/conflict-abort.core.ts; apps/last-loop-lepin/api/src/database/client.ts:90 | Real event of the e2e run: `"database.calls":12,"database.duration_ms":26,"database.failures":5` | PASS |
| A15 | 04, no identity | Codes, tokens, names and sessions stay out of the business fields | archipel logs `game.map_seed`, last-loop-lepin logs `runner.has_bib` and `auth.is_organiser` | apps/archipel/api/src/app.test.ts: `expect(line).not.toContain(host.code); expect(line).not.toContain(mover.token);` | PASS |
| A16 | Brief, dropped mechanism | No alarm or metric filter read the old log text | `infra/`, `apps/*/cdk` | `grep -rn "MetricFilter\|FilterPattern"` finds none, so none was dropped | PASS |
| A17 | 05, "No interface text passes 80 characters" (gate in *Enforced by*) | The copy gate fails a change that adds a longer text, in every app | scripts/pr/check-copy-length.ts:11; .husky/pre-commit:253 | `':(glob)apps/*/site/src/i18n/*.json'` matches no archipel file, whose 24 catalogues sit in `i18n/en/` and `i18n/fr/`. A staged 200-character text in `apps/archipel/site/src/i18n/fr/home.json` → `no new text is too long`, exit 0. The same text in `apps/pragma/site/src/i18n/fr.json` → exit 1 | FAIL (blocking) |
| A18 | 08, scroll rule in every site | `no-vertical-scroll-container` rejects a scrolling container | lint-rules/no-vertical-scroll-container.js | Probed with the rule tester. Accepted: `overflow-y-[auto]`, `[overflow-y:auto]`, `!overflow-y-auto`, `overflow-y-auto!` and `style={{ overflowY: 'auto' }}`. No site uses one today (grep) | FAIL (non-blocking) |
| A19 | 04, *Enforced by* | `api-slice-adds-wide-event-fields` rejects a service, or a controller with no service, that never adds a field | lint-rules/api-slice-adds-wide-event-fields.js | Probed. Accepted with no field: `export const removeSong = async (id) => …`, `async function x() {…} export { x }`, and a service-less `export const configRouter = new Hono().get(…)`. No lint rule forbids those shapes, so a silent slice written that way passes the gate | FAIL (blocking) |
| A20 | 04, *Enforced by* | `entrypoint-runs-in-wide-event` rejects an entry point that emits no event | lint-rules/entrypoint-runs-in-wide-event.js | Probed. Accepted: a handler where one branch calls `runInWideEvent` and the other answers outside it, `const handler = …; export { handler }`, and `recordWideEvents` mounted after a route, which leaves that route silent. No entry point has these shapes today | FAIL (non-blocking) |
| A21 | 05, 2nd product invariant | The screenshot hook reports a page that scrolls for anything but one list | scripts/hooks/checks/screen-fits.core.ts | Covered by D13 | PASS |
| A22 | Brief, rename | No live reference to `eslint-rules` is left | repository, outside `node_modules` | Hits only in `docs/features`, `docs/adr` and `docs/kaizen`, dated records that commit 0435106cc keeps on purpose | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` over the 371 changed `.ts`/`.tsx`/`.js`/`.mjs` files outside `site/` | exit 0, no output | PASS |
| B02 | No type assertion, no `any` | grep over the same files | the only `any` hits are string literals (`'any-account'`) and prose; the `as` hits I read were import aliases or prose, and type-aware lint is clean | PASS |
| B03 | Standards checklist: "`reviewer` checks that no wide-event field can identify a person or open a door" | field by field over the changed API and infra code | `'error.message': thrown.message` at infra/cdk/src/internal/wide-event/wide-event.utils.ts:19; Introduced: this branch; Fix size: one file. Same defect as A09 | FAIL (blocking) |
| B04 | Standards checklist, other `reviewer` bullets | changed API, infra and shared code, read as a diff rather than each file whole | No other finding. No repository file changed, so the bullets on repositories and transactions have nothing new to judge | PASS |

## C. Tests pass

`<base>` is 95a0b8cc788213457d6e43ba4cf61ee678ee83bc. Every run had `--reporter=verbose --maxWorkers=2`. No lockfile, catalog or `package.json` version changed.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | archipel, banana-rush, borsouvertures, last-loop-lepin, pragma, skull-king, talos | `pnpm --filter @borso-app/<app> exec vitest run --project core --changed <base> --coverage` | 0 for all seven: 617, 112, 296, 351, 1181, 249 and 645 tests | PASS |
| C02 | borso-fr | `pnpm --filter @borso-app/borso-fr exec vitest run --changed <base>` | 0 | PASS |
| C03 | `@borso/infra` | `pnpm --filter @borso/infra exec vitest run --changed <base>` | 0 | PASS |
| C04 | root tooling | `pnpm exec vitest run --changed <base>` | 0 | PASS |
| C05 | `@borso/shared` | `pnpm exec vitest run --changed <base>` in `packages/shared` | 0 | PASS |
| C06 | archipel, banana-rush, borsouvertures, pragma, skull-king, talos | `pnpm --filter @borso-app/<app> run test:e2e --changed <base>` | 0 for all six | PASS |
| C07 | last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:e2e --changed <base>` | 1: 349 of 350 passed. `shotgun-claim.service.test.ts:658`, *keeps one live place for an account whose place ended when it claims two clicks at once*: `expected [ 404, 200 ] to deeply equal [ 200, 200 ]`. The test is intermittent and older than the branch: run alone it failed 1 time in 12 on HEAD and 1 in 12 with the app and `packages/shared` at the base; the whole file failed 1 in 3 on HEAD and 0 in 3 at the base, too few runs to compare rates. Introduced: pre-existing | FAIL (blocking) |
| C08 | gated files outside `site/` | `scripts/mutate-changed.sh <base> apps/<app>/api … apps/talos/domain infra/cdk scripts packages/shared` | 0: `every mutation run passed (10 run(s))` | PASS |
| C09 | `*.utils.ts` files | sibling `*.utils.test.ts` under `apps/*/{api,domain,site}` and `packages/shared`; a test of the same name in the workspace for the changed infra ones | none missing | PASS |

## D. Test coverage of spec

0 use cases of this scope routed to `/visual-validation` beyond the screens named in the preamble.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | One event per request, with route, status and outcome | *writes one event per request with its route, status, outcome and the fields its handlers added*, apps/archipel/api/src/helpers/observability/wide-event.middleware.test.ts:46: `expect(events).toHaveLength(1)`. The same file exists in each API app | PASS |
| D02 | A query string stays out | same test: `expect(JSON.stringify(events[0])).not.toContain('secret')` | PASS |
| D03 | A 4xx is refused with its reason | *records a refusal as refused, with no error fields*, same file:68: `'refusal.reason': 'row-not-found'`. No test sends an id as the error or a last-loop-lepin Zod refusal, which is why A07 passes unseen | PASS |
| D04 | A 5xx carries its error | *records the error behind a 500 as error fields*, same file:98: `'error.type': 'TypeError'` | PASS |
| D05 | A handler that throws still emits | *records the failure of work that threw and throws it on*, wide-event.adapter.test.ts:95: `rejects.toBe(failure)` and `outcome: 'failed'` | PASS |
| D06 | Late work adds no second line | *writes nothing for a field added after its event left, so the request keeps one line*, wide-event.adapter.test.ts:144: `not.toHaveProperty('late.failure')` | PASS |
| D07 | Each socket message emits one event | `main.websocket.test.ts` of archipel, banana-rush and skull-king; pragma at realtime.controller.test.ts:188: `'event.kind': 'socket', 'socket.status_code': 401, outcome: 'refused'` | PASS |
| D08 | Scheduled runs of talos and pragma emit one event | apps/talos/api/src/main.export.test.ts:25, main.restore-drill.test.ts: `'scheduled.job': 'restore-drill'`; pragma streak-reminder.service.test.ts:214: `'scheduled.job': 'streak-reminder'` | PASS |
| D09 | The registration sweep of last-loop-lepin emits one event | (none found) `apps/last-loop-lepin/api/src/main.ts` has no test, and no test reads `scheduled.job`. Dropping `'scheduled.job'` at main.ts:46 fails nothing. The lint rule still requires a `runInWideEvent` call in the handler | FAIL (non-blocking) |
| D10 | Custom resources and the reader emit one event | infra/cdk/test/unit/migration-runner.test.ts:643, agent-reader-handler.test.ts:135, origin-verify-generator/index.test.ts:69: `expect(readEvents()).toStrictEqual([{ 'service.name': 'origin-verify-generator', …` | PASS |
| D11 | A cloned schema reports its migrations | (none found) migration-runner.test.ts:643 creates with `baseProps`, no `cloneFromSchema`. This is the case A08 gets wrong | FAIL (blocking) |
| D12 | Business context is told, identity is not | *business context of the wide event* in each `app.test.ts`: skull-king `expect(line).not.toContain('Hugo')`, last-loop-lepin `not.toMatch(/carla\|google-sub/i)`, banana-rush `not.toContain(host.playerToken)` | PASS |
| D13 | The gates for the product invariants | scripts/pr/copy-length.core.test.ts:31 *reports a new text over the limit, at its nested key*; scripts/hooks/checks/screen-fits.core.test.ts:34 *reports each screen that scrolls, scanned in the session of its screenshot*; lint-rules/no-vertical-scroll-container.test.js | PASS |
| D14 | A failed statement keeps its parameters out | *leaves the statement parameters out of the message and the stack, line breaks included*, wide-event.core.test.ts:280: `message: 'Failed query: select 1'`. Its value has a line break but no line shaped like a stack frame, the case of A10 | PASS |
| D15 | Statements and transactions are measured | packages/shared/persistence/database/conflict-abort.core.test.ts:262 *measures a statement once it is awaited, as rows or as values*, :276 *measures a transaction whole* | PASS |

## E. Scale

No `insert`, `update`, `delete`, `onConflict` or `transaction` line was added or removed in `apps/*/api/src`, and no repository file changed. The service diffs add fields and move three functions. The moved write paths have a row each; the others keep the guard they had at the base and were not reviewed again.

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `commitEntry` → `didAppendRecord` (apps/archipel/api/src/play/play.service.ts, games.repository.ts:281) | Check-then-write | Held by one conditional update: `.where(and(eq(gameTable.code, claim.code), eq(gameTable.revision, claim.from))).returning(…)`. Concurrent test: *applies one of two actions sent at the same revision and refuses the other*, play.controller.test.ts:230 | PASS |
| E02 | `resolveWhenEverybodyHasAnswered` → `didCommitRound` (apps/banana-rush/api/src/games/round-resolution.service.ts:7, games.repository.ts:268) | Check-then-write | Held at write time by the claim on `round_result`: `.onConflictDoNothing().returning(…)` then `if (claimed.length === 0) return false`. No concurrent test: the `Promise.all` tests of games.controller.test.ts cover seating, starting and rematches, never two last bids at once. Two last bids sent at once would show whether the losing resolution writes nothing, and no test sends them. Introduced: pre-existing, the function only moved | FAIL (non-blocking) |
| E03 | `listMyGames` (apps/skull-king/api/src/games/my-games.service.ts) | Check-then-write | Moved read, writes nothing | PASS |
| E04 | Module state added by the diff | Per-process state | `grep -E '^\+(let \|const x = new (Map\|Set))'` over the `apps` and `infra/cdk/src` diff finds none. The adapter's `let isColdStart = true` was there at the base and is per instance by meaning | PASS |

## Blocking findings

- A07 — `refusal.reason` holds a punch id, or is missing, on last-loop-lepin refusals.
- A08 — a cloned schema reports `migration.applied: []` though it applied every migration.
- A09, B03 — an infra event logs a Postgres error message that quotes a value of the query, an email included.
- A10 — the parameter filter of the app events stops early on a value holding a line shaped like a stack frame.
- A17 — the copy-length gate reads none of archipel's catalogues, on commit or in CI.
- A19 — the slice lint rule accepts a silent slice written as an arrow constant, an export list or a router constant.
- C07 — an older concurrent-claim test of last-loop-lepin fails intermittently.
- D11 — no test covers the event of a cloned schema.

## Non-blocking findings

- A11 — `oauth.grant_type` and `waiver.version` log a client string before it is checked.
- A12 — `registration.changed` repeats its names when the transaction is retried.
- A13 — the recovery-point listing of talos is not measured.
- A18 — the scroll rule misses arbitrary values, the important modifier and inline styles.
- A20 — the entry-point rule misses a half-covered handler, an export list and a late mount.
- D09 — no test holds the event of the last-loop-lepin sweep.
- E02 — no concurrent test holds the single resolution of a banana-rush round.

## Notes

- A19 is graded per file, as standard 04 states it: a file where one function adds a field and another is silent passes. Is that the intent?
- C07: the two answers were 404 and 200 where the test wants 200 twice. I did not look for the cause, so I cannot say whether the test or the claim is wrong.
- C08 ran for its first minutes with some `last-loop-lepin/site` files of the base still in the tree, left by the C07 comparison. The API, infra, scripts and shared files it mutated were those of HEAD throughout.
- A malformed JSON body answers 400 with no `refusal.reason` in the pragma run I made. A test keeps a plain-text refusal without a reason on purpose (wide-event.middleware.test.ts:84), while standard 04 promises the reason on every 4xx. Which one is right?
- Archipel already holds texts over 80 characters, up to 155. This branch edited none of them, so the gate would not report them even once A17 is fixed.

## Verdict: FAIL
