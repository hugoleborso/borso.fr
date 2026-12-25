# Technical validation — What a member enters in pragma survives the network

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none in the brief. [`../plan/plan.md`](../plan/plan.md) exists, and round 1 used it
- Branch: claude/pensive-gates-gch1fz
- Base: fcf17e6a90e5a7fd7152f3f465e5642bff7a25d1
- Run at: 2026-12-23T11:12:14Z
- Round: 2
- Reviewed: 44c031672c17469835f1a88a7a9be42077da5bd0
- Touched workspaces: @borso-app/pragma, @borso-app/talos, @borso-app/last-loop-lepin, @borso-app/borsouvertures. The merge of `main` also brings @borso-app/archipel, @borso/shared, @borso/shared-infra and the `typecheck` script of every app

2 use cases routed to /visual-validation; out of scope for this report. They are the same two as in round 1.

This round reads `cb1281bda03c73cdc4428373485a3a8d28f73524..HEAD`, written `<reviewed-sha>` below. `S` is `apps/pragma/site/src`, `A` is `apps/pragma/api/src`. "Probe" means a temporary test on the real `createOutbox` with the fake database and clock of `outbox.store.test.ts`, deleted since.

`main` was merged in at ea854df21, so the feature's files come from the first-parent commits. The fix commits also change talos, last-loop-lepin and borsouvertures, which this spec does not name. I ran their tests and mutation and read their source changes. I did not check them against their own specs. No commit in the range dismisses a finding of the round-1 report. The "A05 and D14 dismissed" of dbf95ad15 names the december review, which is another report.

## A. Correctness vs spec

Only what the fix added or the spec amended.

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 2, amended | Set aside only after five 500 answers over ten minutes, and no other answer counts | S/lib/outbox.core.ts:184, :189 | `if (status !== TRANSIENT_STATUS.serverError) return { change, isSetAside: false };` and `count + 1 >= FEWEST_ERRORS_BEFORE_SETTING_ASIDE && now - since >= SHORTEST_ERROR_SPELL_MS` | PASS |
| A02 | Behaviour 4, amended | Later changes of the same row wait behind the one set aside, and other rows go on | S/lib/outbox-rows.core.ts:65-69, :90 | `.filter((earlier) => earlier.canSendAgain \|\| heldKeys.has(earlier.key))` and `.filter(({ key }) => !heldKeys.has(key))` | PASS |
| A03 | Behaviours 3 and 4 | Waiting changes leave first at the opening, and an older value never overwrites a newer one | S/lib/outbox-opening.store.ts:18, :43-49 | `const FAILURES_BEFORE_SENDING_WITHOUT_THE_DISK = 3;` then `void insist();`. Failing case, by probe: "A", a title of task 1, waits on the disk. At the opening the disk cannot be read, and the member sets the title "B" on the same task. After three failed reads "B" is sent. The disk then answers, "A" is sent, and the server holds "A". The probe shows the same order B, A when the disk recovers after only 4 seconds | FAIL (blocking) |
| A04 | Behaviour 12, amended | An alert raised with no network leaves when the network returns | S/lib/outbox-alerts.utils.ts:18-19; S/lib/api.client.ts, `isOnline: () => navigator.onLine` | `if (!isOnline()) return;` then `undelivered.splice(0)`. Failing case, by probe: the app opens with a change 25 hours old, `navigator.onLine` is `true` and every request is cut, as on a poor signal. The `overdue` alert is handed to Sentry at once, during the cut. The network returns, the change is sent, and no alert is raised again. `makeFetchTransport` of `@sentry/react`, probed, drops an envelope whose fetch rejects and does not send it later. A `not-kept` alert takes the same path, and no later opening can raise it, since nothing is on the disk | FAIL (blocking) |
| A05 | Behaviour 12 | A change still waiting after 24 hours is reported | S/lib/outbox.store.ts:170, :179 | `alerts.raiseOverdue(waiting, settings.now());` runs only while a lane runs, and a lane whose changes are all held ends with `return { pass: 'finished', hasProgressed };`. Failing case, by probe: A is set aside, B of the same row waits behind it, and the tab stays open and online for 26 hours. No alert is raised. The next run of the lane raises it, so the report is late and nothing is lost | FAIL (non-blocking) |
| A06 | Behaviours 3 and 4 | The rest goes on while a change is set aside | S/lib/outbox.store.ts:280; S/lib/outbox-reads.setup.ts:12 | `!queue.snapshot().waitingRoots.some((root) => roots.includes(root))` counts a held change as waiting. Failing case, by probe: A is set aside and B waits behind it. A read of `tasks` that already has data is still pending 3 hours later, and again after a reopening. What the other members change in the tasks does not show on this phone until the member taps "Send again" or closes the notice. The spec does not say what reads do then | FAIL (non-blocking) |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A04, D05: five 5xx answers set a change aside | `4db76cdca` S/lib/outbox.core.ts:184, and the spec amended by `af97e197d`. Test "waits as long as the server answers %i" on 408, 429, 502, 503 and 504, outbox.store.test.ts:478, `toMatchObject({ waitingCount: 1, refused: [] })` after 60 minutes. For 500, "still waits after nine minutes, however many answers came", :406 | PASS |
| R02 | A06: a first disk read that fails leaves the changes unsent for the session | `4db76cdca` S/lib/outbox-opening.store.ts:43-49. Test "reads it again by itself, and sends what it held before a newer change", outbox.store.test.ts:501, `toEqual(['A', 'B'])`. The changes are now sent, counted and reported. The order it can break is A03 above | PASS |
| R03 | A08, D10: "Send again" lets the older value win | `4db76cdca` S/lib/outbox-rows.core.ts:57-69. Test "sends the change again before the later one of its row when the member asks", outbox.store.test.ts:416, `toEqual(['C', 'A', 'B'])` | PASS |
| R04 | A17, D28: an alert raised offline never reaches Sentry | `4db76cdca` S/lib/outbox-alerts.utils.ts:18. The round-1 case, with `navigator.onLine` at `false`, is fixed: "is delivered when the network returns in the same opening", outbox.store.test.ts:652, `toEqual(['not-kept', 'overdue'])`. The same loss with `navigator.onLine` at `true` is A04 above | PASS |
| R05 | A21, D32: a change older than 14 days is sent from a tab left open | `4db76cdca` S/lib/outbox.store.ts:173. Test "is told instead of sent after fourteen days in a tab left open too", outbox.store.test.ts:635, `expect(phone.sent).toEqual([]);` | PASS |
| R06 | C09: mutation fails on five pragma files | `f1a25cfad`. Score 100 on `outbox.hook.ts`, `practice-songs.hook.ts`, `task-sheet.hook.ts`, `step-back.hook.ts` and `member-presence.adapter.ts`, see C08 | PASS |
| R07 | C10: mutation fails on nine hooks whose test file changed | `f1a25cfad` for eight of them and `7f3608cae` for `end-following-start.hook.ts`. Score 100 on the nine, see C08 to C10 | PASS |

