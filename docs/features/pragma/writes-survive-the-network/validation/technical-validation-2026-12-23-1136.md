# Technical validation — What a member enters in pragma survives the network

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none
- Branch: claude/pensive-gates-gch1fz
- Base: 44c031672c17469835f1a88a7a9be42077da5bd0
- Run at: 2026-12-23T11:59:00Z
- Round: 1
- Reviewed: 877a37b72b1e6b61272c3ca6ae7b3aa8d160ba46
- Touched workspaces: @borso-app/pragma for this spec. The range also changes @borso-app/talos and @borso-app/last-loop-lepin, and a merge of `main` brings the other apps, `packages/shared` and `scripts/hooks`

2 use cases routed to /visual-validation; out of scope for this report. They are the two of the earlier rounds.

The base is the SHA the report of 10:31 reviewed, so this diff is the fix of that report. Behaviours the diff does not touch (1, 5, 7, 8, 9 and 10) have rows in the two earlier reports and none here in A.

`main` was merged in at 410449982, so the feature's files come from the first-parent commits. I read the pragma files among them in full. The talos and last-loop-lepin commits belong to other specs: I ran their tests and did not check them against those specs.

`S` is `apps/pragma/site/src`, `A` is `apps/pragma/api/src`. "Probe" means a temporary test, deleted since. Probes of A03 and A06 drive the real `createOutbox` through `outbox-phone.test-utils.ts`. The probe of A08 drives the real `queryClient`, `readMemberPresence` and `createLiveInvalidation` with a fake socket.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 4, amended | After three failed reads of the disk, new changes leave without it | S/lib/outbox-opening.store.ts, S/lib/outbox.store.ts:196-197 | `const FAILURES_BEFORE_SENDING_WITHOUT_THE_DISK = 3;` and `if (isLeavingWithoutTheDisk) settings.departures.add(next.change);` | PASS |
| A02 | Behaviour 4, amended | An older change found afterwards is set aside, never sent by itself, if a newer change of its row left | S/lib/outbox-rows.core.ts:101-105, S/lib/outbox.store.ts:184-189 | `return isOvertaken ? [{ change, canSendAgain: true }] : [];` and `for (const withdrawal of withdrawals) await withdraw(withdrawal);`, before `selectNextChange` | PASS |
| A03 | Behaviour 4 | Changes under one root reach the server in the order they were made | S/lib/outbox.store.ts:196-197 | The departure is noted only when the disk cannot be **read**: `const isLeavingWithoutTheDisk = reading.kind === 'not-read';`. **Failing case, by probe:** the disk is full, so every write fails with `QuotaExceededError` and reads work. Two tabs of one member are open. Tab 1 sets the title "A" on a task while requests are cut. Five minutes later the network returns, and tab 2 sets the title "B" on the same task before tab 1 retries. The server applies B, then A, and holds the older "A". Neither tab shows a notice. With a working disk, the same steps apply A, then B. Pre-existing by reading: the base has no departure log at all | FAIL (blocking) |
| A04 | Behaviour 2 | A change set aside can be sent again or dropped, from any tab | S/lib/outbox-queue.store.ts:99-110 | `dismiss` and `keepWaitingAgain` both start with `await read();`, and `if (isRefused) await forget(key);` | PASS |
| A05 | Behaviour 12, amended | An alert leaves once the server has answered, not when the browser says it is online | S/lib/api.client.ts, `sendToServer`; S/lib/outbox.store.ts:155 | `const response = await readTransport.send(input, init);` then `outbox.noteServerAnswer();`, and `if (!isCut) alerts.deliver();` | PASS |
| A06 | Behaviour 12 | A change refused after a restart is reported, and an alert raised with no network leaves once the server answers again | S/lib/outbox-alerts.utils.ts:14, S/lib/outbox.store.ts:93-98 | Undelivered alerts live in memory only, `const undelivered: OutboxAlert[] = [];`, while the refusal is written to the disk at once, so no later opening raises it again. **Failing case, by probe:** a change is 15 days old. The app opens on a poor signal (`navigator.onLine` is `true`, every request is cut). The change becomes refused, and 0 alerts are delivered. The app closes and reopens with the network, and the server answers. Alerts delivered: none, neither `overdue` nor `refused`. The same happens to a change set aside because a newer one left. The member still sees the notice. Not a regression: the base handed the alert to Sentry during the cut, where it was lost too | FAIL (blocking) |
| A07 | Behaviour 12 | A change still waiting after 24 hours is reported, also behind one set aside | S/lib/outbox-rows.core.ts:127-129, S/lib/outbox.store.ts:182, :194 | `return { kind: waiting.some((held) => held.root === root) ? 'blocked' : 'none' };` keeps the lane running, and each pass calls `alerts.raiseOverdue(waiting, settings.now());` | PASS |
| A08 | Behaviour 11 | A read that fails on the network is read again by itself when the network returns | S/lib/query-client.setup.ts, `refetchInterval`; S/lib/queries/network-retry.core.ts:13 | `if (!isMemberPresent \|\| !(state.error instanceof NetworkDropError)) return false;`. Nothing computes the delay again when the member is back. `readMemberPresence().onChange` is heard only by the live socket, which refreshes the reads only on a reopening: `if (!state.hasOpenedBefore) return { state: opened, effects: NO_EFFECTS };` (S/lib/live-invalidation.core.ts:220). **Failing case, by probe:** the app opens on a poor signal (`navigator.onLine` is `true`, every request is cut) and shows the saved copy. Nobody touches the phone for 12 minutes, with the page still visible. The network returns and the member touches the screen, twice in ten minutes. The live socket opens. Reads sent after the return: 0, and the query still holds `isError: true` and the saved copy. It recovers only on a remount, a re-render of the component, a focus or an `online` event. When the socket had opened before the cut, the read is sent 10 ms after the first touch. **Introduced by this branch**, in 71a5003d4: before it, the retry never stopped | FAIL (blocking) |
| A09 | Data shapes, "Note of what left" | Path, member and identifiers of each change that left, never the typed words, for 14 days, under `pragma.outbox-departures` | S/lib/outbox-rows.core.ts:76-79, S/lib/outbox-departures.adapter.ts:13, :36-41 | `return { ...change, headers: {}, body: JSON.stringify({ id: readCreatedId(change), named }) };` and `!isExpired(departure, Date.now())` | PASS |
| A10 | Data shapes, "Set-aside fields" | `serverErrors` and `canSendAgain` | S/lib/outbox.core.ts:16-17 | `canSendAgain: z.boolean().default(false)` and `serverErrors: z.object({ count: z.number(), since: z.number() }).nullable().default(null)` | PASS |
| A11 | Data shapes, "Creates" | A second create of the same `id` answers with the row that exists | A/songs/songs.service.ts, `insertSongWithoutNotice` | `const isSameCreate = taken.holder.id === values.id;` then `isSameCreate ? { kind: 'ok', song: taken.holder, isNew: false } : taken` | PASS |
| A12 | Limits | While a change waits behind one set aside, the screens keep the copy they hold | S/lib/outbox.store.ts:302-305 | `!queue.snapshot().waitingRoots.some((root) => roots.includes(root))`, which counts a held change | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 94 code files changed in the range | exit 0, no output | PASS |
| B02 | No type assertion but `as const` and `as unknown`, no `any` | grep on the same files | only prose, SQL aliases, import aliases and `expect.any` | PASS |
| B03 | Standards checklist: "checks that a test name states the behaviour and the condition" | the pragma source files of the feature read in full, and their tests | `it('is asked again while a member is there, never after nine minutes without a gesture, and again once they are back'` at S/lib/query-client.setup.test.ts:232. The last part is not what the test shows: it calls `await queryClient.invalidateQueries(…)` itself at :248. This is what hides A08. Introduced: this branch; Fix size: one file | FAIL (non-blocking) |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed 44c031672c17469835f1a88a7a9be42077da5bd0 --coverage --reporter=verbose` | 0, 111 files, 883 tests, 100 % coverage. `outbox-pairs.store.test.ts`, `outbox.store.test.ts`, `outbox-rows.core.test.ts`, `outbox-departures.adapter.test.ts` and `kept-writes.test.tsx` ran | PASS |
| C02 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:e2e --changed 44c031672c17469835f1a88a7a9be42077da5bd0 --reporter=verbose` | 0, 61 files, 669 tests, `given-ids.controller.test.ts` included | PASS |
| C03 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run typecheck` | 0 | PASS |
| C04 | talos, last-loop-lepin | `run test:core --changed <base> --reporter=verbose` | 0 and 0, 84 and 167 tests | PASS |
| C05 | talos, last-loop-lepin | `run test:e2e --changed <base> --reporter=verbose` | 0 and 0, 273 and 400 tests | PASS |
| C06 | @borso-app/pragma | `scripts/mutate-changed.sh <base>` with the gated pragma files of the first-parent commits | 0, 258 mutants killed, 0 survived, score 100 | PASS |
| C07 | apps, packages, infra | every `*.utils.ts` has a sibling `*.utils.test.ts` | none missing | PASS |

The lockfile gains one development dependency of `packages/shared`, already resolved for the apps. No app's dependencies moved, so the whole core suites were not run. I did not run the tests of the apps and packages that only the merge of `main` changed, nor the mutation of talos and last-loop-lepin.

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 2: a cut never sets a change aside | "waits as long as the network is cut", S/lib/outbox.store.test.ts:416, `toMatchObject({ waitingCount: 1, refused: [] })`; cuts between 500s, S/lib/outbox-pairs.store.test.ts:225 | PASS |
| D02 | 2: 408, 429, 502, 503 and 504 never set a change aside | "waits as long as the server answers %i", outbox.store.test.ts:403, `toMatchObject({ waitingCount: 1, refused: [] })` after 60 minutes | PASS |
| D03 | 2: the member sends again or drops a change set aside, with two tabs | outbox-pairs.store.test.ts:295, `expect(sentSince().slice(0, 2)).toEqual(['A', 'B']);`, and :311, `expect(sentSince()).toEqual([]);` | PASS |
| D04 | 3: the waiting changes leave first at the opening, in order | "sends the changes of a closed app first at the next opening, in their order", outbox.store.test.ts:185, `toEqual(['A', 'B', 'C', 'D'])` | PASS |
| D05 | 4: new changes leave without a disk that cannot be read | "tells Sentry once when it keeps failing, lets new changes leave, and sends another row later", outbox.store.test.ts:446, `expect(phone.titles()).toEqual(['B']);` | PASS |
| D06 | 4: an older change found later is set aside if a newer one of its row left | "never lets an older change overwrite a newer one of its row that already left", outbox-pairs.store.test.ts:77, `toEqual(['B'])` ten minutes after the repair, then `A_SET_ASIDE`. After a reopening at :134, with a second tab at :151 | PASS |
| D07 | 4: another row goes on | "sends normally an older change of another row", outbox-pairs.store.test.ts:94, `toEqual(['B', 'A'])` | PASS |
| D08 | 4: the order holds with two tabs | With a cut, outbox-pairs.store.test.ts:251, `toEqual([request('A').body, request('B').body])`. None with a disk that refuses writes, see A03 | FAIL (blocking) |
| D09 | 9: only the member who made a change sends it, and another neither sees nor sends it | outbox-pairs.store.test.ts:169, :273, :335, :361 and :373, such as `expect(phone.sent.map((change) => change.memberId)).toEqual(['member-2', 'member-1']);` | PASS |
| D10 | 11: a failed read is read again by itself when the network returns, member present | "shows the saved copy while a read fails on the network, and reads again by itself", S/lib/kept-writes.test.tsx:298, `toEqual(['Old title', 'Added elsewhere'])` | PASS |
| D11 | 11: the same after nine minutes without a gesture | none. query-client.setup.test.ts:232 asks for the read itself with `invalidateQueries`. See A08 | FAIL (blocking) |
| D12 | 12: an alert raised during a cut leaves once the server answers, though the browser says it is online | outbox.store.test.ts:578, :590 and :603, `expect(phone.alerts).toEqual([]);` during the cut, then the alert. By the answer to a read, kept-writes.test.tsx:145, `expect(heard).toEqual(['not-kept']);` | PASS |
| D13 | 12: the same when the app closed in between | Only for `overdue` on a change that still waits, outbox.store.test.ts:676, `toEqual(['overdue'])`. None for a refusal, see A06 | FAIL (blocking) |
| D14 | 12: a change behind one set aside is reported after a day | "is reported after a day, though nothing else runs", outbox.store.test.ts:626, `toMatchObject([{ kind: 'overdue', change: { body: request('B').body } }])` | PASS |
| D15 | 12: a disk that stays unreadable is reported | outbox.store.test.ts:446, `toMatchObject([{ kind: 'not-read', error: { name: 'UnknownError' } }])` | PASS |
| D16 | Data: the note holds no typed word, and lasts 14 days | S/lib/outbox-departures.adapter.test.ts:28, `not.toContain('secret')`, and :42, `toEqual(['new'])` | PASS |
| D17 | Data: a second create of one `id` answers the row that exists | "writes one $name when two creates of one identifier arrive together", A/idempotent-writes/given-ids.controller.test.ts:146, `toStrictEqual([201, 201])` | PASS |
| D18 | Limits: the screens keep their copy while a change is held | "keeps the screens on the copy they hold until the member drops the first", outbox.store.test.ts:639, `expect(read.status).toBe('pending');` then `'settled'` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `createSong` → `insertSong` (A/songs/songs.service.ts) | Check-then-write | Held by the primary key: `.onConflictDoNothing({ target: songTable.id })` in songs.repository.ts. The new branch only reads the row that won, after the database refused the insert, and sends no second notice | PASS |
| E02 | Creates with a given `id` | Concurrent proof | given-ids.controller.test.ts:151 holds the table until both writes wait, `runWithWritesToTableHeld(table, 2, …)`, then asserts two 201, the same `id` and `toHaveBeenCalledTimes(notices)` | PASS |
| E03 | pragma API | Per-process state | The feature's one changed API source file, `songs.service.ts`, adds no module-level variable. `started` in S/lib/member-presence.setup.ts is one per tab, which is its scope | PASS |

## Blocking findings

- A08, D11 — A read that failed on a poor signal is never sent again by itself after nine minutes without a gesture, when the live socket had not opened before. The branch introduced it.
- A03, D08 — With a full disk and two tabs, the older title of a task overwrites the newer one, without a notice.
- A06, D13 — A refusal made during a cut is never reported to Sentry when the app closes before the server answers.

## Non-blocking findings

- B03 — The title of query-client.setup.test.ts:232 promises a recovery that the test triggers itself.

## Notes

- The fake disk hides A03. `put` in S/lib/fake-record-database.test-utils.ts keeps the row even when the write then fails, so a second tab sees a change a real disk would not hold. My probe made `rows.set` keep nothing. A test of A03 needs the same.
- A `not-kept` alert raised during a cut is lost too when the app closes, since nothing is on the disk. Should an undelivered alert be kept in `localStorage`, as the departures are?
- The departure log is one `localStorage` entry for all roots, read then written, while the lock between tabs is per root. Can two tabs that send under two roots at the same instant lose one departure? I did not reproduce it.
- `apps/pragma/VOCABULARY.md` defines neither "departure" nor "set aside", which the code and the spec now use. No `reviewer` bullet asks for it.
- The range also holds `docs/features/meta/faster-core-tests/spec/spec.md`, talos and last-loop-lepin commits. This spec names none of them.

## Verdict: FAIL
