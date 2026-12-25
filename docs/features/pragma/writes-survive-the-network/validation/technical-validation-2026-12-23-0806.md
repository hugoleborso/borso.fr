# Technical validation — What a member enters in pragma survives the network

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: [`../plan/plan.md`](../plan/plan.md)
- Branch: claude/pensive-gates-gch1fz
- Base: fcf17e6a90e5a7fd7152f3f465e5642bff7a25d1
- Run at: 2026-12-23T09:55:00Z
- Round: 1
- Reviewed: cb1281bda03c73cdc4428373485a3a8d28f73524
- Touched workspaces: @borso-app/pragma, @borso-app/talos, @borso-app/last-loop-lepin, @borso-app/archipel, @borso-app/borsouvertures, @borso-app/skull-king, @borso-app/banana-rush, @borso-app/borso-fr, @borso/shared-infra, scripts

2 use cases routed to /visual-validation; out of scope for this report. They are the layout of the banner and the refusal notice at 375 px, and the offline edit, reload and return in a real browser.

`S` is `apps/pragma/site/src`, `A` is `apps/pragma/api/src`. "Probe" means a temporary test I ran on the real modules (the real `createOutbox` with a fake database and clock, or the real API with the local Postgres), then deleted. The spec is in the short form, so category A follows its *Behaviours* and *Data shapes*.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 1 | A change is on the disk before its request leaves | S/lib/outbox.store.ts:246, :222 | `const outcome: KeepOutcome = await settings.storage.save(change);` runs before `lanes.start(change.root)`; `if (unsavedKeys.has(next.change.key)) return` | PASS |
| A02 | Behaviour 2 | A network cut undoes nothing, and the change is sent again | S/lib/api.client.ts:104; S/lib/outbox.setup.ts:6 | `return { kind: 'dropped', error };` and `window.addEventListener('online', outbox.resume);` | PASS |
| A03 | Behaviour 2 | The same holds for a 408 or a 429 | S/lib/outbox.core.ts:206 | `earlierFailures + (status >= FIRST_SERVER_ERROR_STATUS ? 1 : 0)`, so neither ever counts toward giving up | PASS |
| A04 | Behaviours 1 and 2 | The same holds for a 500, 502, 503 or 504 | S/lib/outbox.core.ts:45, :208 | `const MOST_SERVER_FAILURES = 5;` and `const hasGivenUp = isTransient && failures >= MOST_SERVER_FAILURES;`. Failing case, by probe: a rename is answered 503 for 20 seconds, then the server recovers. After the fifth answer, 15 seconds in, the caller receives the 503, the change becomes `refused` and `waitingCount` is 0. It is never sent again unless the member taps "Send again". The spec keeps it on the screen and sends it again | FAIL (blocking) |
| A05 | Behaviour 3 | At the next opening the waiting changes leave first, in order, then the screens read fresh data | S/lib/outbox.store.ts:258; S/lib/outbox-reads.setup.ts:12; S/lib/query-client.setup.ts:109 | `loading ??= readQueue().then(resume);`, `await outbox.whenNothingWaits(...)`, `outbox.onRootOutdated((root) => {` | PASS |
| A06 | Behaviour 3 | The same when the first read of the disk fails at the opening | S/lib/outbox.adapter.ts:40-41; S/lib/outbox.store.ts:258 | `} catch { return []; }` and `loading ??=`. Failing case, by probe: one change is on the disk, and the first `list()` rejects, as it does past the 2 second deadline of outbox.adapter.ts:20. The change is not sent for the 10 minutes observed, not even after `resume()`. The banner counts 0 and Sentry hears nothing. The row stays on the disk until a later opening | FAIL (blocking) |
| A07 | Behaviour 4 | One change of a root at a time, in order, and no root holds another | S/lib/outbox.store.ts:219 | `const next = selectNextChange(waiting, root);`, one lane per root in outbox-lanes.store.ts | PASS |
| A08 | Behaviour 4 | Changes of a root reach the server in the order they were made | S/lib/outbox.store.ts:305-313 | `const waiting: KeptChange = { ...refused, state: 'waiting', canSendAgain: false };`. Failing case, by probe: rename A of a task gets five 500s and is set aside, rename B of the same task is applied, and the member taps "Send again" on A. The send order is A, A, A, A, A, B, A, so the older title A overwrites B | FAIL (blocking) |
| A09 | Behaviour 5 | A change sent twice is applied once, and the second send gets the first answer | A/idempotent-writes/idempotent-writes.middleware.ts:93; S/lib/outbox.core.ts:100 | `if (outcome.kind === 'answered') return replayAnswer(outcome.answer);`, sent with `idempotencyKey]: change.key` | PASS |
| A10 | Behaviour 6 | A row added offline can be edited, moved or deleted | S/lib/outbox.core.ts:159-167 | `return isWaitingForAnotherRow ? { kind: 'blocked' } : { kind: 'next', change };`, and each create names its `id` | PASS |
| A11 | Behaviour 7 | The banner counts what waits, and no longer says read only | S/components/molecules/OfflineBanner.tsx:23-25 | `? t('common.waitingChanges', { count: waitingCount }) : t('common.offlineHint')`, "Your changes are kept and sent when the network returns." | PASS |
| A12 | Behaviour 8 | A refusal after a restart is told, and one with the app open goes to its screen | S/lib/outbox.core.ts:221-222; S/components/molecules/RefusedChangeNotice.tsx:26 | `if (answer.isRestored) return answer.isRefused ? 'refuse-restored' : 'forget-restored';`, `{t('common.changeRefused')}` | PASS |
| A13 | Behaviour 9 | No password, passkey answer or token is on the disk | apps/pragma/domain/kept-write.core.ts:24-31; S/lib/outbox.core.ts:39 | `{ method: 'PUT', path: '/api/me/password', reason: 'holds-a-secret' }`; `STORABLE_HEADERS` holds only `content-type` and the realtime client | PASS |
| A14 | Behaviour 9 | A change is sent only as its member, and hidden from another one | S/lib/outbox.store.ts:217 | `selectWaitingChanges(await readQueue(), settings.readMemberId())` | PASS |
| A15 | Behaviour 10 | A write is kept by default, and the exceptions are one list with reasons | apps/pragma/domain/kept-write.core.ts:23, :89 | `export const UNKEPT_WRITES: readonly UnkeptWrite[] = [` and `return isKeptRoot && findUnkeptWrite(method, path) === null;` | PASS |
| A16 | Behaviour 11 | A failed read keeps the saved copy and is read again by itself | S/lib/query-client.setup.ts:53 | `refetchInterval: selectNetworkRetryDelay,` | PASS |
| A17 | Behaviour 12 | Sentry hears of a change not written, refused after a restart, or waiting after 24 hours | S/lib/outbox.store.ts:184-188; S/observability/error-reporting.adapter.ts:44-62 | `overdueKeys.add(change.key); alerts.emit({ kind: 'overdue', change });`, and `Sentry.init` sets no offline transport. Failing case, by probe: the app reopens offline after 25 hours, and the network returns in the same session. The `overdue` alert fires once, while offline, and never again. A second probe with the default fetch transport of `@sentry/react` shows a message captured offline is dropped and not sent on return. The `not-kept` alert of a full disk offline is lost the same way. Sentry hears of none of them | FAIL (blocking) |
| A18 | Data shapes, waiting change | The record holds the named fields | S/lib/outbox.core.ts:5-17 | `key`, `memberId`, `root`, `sequence`, `method`, `path`, `body`, `headers`, `madeAt`, `state: z.enum(['waiting', 'refused'])` | PASS |
| A19 | Data shapes, header | `Idempotency-Key` is the key, sent with each attempt | apps/pragma/domain/request-headers.core.ts:4 | `idempotencyKey: 'idempotency-key',` | PASS |
| A20 | Data shapes, table | `idempotent_write`, deleted after 30 days by the daily job | A/database/migrations/0039_idempotent_write.sql; A/idempotent-writes/idempotent-writes.schema.ts:5; A/main.ts:26 | `"key" uuid PRIMARY KEY`, `KEPT_ANSWER_DAYS = 30`, `await forgetOldWrites(now).catch(reportUnhandledError);` | PASS |
| A21 | Data shapes, 14 days | A change that waited more than 14 days is shown as refused and not sent | S/lib/outbox.store.ts:191 | `const isAbandoned = isExpired(change, settings.now()) && !ownChanges.has(change.key);`. Failing case, by probe: a change made offline in a tab that stays open 15 days is sent when the network returns, and `refused` is empty | FAIL (blocking) |
| A22 | Data shapes, creates | A create accepts an `id`, and a second create answers with the row that exists | A/tasks/tasks.repository.ts:74-76 | `.onConflictDoNothing({ target: taskTable.id })` then `return await selectWrittenRow(`, the same in bars, songs, sessions, setlists, instruments, improvements, members and take comments | PASS |
| A23 | Records | The stored answers of a member go when the member is deleted | A/members/members.repository.ts:159 | `await deleteWritesOfDeletedMember(transaction, id);` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 545 changed code files | exit 0, no output | PASS |
| B02 | No type assertion but `as const` and `as unknown`, no `any` | grep on the changed files | only prose and `expect.any` | PASS |
| B03 | Standards checklist, 01-naming: a vocabulary definition is true of the code | read in full | `A write the site keeps on the phone until the API has answered it.` at apps/pragma/VOCABULARY.md:516, and `Every write route is either kept by the site until sent, or an exception` at A/idempotent-writes/INVARIANTS.md:39. `isKeptWrite` answers true for a visitor's vote, `POST /api/audience/rounds/:id/votes`, and for `PATCH /api/concert-registrations/registrations/:id`. Their token header is not storable, so `toChangeRequest` returns null and nothing is kept; no key is sent either. Introduced: this branch; Fix size: one file | FAIL (non-blocking) |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed <base> --coverage --reporter=verbose` | 0, 225 files, 1938 tests, 100 % coverage, `outbox.store.test.ts` and `kept-writes.test.tsx` included | PASS |
| C02 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:e2e --changed <base> --reporter=verbose` | 0, 61 files, 660 tests | PASS |
| C03 | @borso-app/pragma | `pnpm --filter @borso-app/pragma exec vitest run --project core` (lockfile moved) | 0, 546 files, 5258 tests | PASS |
| C04 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run typecheck` | 0 | PASS |
| C05 | talos, last-loop-lepin | `run test:e2e --changed <base>` | 0 and 0, 254 and 347 tests | PASS |
| C06 | archipel, banana-rush, borsouvertures, last-loop-lepin, skull-king, talos | `exec vitest run --project core` (lockfile moved) | 0 for each, 3107, 452, 2516, 1693, 654 and 1582 tests | PASS |
| C07 | @borso/shared-infra | `exec vitest run --changed <base>` selected no file, so I ran `vitest run` whole | 0, 2 files, 50 tests | PASS |
| C08 | scripts | `pnpm exec vitest run scripts/quality/quality-dashboard.core.test.ts --reporter=verbose` | 0, 48 tests | PASS |
| C09 | @borso-app/pragma, hooks and adapters whose code changed | `scripts/mutate-changed.sh <base> <the 36 changed gated files>` | 1, score 95.61, 4 survived and 73 not covered. Every `.core`, `.utils` and other `.adapter` file scores 100. **No sibling test at all:** `S/components/molecules/outbox.hook.ts` (1 mutant), `S/components/organisms/practice-songs.hook.ts` (23), `S/components/organisms/task-sheet.hook.ts` (49). **Survivors:** `S/components/molecules/step-back.hook.ts:12, :14, :15`, where a `useStepBackTo` that does nothing passes, and `S/lib/member-presence.adapter.ts:46`, where `passive: false` passes. I applied the step-back and `passive` mutants by hand, and all 12 tests stayed green | FAIL (blocking) |
| C10 | pragma, talos, last-loop-lepin, hooks whose test file alone changed | `scripts/mutate-changed.sh <base> <the changed gated test files>` | 1 for each of the three. The jsdom line that 2524bc084 adds to a test file makes the gate mutate its hook. Not killed: pragma `element-width` 5, `latest-text-save` 5, `media-query-matching` 5, `online-status` 3, `timed-offer` 1, `setlist-breaks` 8, `scene-transition-card` 11; talos `press-gesture` 20 (`apps/talos/site/src/lib/press-gesture.hook.ts:48-99`); last-loop-lepin `end-following-start` 1 (`end-following-start.hook.ts:14`). CI runs the same script against `origin/main` (.github/workflows/ci.yml:468), so I expect the pull request to fail there (inferred, not observed) | FAIL (blocking) |
| C11 | archipel, borsouvertures, skull-king, banana-rush, scripts/quality | the same script on their changed gated files | 0 for each | PASS |
| C12 | touched workspaces | every `*.utils.ts` has a sibling `*.utils.test.ts` | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 1: on the disk before the request leaves | "writes a change to the disk before its request leaves, and forgets it once answered", S/lib/outbox.store.test.ts:129, `expect(phone.rowsAtSend).toEqual([[phone.sent[0]?.key]]);` | PASS |
| D02 | 1: stays there until the server answers | "keeps the change on the disk until the server answers", outbox.store.test.ts:141, `expect(phone.database.rows.size).toBe(1);` | PASS |
| D03 | 2: a cut leaves the change on the screen, and it is sent again | "survives a network that drops during the request", S/lib/kept-writes.test.tsx:130, `expect(server.tasks.get('task-1')?.title).toBe('New title');` | PASS |
| D04 | 2: the same for 408 and 429 | "sends again after a %i", S/lib/outbox.core.test.ts:228, `expect(judgeAttempt(status)).toBe('retry');`, and "never counts a request to slow down", :278 | PASS |
| D05 | 2: the same for 500, 502, 503 and 504 | none. "gives up after five answers and lets the next change go", outbox.store.test.ts:372, asserts the opposite: `toMatchObject([{ title: 'A', canSendAgain: true }])`. See A04 | FAIL (blocking) |
| D06 | 3: waiting changes leave first at the next opening, in order | "sends the changes of a closed app first at the next opening, in their order", outbox.store.test.ts:238, `expect(phone.titles()).toEqual(['A', 'B', 'C', 'D']);` | PASS |
| D07 | 3: the screens then read fresh data | the same test, `expect(refreshed).toEqual(['tasks']);`, and "survives the application being closed with three writes of one scope waiting", kept-writes.test.tsx:145, `expect(reopened.titles()).toEqual(['Second', 'Third']);` | PASS |
| D08 | 3: offline edit, reload, return, in a real browser | routed to /visual-validation | routed to /visual-validation |
| D09 | 4: one at a time in order under a root, and no other root held | "sends one change of a root at a time, and never holds another root", outbox.store.test.ts:202, `expect(phone.titles()).toEqual(['A', 'Song']);` | PASS |
| D10 | 4: the order holds after a "Send again" | none. "sends the change again when the member asks", outbox.store.test.ts:381, asserts that A leaves last, after B: `expect(phone.titles().at(-1)).toBe('A');`. See A08 | FAIL (blocking) |
| D11 | 5: a change sent twice is applied once | "applies a write sent twice once, and answers the same both times", A/idempotent-writes/idempotent-writes.middleware.test.ts:93, `expect(await countTasks()).toBe(1);` | PASS |
| D12 | 5: the first answer, even when somebody changed the thing in between | "does not write the first value again over what another member wrote since", idempotent-writes.middleware.test.ts:105, `expect(task?.title).toBe('Theirs');` | PASS |
| D13 | 6: a row added offline is edited or deleted, and everything arrives | "lets a task added with no network be renamed and deleted before the server knows it", kept-writes.test.tsx:199, `toEqual(['Old title', 'Renamed'])` on the rows of the server | PASS |
| D14 | 6: a row added offline is moved | none found. An entry added offline then reordered is tested nowhere, so a break in that path passes the suite. The one reorder test, S/lib/queries/setlist-entries.queries.test.tsx:125, moves rows the server knows. The lane of `/api/setlists` orders the two requests, and I found no wrong result | FAIL (non-blocking) |
| D15 | 7: the banner says how many wait | "says how many changes wait, online and offline", S/components/molecules/OfflineBanner.test.tsx:16, `toBe('Offline3 changes waiting to be sent')` | PASS |
| D16 | 7: it no longer says read only | "promises with no network that changes are kept, and no longer says read only", OfflineBanner.test.tsx:24, `expect(text).not.toMatch(/read only/i);` | PASS |
| D17 | 7 and 8: the banner and the notice at 375 px | routed to /visual-validation | routed to /visual-validation |
| D18 | 8: a refusal after the app was closed is told | "says and reports a refusal received after a restart, and still says it at the next opening", outbox.store.test.ts:320, `expect(reopened.read().refused).toHaveLength(1);`, and "says what was refused, and closes", RefusedChangeNotice.test.tsx:13 | PASS |
| D19 | 8: with the app open, the screen says it | "hands a quick refusal to the screen alone", outbox.store.test.ts:287, `expect((await outbox.leave(request('A')))?.status).toBe(409);` | PASS |
| D20 | 9: no password, passkey answer or token on the disk | "keeps nothing of %s", outbox.core.test.ts:100, `expect(toChangeRequest(url, init, '')).toBeNull();`, and "leaves %s %s to the network", apps/pragma/domain/kept-write.core.test.ts, `expect(isKeptWrite(method, path)).toBe(false);` on `/api/me/passkeys` | PASS |
| D21 | 9: waits at sign-out, and another member neither sees nor sends it | "keeps the change for the same member, and hides it from another one", outbox.store.test.ts:423, `expect(phone.sent).toEqual([]);` and `toMatchObject({ waitingCount: 0, refused: [] })` | PASS |
| D22 | 10: a route in neither group fails | "puts every write route in one group, so a new slice cannot ship without choosing", A/idempotent-writes/kept-write-coverage.test.ts:26, `expect(undecided).toStrictEqual([]);` | PASS |
| D23 | 10: a listed route that does not exist fails | "names no exception that matches no mounted route", kept-write-coverage.test.ts:34, `expect(UNKEPT_WRITES.filter((unkept) => !matched.has(unkept))).toStrictEqual([]);` | PASS |
| D24 | 11: a failed read keeps the saved copy, and is read again by itself | "shows the saved copy while a read fails on the network, and reads again by itself", kept-writes.test.tsx:280, `toEqual(['Old title', 'Added elsewhere'])` | PASS |
| D25 | 12: a change not written to the disk is reported, online | "sends a change the disk refused, and tells Sentry it was at risk", outbox.store.test.ts:457, `toMatchObject([{ kind: 'not-kept' }])` | PASS |
| D26 | 12: a change refused after a restart is reported | outbox.store.test.ts:320, `toMatchObject([{ kind: 'refused', status: 404 }])` | PASS |
| D27 | 12: a change still waiting after 24 hours is reported, online | "is reported after a day and still sent", outbox.store.test.ts:466, `toEqual(['overdue'])` | PASS |
| D28 | 12: an alert raised with no network reaches Sentry | none found. See A17 | FAIL (blocking) |
| D29 | 12: a cut that lost nothing stays silent | "stays silent before a day", outbox.store.test.ts:472, `expect(phone.alerts).toEqual([]);` | PASS |
| D30 | Data: rows older than 30 days go with the daily job | "forgets what is older than 30 days, and nothing younger", idempotent-writes.middleware.test.ts:372, `toStrictEqual([youngKey])`, and "forgets old answers on the same daily event", A/main.test.ts:97 | PASS |
| D31 | Data: more than 14 days, after a reopening | "is told to the member instead of sent after fourteen days", outbox.store.test.ts:477, `expect(phone.sent).toEqual([]);` | PASS |
| D32 | Data: more than 14 days, in a tab left open | none found. See A21 | FAIL (blocking) |
| D33 | Data: a second create of the same `id` answers with the row | "writes one $name under it, and answers the existing one to a second create", A/idempotent-writes/given-ids.controller.test.ts:98, `expect(await readJson(second, createdSchema)).toStrictEqual(written);` | PASS |
| D34 | Records: deleted with the member | "deletes what a member sent when the member is deleted", idempotent-writes.middleware.test.ts:385, `toStrictEqual([other.memberId])` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `claimWrite` → `didClaimWrite` (A/idempotent-writes/idempotent-writes.repository.ts:17-24) | Check-then-write | Held by the primary key: `.onConflictDoNothing().returning({ key: ... })`. Concurrent test "applies once when two sends arrive together", idempotent-writes.middleware.test.ts:132, `toStrictEqual([201, 503])` and `expect(countRuns()).toBe(1);` | PASS |
| E02 | `didTakeOverClaim` (idempotent-writes.repository.ts:36-43) | Two sends take over one abandoned claim | One conditional `UPDATE`: `.where(isStillHeld(abandoned)).returning(...)`. Probe with 8 at once: 1 claimed, 7 in progress | PASS |
| E03 | `storeAnswer`, `releaseClaim` (idempotent-writes.repository.ts:45-58) | A late first send touches the claim of the second | Both filter on `isStillHeld(claim)`. "keeps the claim of the second send when the first one fails late", idempotent-writes.middleware.test.ts:229, `expect(countRuns()).toBe(2);` | PASS |
| E04 | `deleteWritesClaimedBefore`, `deleteWritesOfMemberWithin` (idempotent-writes.repository.ts:60-71) | Check-then-write | One `delete` with its `where`, no earlier read: `.where(lt(idempotentWriteTable.createdAt, moment))` | PASS |
| E05 | Creates with a given `id`: tasks, bars, songs, sessions, setlists, instruments, improvements, members, take comments | Check-then-write | Held by each primary key, `.onConflictDoNothing({ target: taskTable.id })` at A/tasks/tasks.repository.ts:74 | PASS |
| E06 | The same creates | Concurrent proof | No repository test sends two creates of one `id` at once: given-ids.controller.test.ts:98 awaits the first before the second. Removing `onConflictDoNothing` for a lookup before the insert would pass it. My probe sent 8 at once to eight of these creates, all but take comments, and each held one row with eight 201, so the code is right today | FAIL (non-blocking) |
| E07 | `appendEntry`, `addEntries`, `insertBreak` (A/setlists/setlist-entry.service.ts:86, :134, setlist-break.service.ts:55) | Look up a known `id`, then insert | The write `didClaimSetlistWithin` on the setlist row comes first in the transaction, so two adds to one setlist conflict and one retries. Probe with 8 adds of one entry at once: eight 201, one row | PASS |
| E08 | `createSong`, one song per Deezer track (A/songs/songs.service.ts:117) | Check-then-write | Existing rule, held by the unique index that ADR 2026-10-24T0932 grants: `if (!isUniqueViolation(error) ...) throw error;` | PASS |
| E09 | pragma module state | Per-process state | The grep for a module-level `Map`, `Set` or `let` in the changed API files prints nothing | PASS |
| E10 | talos `didClaimChangeBatch` (apps/talos/api/src/memory/memory-write.repository.ts:254) | Check-then-write | Primary key claimed with `.onConflictDoNothing()`. Concurrent test at apps/talos/api/src/agent/agent.controller.test.ts:140, `Promise.all([postChanges(SEED, 'nuit-1'), postChanges(SEED, 'nuit-1')])` | PASS |
| E11 | last-loop-lepin `didInsertManualDidNotFinish` (apps/last-loop-lepin/api/src/punch/punch.repository.ts:156) | Check-then-write | Primary key claimed with `.onConflictDoNothing()`. "records a runner out once when he is recorded out twice at once", punch.service.test.ts:240, `toHaveLength(1)` | PASS |
| E12 | talos `firstConnection` (apps/talos/api/src/memory/memory-connection.repository.ts) | Per-process state | It only opens a connection early. No rule reads it | PASS |