The three non-blocking findings are fixed too. B03: apps/pragma/VOCABULARY.md:516 and the invariants now say a visitor's write is never kept. D14: see D07. E06: see E01.

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 134 code files changed since `<reviewed-sha>` | exit 0, no output | PASS |
| B02 | No type assertion but `as const` and `as unknown`, no `any` | grep on the same files | only prose, import aliases and `expect.any` | PASS |
| B03 | Standards checklist | the pragma source files, `VOCABULARY.md` section and `INVARIANTS.md` the fix changed, read against every `reviewer` bullet | no finding | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed <reviewed-sha> --coverage --reporter=verbose` | 0, 143 files, 1027 tests, 100 % coverage, `outbox.store.test.ts` included | PASS |
| C02 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:e2e --changed <reviewed-sha> --reporter=verbose` | 0, 1 file, 29 tests, `given-ids.controller.test.ts` | PASS |
| C03 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run typecheck` | 0 | PASS |
| C04 | talos, last-loop-lepin | `run test:core --changed <reviewed-sha>` | 0 and 0, 333 and 398 tests | PASS |
| C05 | talos, last-loop-lepin, archipel | `run test:e2e --changed <reviewed-sha>` | 0 for each, 270, 394 and 139 tests | PASS |
| C06 | pragma, archipel, banana-rush, borsouvertures, last-loop-lepin, skull-king, talos | `exec vitest run --project core` (lockfile moved) | 0 for each, 5347, 3096, 452, 2516, 1763, 654 and 1621 tests | PASS |
| C07 | @borso/shared-infra, @borso/shared | `exec vitest run`, whole | 0 and 0, 50 and 161 tests | PASS |
| C08 | @borso-app/pragma | `scripts/mutate-changed.sh <reviewed-sha> <the gated files of the first-parent commits>` | 0, 699 mutants killed, score 100 | PASS |
| C09 | @borso-app/talos | the same script on its gated files | 0, 179 killed, score 100 | PASS |
| C10 | last-loop-lepin, borsouvertures | the same script on their gated files | 0 and 0, 42 and 81 killed, score 100 | PASS |
| C11 | apps, packages, infra | every `*.utils.ts` has a sibling `*.utils.test.ts` | none missing | PASS |

## D. Test coverage of spec

Only the amended bullets and the round-1 gaps not already in the table above.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 2: a change answered 500 for ten minutes is set aside, stays on the phone, and the member is told | "sets the change aside after ten minutes, holds its row and lets the others go", S/lib/outbox.store.test.ts:394, `refused: [{ title: 'A', canSendAgain: true }]` and `expect(phone.database.rows.size).toBe(2);` | PASS |
| D02 | 2: the member can send it again or drop it | outbox.store.test.ts:416, `toEqual(['C', 'A', 'B'])`, and "sends the later change of the row when the member drops the first", :435, `toEqual(['C', 'B'])` | PASS |
| D03 | 2: a network cut never sets a change aside | "waits as long as the network is cut", outbox.store.test.ts:491, `toMatchObject({ waitingCount: 1, refused: [] })` after 60 minutes | PASS |
| D04 | 4: later changes of the row wait, the other rows go on | outbox.store.test.ts:397, `expect(sentAfterTheFailures(phone)).toEqual(['C']);`, after a restart at :450, and the table "holds back %s" of S/lib/outbox-rows.core.test.ts | PASS |
| D05 | 3 and 4: the order holds when the disk is slow to answer at the opening | none. "tells Sentry once when it keeps failing, lets new changes leave, and still reads later", outbox.store.test.ts:521, asserts the opposite on two changes of one path: `expect(phone.titles()).toEqual(['B', 'A']);`. See A03 | FAIL (blocking) |
| D06 | 12: an alert raised while requests are cut reaches Sentry | only for `isOnline` at `false`, outbox.store.test.ts:652 and :669. None cuts the requests with `isOnline` at `true`. See A04 | FAIL (blocking) |
| D07 | 6: a row added offline is moved | "can be moved before the server knows it, and arrives at its new place", S/lib/kept-setlist-writes.test.tsx:110, `expect(server.songs()).toEqual(['song-3', 'song-1', 'song-2']);` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Creates with a given `id` | Concurrent proof | "writes one $name when two creates of one identifier arrive together", A/idempotent-writes/given-ids.controller.test.ts:115, sends both in one `Promise.all` and asserts `toStrictEqual([201, 201])`, the same `id` in both answers and one notice. The primary key allows one row per `id` | PASS |
| E02 | talos `applyChunk` → `insertEvent` (apps/talos/api/src/memory/memory-changes.service.ts) | Per-process state | `const writtenEvents = { count: 0 };` is per Lambda. The rule is the order inside one call, and one call runs in one Lambda. The random end of the identifier separates two instances | PASS |
| E03 | talos `readAppliedBatch` (same file) | Check-then-write | It only reads. The batch is still claimed by its primary key, as in round 1. `if (remainingReads === 0) throw new TalosError('memory-batch-running');` | PASS |
| E04 | last-loop-lepin self punch (apps/last-loop-lepin/api/src/punch/self-punch.controller.ts) | Check-then-write | The write did not change. The diff adds one refusal: `if (error instanceof EditionNotFoundError)` answers 404 | PASS |
| E05 | pragma API | Per-process state | No API source file of pragma changed since `<reviewed-sha>`, only a test and `INVARIANTS.md` | PASS |

## Blocking findings

- A03, D05 — When the disk cannot be read for the first seconds of an opening, a new change leaves before the older ones, and the older title of the same task overwrites the newer one.
- A04, D06 — On a poor signal, where the browser still says it is online, an alert is handed to Sentry during the cut and is lost.

## Non-blocking findings

- A05 — A change held behind one set aside is not reported after 24 hours while the tab stays open.
- A06 — While a change is held behind one set aside, the screens of that root never refresh.

## Notes

- A03 is a choice the code names (`FAILURES_BEFORE_SENDING_WITHOUT_THE_DISK`) and the spec does not. Should new changes wait for the disk, should an older change of the same row be dropped or shown to the member, or should the spec accept the overwrite?
- A06: should a read go on while the only changes left are held behind one set aside?
- The spec does not name the fields `canSendAgain` and `serverErrors` of the waiting change, nor the fourth alert, `KeptChangesNotRead`.
- The 7 day limit of Safari is still to be confirmed in the pull request. I did not check it.
- This is the second and last round. What is fixed after it gets no further review by this agent.

## Verdict: FAIL
