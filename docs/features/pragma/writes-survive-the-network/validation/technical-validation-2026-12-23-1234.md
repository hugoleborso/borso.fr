# Technical validation — What a member enters in pragma survives the network

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none
- Branch: claude/pensive-gates-gch1fz
- Base: 44c031672c17469835f1a88a7a9be42077da5bd0
- Run at: 2026-12-23T12:55:00Z
- Round: 2
- Reviewed: 3d984a6943b534553f2ecb41d8988e45bfcd9197
- Touched workspaces: @borso-app/pragma for this spec. The range also changes @borso-app/borso-fr and @borso-app/borsouvertures

2 use cases routed to /visual-validation; out of scope for this report. They are the two of the earlier rounds.

This round reads `877a37b72b1e6b61272c3ca6ae7b3aa8d160ba46..3d984a6943b534553f2ecb41d8988e45bfcd9197`, which holds no merge. No commit message in it dismisses a finding. The spec was amended in the same range (behaviours 4, 11 and 12, four data shapes and one limit), and A checks those amendments. The borso-fr, borsouvertures and `scene-transition-card.hook.ts` changes belong to other specs. I ran their tests and did not check them against those specs.

`S` is `apps/pragma/site/src`. "Red check" means I removed the fix, ran the test file, saw it fail, and restored the file. "Probe" means a temporary test, deleted since.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 4, amended | Whatever the state of the disk and the number of tabs, a change is set aside when a newer change of its row already left | S/lib/outbox.store.ts, `emptyLane` | `departures.noteLeft(next.change);` runs before every `sendNext`, with no condition on the disk. Withdrawals are chosen first, from `departures.listLeft(root)` | PASS |
| A02 | Behaviour 11, amended | A page untouched for nine minutes waits for the next gesture, then reads at once | S/lib/query-client.setup.ts:60-70, S/main.tsx:33 | `if (!isBack) return;` then `queryClient.refetchQueries({ type: 'active', predicate: isDroppedByNetwork }, { cancelRefetch: false })` | PASS |
| A03 | Behaviour 12, amended | Closing the app does not lose an alert | S/lib/outbox-alerts.utils.ts:19-29 | `notes.write(UNDELIVERED, [...others, alert]);`, on `createDeviceNotes(deviceStorage)` | PASS |
| A04 | Data shapes, "Note of what left" | One note per row and per API root, never the typed words, for 14 days | S/lib/outbox-rows.core.ts:76-102, S/lib/outbox-departures.utils.ts:18-23 | `return { ...change, headers: {}, body: JSON.stringify({ id: readCreatedId(change), named }) };` and `` `${LEFT}.${change.root}` `` with `!isExpired(note, now())` | PASS |
| A05 | Data shapes, "Note of what is gone" | A change answered or dropped does not come back when the disk refused to delete it | S/lib/outbox-queue.store.ts, `forget`, `dismiss` and `read` | `if (!isRemoved) settings.departures.noteGone(change);` and `const gone = [...known.values()].filter(settings.departures.isGone);` | PASS |
| A06 | Data shapes, `isOverdueReported` | Says Sentry already heard of the change | S/lib/outbox.core.ts:18, S/lib/outbox.store.ts, `emptyLane` | `alerts.raise({ kind: 'overdue', change });` then `await queue.rewrite({ ...change, isOverdueReported: true });` | PASS |
| A07 | Data shapes, "Alerts not delivered" | Kept without the typed words until the server answers | S/lib/outbox.core.ts:293-303, S/lib/api.client.ts:91 | `describeAlert` keeps kind, key, root, method, status and error name only. `outbox.noteServerAnswer();` follows a received response | PASS |
| A08 | Behaviours 4 and 8 | A change the server already applied is not announced as refused | S/lib/outbox-queue.store.ts, `isAnsweredElsewhere` | `keysOnDisk?.has(key) === false && !unsaved.has(key)`: a change this tab believes unsaved is never recognised as answered by another tab. **Failing case, by probe:** two tabs of one member. The disk takes 3 s to store the title "A" of a task in tab 1, so tab 1 counts it as not kept, though the write then completes. Tab 2 finds "A" on the disk, sends it, gets 200 and deletes it, then sends "B" on the same task. Tab 1 then sets "A" aside. It shows `refused: [{ title: 'A', canSendAgain: true }]`, under the notice "The server refused a change.", although the server applied "A". No data is lost: the server holds "B". Non-blocking because behaviour 4 literally asks to set aside a change overtaken by a newer one. By reading, introduced by 3d984a694: before it, tab 1 sent "A" again and got its first answer | FAIL (non-blocking) |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A03, full disk and two tabs, the older title wins | `3d984a694`, S/lib/outbox.store.ts, `departures.noteLeft(next.change);`. The scenario is now a test at S/lib/outbox-pairs.store.test.ts:300, with `toEqual(['B'])` at :310 | PASS |
| R02 | D08, no test of A03 | `3d984a694`, the same test. Red check: 13 of the 39 tests of the file fail without the note, this one included. The fake disk no longer keeps a row whose write failed | PASS |
| R03 | A06, an alert is lost when the app closes during a cut | `3d984a694`, S/lib/outbox-alerts.utils.ts:14-29 | PASS |
| R04 | D13, no test of A06 | `3d984a694`, S/lib/outbox.store.test.ts:723 to :760, five kinds of alert. Red check: with the alerts in memory, those five and one more fail | PASS |
| R05 | A08, a failed read is not sent again after nine minutes without a gesture | `0adedc944`, S/lib/query-client.setup.ts:60-70, called at S/main.tsx:33 | PASS |
| R06 | D11, no test of A08 | `0adedc944`, S/lib/query-client.setup.test.ts:239, `expect(read).toHaveBeenCalledTimes(1);` at :256 with no advance of the clock. Red check: it fails without the refetch | PASS |
| R07 | B03, a test title promised a recovery the test triggered itself | `0adedc944`, the `invalidateQueries` call is gone and the title now ends "and again at their first gesture" | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 40 TypeScript files added or changed in the range | exit 0, no output | PASS |
| B02 | No type assertion but `as const` and `as unknown`, no `any` | grep on the pragma files of the range | only prose and `expect.any` | PASS |
| B03 | Standards checklist: "checks that a definition in a `VOCABULARY.md` and a rule in an `INVARIANTS.md` are still true" | read against the code | `the note that a kept write was answered or dropped while the disk refused to delete it` in apps/pragma/VOCABULARY.md, "Departure". A dropped write is noted whatever the disk does: `dismiss` in S/lib/outbox-queue.store.ts calls `settings.departures.noteGone(refused);` before it tries the deletion. Introduced: this branch; Fix size: one line | FAIL (non-blocking) |
| B04 | Dead code left by the replacement | `grep -rn "outbox-departures" apps/pragma/site/src` | S/lib/outbox-departures.adapter.ts is imported only by its own test. `3d984a694` replaced it with `outbox-departures.utils.ts` and left both files, so two modules export a `DepartureLog`, and the old one names a key, `pragma.outbox-departures`, that nothing else reads. Introduced: this branch; Fix size: delete two files | FAIL (non-blocking) |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed 877a37b72b1e6b61272c3ca6ae7b3aa8d160ba46 --coverage --reporter=verbose` | 0, 105 files, 878 tests, 100 % coverage. `outbox-pairs.store.test.ts`, `outbox.store.test.ts`, `outbox-alerts.utils.test.ts`, `outbox-departures.utils.test.ts`, `device-notes.utils.test.ts` and `query-client.setup.test.ts` ran | PASS |
| C02 | @borso-app/pragma | e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run typecheck` | 0 | PASS |
| C04 | @borso-app/pragma | `scripts/mutate-changed.sh 877a37b72b1e6b61272c3ca6ae7b3aa8d160ba46 apps/pragma` | 0, 608 mutants killed, 0 survived, score 100 | PASS |
| C05 | borso-fr, borsouvertures | `run test:core --changed 877a37b72b1e6b61272c3ca6ae7b3aa8d160ba46 --reporter=verbose` | 0 and 0, 31 and 37 tests | PASS |
| C06 | repository | `pnpm exec knip` | 0. It does not report B04, because a test imports the module | PASS |
| C07 | @borso-app/pragma | each `*.utils.ts` added or changed in the range has a sibling test that ran | `device-notes`, `outbox-alerts` and `outbox-departures` | PASS |