## Blocking findings

- A04, D05 — After five answers of 500, 502, 503 or 504 the change leaves the queue and waits for a tap, where the spec sends it again.
- A06 — A disk read that fails at the opening leaves the waiting changes unsent, uncounted and unreported for the whole session.
- A08, D10 — "Send again" on a change set aside sends it after a newer change of the same row, and the older value wins.
- A17, D28 — An alert raised with no network never reaches Sentry, and the 24 hour alert is not raised a second time.
- A21, D32 — A change older than 14 days is still sent when the tab that made it stayed open.
- C09 — Mutation fails on five changed pragma files. Three hooks have no test.
- C10 — Mutation fails on nine more hooks in pragma, talos and last-loop-lepin, because their test files changed.

## Non-blocking findings

- B03 — The vocabulary and an invariant say every kept write is stored, and a visitor's vote or registration change is not.
- D14 — No test moves a row that was added offline.
- E06 — No test sends two creates of one `id` at once.

## Notes

- A04 and A08 have one source, the rule of five failures. The spec does not name it, nor the `canSendAgain` field and the "Send again" button it needs. If the rule is wanted, the spec has to say so, and A08 still needs an answer.
- The spec also omits the `visitor_fingerprint` and `content_type` columns of `idempotent_write`, and the `index` a setlist entry now accepts.
- The branch carries commits this spec does not name: the talos export and batch, the last-loop-lepin punches, the 3S board, the dependency bumps, the pragma socket and bottom bar fixes, and the core suites in Node. I ran their tests and read their write paths, and did not check them against their own specs.
- C10 is not a defect of the hooks' new code, which did not change. It is blocking because the gate reads a changed test file as a changed hook.
- The French offline hint says "Vos modifications", while other texts of the same file say "tu". Is the formal form meant?
- The spec leaves the 7 day limit of Safari to be confirmed in the pull request. I did not check it.

## Verdict: FAIL
