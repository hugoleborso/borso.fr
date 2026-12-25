# Technical validation — pragma stays in place on a phone, calls less and goes back where it should

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none, a Tier 1 change
- Branch: claude/pensive-gates-gch1fz
- Base: fcf17e6a90e5a7fd7152f3f465e5642bff7a25d1
- Run at: 2026-12-23T11:13:00Z
- Round: 2
- Reviewed: 44c031672c17469835f1a88a7a9be42077da5bd0
- Touched workspaces: @borso-app/pragma, @borso-app/talos, @borso-app/last-loop-lepin, @borso-app/borsouvertures. Through the merge of `main`: @borso-app/archipel, @borso/shared-infra, @borso/shared

1 use case routed to /visual-validation; out of scope for this report.

**Scope of this round.** The diff read is `cb1281bda03c73cdc4428373485a3a8d28f73524..HEAD`. The commits that answer this review are `dbf95ad15` and `f1a25cfad`. Three others close the reviews of other specs: `7f3608cae` (last-loop-lepin), `1f7a50d1c` (talos) and `4db76cdca` (kept writes). I read their source changes, linted them, and ran their tests and mutants. I did not grade them against their own specs. `ea854df21` merges `main`, so the feature files come from the first-parent history, and I did not review what the merge brought.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 3 | The reporter changed by `4db76cdca` still sends no network failure | apps/pragma/site/src/observability/error-reporting.adapter.ts:113 | `if (error instanceof NetworkDropError) return;` is unchanged. The commit adds the `KeptChangesNotRead` message only | PASS |
| A02 | Behaviour 6 | The back control is unchanged since round 1 | apps/pragma/site/src/components/molecules/step-back.hook.ts | Only its test changed. The source has no diff in this round | PASS |

Behaviour 4 is graded in R04.

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | C07, a mutant survives in `member-presence.adapter.ts:46` | `f1a25cfad` apps/pragma/site/src/lib/member-presence.adapter.test.ts:51, which asserts `{ capture: true, passive: true }` for each gesture. 21 mutants killed, 0 survive | PASS |
| R02 | C08, four pragma hooks fail the mutation gate | `f1a25cfad` adds tests for `step-back.hook.ts` (13 mutants), `outbox.hook.ts` (1), `practice-songs.hook.ts` (22) and `task-sheet.hook.ts` (48). All killed | PASS |
| R03 | C09, nine hooks pulled into the gate have survivors | `f1a25cfad` for the seven pragma hooks and talos `press-gesture.hook.ts` (53 mutants), `7f3608cae` for last-loop-lepin `end-following-start.hook.ts` (8). All score 100 | PASS |
| R04 | A05 and D14, an untouched page keeps asking for the upcoming concerts. Dismissed by `dbf95ad15`: "the retry of a dropped read never reaches the API, since it runs only on a NetworkDropError […] and stops at the first answer" | The claim is false. `read-batch.adapter.ts:123` and `:143` also raise `NetworkDropError` when the API answered and the connection was cut before the body ended. The branch's own test says so, at read-batch.adapter.test.ts:384: "reports only the status when the network cuts the body of an answered batch", status 200. **Failing case, by probe:** the real query client and the real transport read `/api/concert-registrations/upcoming` from a local HTTP server that sends a 200 and cuts the body. The server received 8 requests in 20 seconds. With fake timers and the same cut, an untouched visible page sent 38 requests in the ten minutes after the ninth, each one answered by the API. Behaviour 4 allows none | FAIL (blocking) |
| R05 | E03, no committed test sends two creates of one identifier at once | `dbf95ad15` apps/pragma/api/src/idempotent-writes/given-ids.controller.test.ts:114. The test exists, and it does not always prove the key. See E01 | FAIL (non-blocking) |

The rest of the dismissal in R04 holds. The retry stops at the first complete answer, because `selectNetworkRetryDelay` returns `false` for any other error. Behaviour 11 of `writes-survive-the-network` does ask for a retry.

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the `.ts` and `.tsx` files of the branch's own commits since round 1 | exit 0, no output | PASS |
| B02 | Type assertions limited to `as const` and `as unknown`, no `any` | grep on the same files | `any` appears in two test titles only, no other assertion | PASS |
| B03 | Standards checklist | Source changes of the five commits, and the changed parts of `VOCABULARY.md` and `INVARIANTS.md`, against the `reviewer` bullets | no finding | PASS |

## C. Tests pass