## D. Test coverage of spec

Only the claims the amendments add or change have a row. The others kept their row of round 1.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 4: full disk, two tabs, the newer change left first | "and two tabs: the older change is set aside when the newer one left first", S/lib/outbox-pairs.store.test.ts:300, `expect(phone.titles().slice(sentBefore)).toEqual(['B']);` | PASS |
| D02 | 4: the same with a disk that cannot be read either | "and cannot be read either: the older change of a second tab is set aside", outbox-pairs.store.test.ts:201, `expect(first.read()).toMatchObject(A_SET_ASIDE);` | PASS |
| D03 | 4: a working disk and two tabs | "what one tab saw answered is not set aside by the other", outbox-pairs.store.test.ts:340, `expect(first.read()).toMatchObject(NOTHING_LEFT);` | PASS |
| D04 | 11: the next gesture reads at once | query-client.setup.test.ts:239, `expect(read).toHaveBeenCalledTimes(1);` | PASS |
| D05 | 12: an alert survives the closing of the app | outbox.store.test.ts:723, `toEqual(['overdue null'])`, and :728, `toEqual(['overdue null', 'refused null'])` | PASS |
| D06 | Data: the note of what left holds no typed word, one note per row, 14 days | outbox-departures.utils.test.ts, `expect(listLeft()).toEqual(['b', 'c']);`, `not.toContain('secret')` and `toEqual(['new'])` | PASS |
| D07 | Data: a change answered does not come back when the disk refused to delete it | "what was answered or dropped does not come back", outbox-pairs.store.test.ts:257, `expect(phone.titles()).toEqual(['A']);` after a reopening | PASS |
| D08 | Data: a change dropped does not come back either | "a notice the member closed stays closed", outbox-pairs.store.test.ts:269, `expect(reopened.read()).toMatchObject(NOTHING_LEFT);` | PASS |
| D09 | Data: an overdue change is reported once | "about a change overdue is delivered once by the two tabs opened next", outbox.store.test.ts:723, `toEqual(['overdue null'])` with two tabs | PASS |
| D10 | Data: the kept alerts hold no typed word | outbox-alerts.utils.test.ts, `expect(storage.getItem('pragma.outbox-alerts')).not.toContain('secret');` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Database writes | Any new write path | The range changes no file under `apps/pragma/api` or `apps/pragma/domain`, so no service, repository or controller moved | PASS |
| E02 | Notes in `localStorage`, shared by the tabs | Can two tabs lose a note of what left | One entry per root, `` `${LEFT}.${change.root}` ``, written by `noteLeft` inside `runExclusively(root, …)`, the lock between tabs. Test: "writes each root apart, because each has its own lock between the tabs", outbox-departures.utils.test.ts | PASS |

## Blocking findings

None.

## Non-blocking findings

- A08 — With a slow disk and two tabs, a change the server already applied is announced as refused in the first tab. No data is lost.
- B03 — The vocabulary says a dropped change is noted only when the disk refuses the deletion. The code always notes it.
- B04 — `outbox-departures.adapter.ts` and its test are dead since the fix.

## Notes

- The spec's limit covers a browser that refuses `localStorage` **as well as** the disk. When it refuses `localStorage` alone, an alert not yet delivered is also lost if the app closes, by reading `device-notes.utils.ts`, which then keeps the note in memory. Should the limit say so? The saved copy of the reads shares that storage.
- The notes of what is gone are one entry per root, and `dismiss` writes them outside the lock between tabs. Can a drop in one tab and an answer in another, at the same instant, lose one note? I did not reproduce it.
- The folder holds a `plan/plan.md`, while the brief says there is none. I followed the brief and did not check the plan.

## Verdict: PASS