`<reviewed-sha>` is `cb1281bda03c73cdc4428373485a3a8d28f73524`.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed <reviewed-sha> --coverage --reporter=verbose`: 143 files, 1027 tests, 100 % coverage | 0 | PASS |
| C02 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:e2e --changed <reviewed-sha> --reporter=verbose`: 1 file, `given-ids.controller.test.ts`, 29 tests | 0 | PASS |
| C03 | @borso-app/talos, @borso-app/last-loop-lepin | `pnpm --filter <pkg> run test:e2e --changed <reviewed-sha> --reporter=verbose`: 270 and 394 tests | 0 each | PASS |
| C04 | @borso-app/talos, @borso-app/borsouvertures | `pnpm --filter <pkg> run test:core --changed <reviewed-sha> --coverage --reporter=verbose`: 333 and 102 tests | 0 each | PASS |
| C05 | Every full-stack app, since the merge moved the lockfile | `pnpm --filter <pkg> exec vitest run --project core`: pragma 5347 tests, archipel 3096, borsouvertures 2516, last-loop-lepin 1763, talos 1621, skull-king 654, banana-rush 452 | 0 each | PASS |
| C06 | @borso/shared-infra | `pnpm --filter @borso/shared-infra exec vitest run --changed <reviewed-sha> --reporter=verbose`: 46 tests | 0 | PASS |
| C07 | pragma, talos, last-loop-lepin, borsouvertures | `scripts/mutate-changed.sh <reviewed-sha> <changed gated files>`, one run per app. Every file scores 100 | 0 each | PASS |
| C08 | @borso-app/pragma | Same script from the branch base on `kept-write.core.ts` and `setlist-order.core.ts`, because the friction log says a draft of the new hook tests made mutants survive there: 77 killed | 0 | PASS |
| C09 | pragma, talos, last-loop-lepin, borsouvertures | Every `*.utils.ts` has a sibling `*.utils.test.ts` | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 6: the back link steps back to the parent, and the browser back does not bounce | `steps back to the parent as it was left when the parent is just behind` at apps/pragma/site/src/components/molecules/step-back.hook.test.tsx:99. Assertions: ``getByText(`${SETLIST}?tab=songs`)`` then, after the browser back, `getByText('/setlists')` | PASS |
| D02 | 4: the gesture listeners never hold a scroll back | `promises the browser never to hold a gesture back, so a wheel scrolls without waiting` at apps/pragma/site/src/lib/member-presence.adapter.test.ts:51. Assertion: `{ capture: true, passive: true }` on the five gestures | PASS |

The missing test of behaviour 4 (round-1 D14) is graded with its cause in R04.

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | pragma creates that name their row | Concurrent proof | The code is right: each create claims its primary key, as `.onConflictDoNothing({ target: taskTable.id })` at tasks.repository.ts:74. The new test at given-ids.controller.test.ts:114 does fire both with `Promise.all`, but the two do not always overlap. By probe, I replaced the claim by a lookup followed by a plain insert. Over five runs the test caught it 4 times for bars, 3 times for improvements and never for tasks. So a task create that lost its claim passes the suite | FAIL (non-blocking) |
| E02 | talos `writtenEvents` (apps/talos/api/src/memory/memory-changes.service.ts:155), new in this round | Per-process state | It ranks the events of one call, which runs in one process. The identifier also holds the instant and a random end, from `composeEventId(occurredAt, writtenEvents.count, randomUUID())`, so two instances do not collide | PASS |
| E03 | talos `readAppliedBatch` (memory-changes.service.ts:228), changed in this round | Check-then-write | It writes nothing. The claim stays on the primary key, and `applies a batch once when two sends of it land at once, the later answering as a replay` still passes in C03 | PASS |
| E04 | last-loop-lepin self-punch | Check-then-write | The change maps `EditionNotFoundError` to a 404 and adds no write | PASS |

## Blocking findings

- R04 — the reason that dismisses A05 and D14 is false. A retried read does reach the API when the answer is cut on its way back, and an untouched page then keeps asking for the upcoming concerts.

## Non-blocking findings

- R05, E01 — the test of two creates at once misses a task create that no longer claims its key, because the two requests do not always overlap.

## Notes

- R04 closes in one of two ways. Either the retry stops once the member has been away for nine minutes, with a test, or the dismissal gives a reason that is true. The second keeps a behaviour the spec refuses, so the spec would have to say it.
- How often a phone loses an answer the API already sent is unknown. I measured that the page keeps asking when it happens, not how often it happens.
- A take comment also accepts an identifier, and no test sends two of them at once. Is it left out of `BAND_CREATES` on purpose?
- The notes of round 1 on a second tap of the back control, on the pages that use `useReturnTo`, and on browsers without the Navigation API have no answer in the commits.
- The stale line of `lambda-cold-start/findings.md` that round 1 named is corrected.

## Verdict: FAIL
