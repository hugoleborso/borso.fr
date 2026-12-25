# Technical validation — What a member enters in pragma survives the network

- Spec: [`../spec/spec.md`](../spec/spec.md), with behaviour 8 of [`december-quality-pass`](../../december-quality-pass/spec/spec.md), which it names
- Plan: [`../plan/plan.md`](../plan/plan.md)
- Branch: claude/pensive-gates-gch1fz
- Base: a22c65717a713dbcb38c599f5bccafc40d151de4
- Run at: 2026-12-23T23:42:03Z
- Round: 2
- Reviewed: ec35a7580e782e1da41051d803848cd0e321e9f2
- Touched workspaces: @borso-app/pragma (site only), docs

`S/` stands for `apps/pragma/site/src/`.

This round reads `10f3f9a36779559b7fc60fb0d24f4b327e7ed9bc..HEAD`, one commit, `ec35a7580`. Both blocking findings of round 1 are fixed. One new blocking finding comes from the fix of the failed-read sentence.

0 use cases routed to /visual-validation in this round; out of scope for this report.

"Probe" means a temporary test file, now deleted. It ran the real query client, outbox, tasks hooks and failure store of the site against a stubbed `fetch` and a fake clock.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 11, with the sentence this commit makes last | "A read that fails on the network … is read again by itself when the network returns." The commit adds that the sentence "stays until a read is answered" | S/lib/failure-notice.core.ts:86, S/lib/queries/network-retry.core.ts:8 | `const isFailing = read.isLastAnswerFailed \|\| isReadUnanswered(read);` keeps the sentence after a write. The timer that reads again looks only at `state.error instanceof NetworkDropError`, and the write has set `state.error` to `null`. **Failing case (probe):** the tasks list is on the screen, its read is dropped by the network, and the browser fires no `offline` event, as on a poor signal. The network returns. Before the next automatic retry, the member renames a task and the server accepts it. 8 minutes later no read has left. The notice still says "The latest data could not be loaded. Check the connection.", and the list lacks the task another member added. The same run without the rename reads again and clears the sentence. An `online` event or a return to the tab also clears it. A rename made while the network is still cut recovers too. Introduced: the lasting false sentence, this branch (with the round-1 versions of the three changed source files, the same probe shows no sentence). The missing read is pre-existing. Fix size: not measured | FAIL (blocking) |
| A02 | Behaviour 8 | A bar's capacity is named as its form names it | S/components/molecules/refused-change.core.ts:60 | `const isBarCapacity = root === 'bars' && name === 'capacity';` | PASS |
| A03 | Behaviour 8, creations | A creation saved again without a field it had clears its refusal | S/lib/outbox-rows.core.ts, `identifySending` | `? (readCreatedId(change) ?? change.body)` leaves the field names out. Every kept `POST` whose path names no row accepts an `id` (listed by probe), so the change to `readRowFields` alters none of them | PASS |
| A04 | Quality pass 8 | A deleted record is said without naming a member | S/i18n/en.json:265 | `"readGone": "Something on this page cannot be found. It may have been deleted."` The French text holds 70 characters, under the 80 of the plan | PASS |
| A05 | Commit message | A copy whose last read failed "is read again at the next opening" | S/lib/queries/cache-write.queries.ts:19 | `const wasStale = query?.state.isInvalidated === true \|\| query?.state.status === 'error';` | PASS |
| A06 | Behaviour 6, amended | "The comment field of a take stays open, because each comment is a row of its own" | S/refused-forms.test.tsx:214 | the walk of the creation forms finds `comments` as the only field open during a creation | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A01, a refused mastery score is lost | `ec35a7580` S/lib/typed-texts.core.ts:59 adds `'score'`, S/components/molecules/refused-change.core.ts:48 adds `score: 'mastery.score'`. Probe: the notice of a refused `{ memberId, instrumentId, score: 9 }` reads "The server refused a change. Mastery", then "Mastery score 9". The cell is not named, and the spec asks for the number | PASS |
| R02 | D01, the test excused `score` | `ec35a7580` S/lib/kept-routes.test.ts drops `score` from `NUMBERS_NEVER_SHOWN`, so "shows a number a member types, unless it is hidden with a reason" fails if `score` leaves `TYPED_NUMBERS` | PASS |
| R03 | A02, friends listed without names. Dismissed in the commit message: "the notice reads no member list, and the spec asks for the numbers typed" | Both claims hold. `RefusedChangeNotice.tsx`, `RefusedChanges.tsx` and `RefusalReason.tsx` hold no query and no member, and behaviour 8 says "every word, link, address and number typed" | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 16 changed `.ts` and `.tsx` files | exit 0, no output | PASS |
| B02 | No type assertion but `as const` and `as unknown`, no `any` | grep on the changed files, except the two page tests, whose diff was read | only `as const`, and `any` in prose | PASS |
| B03 | Standards checklist | the changed source files read in full against the `reviewer` bullets | no finding | PASS |

## C. Tests pass

Node here is v22.24.0, where the repository asks for 24 or more.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed 10f3f9a36779559b7fc60fb0d24f4b327e7ed9bc --coverage --reporter=verbose`: 164 files and 1618 tests passed, coverage 100. `FailureNotice.test.tsx`, `failure-notice.core.test.ts`, `kept-routes.test.ts`, `outbox-rows.core.test.ts`, `cache-write.queries.test.ts`, `refused-change.core.test.ts`, `typed-texts.core.test.ts` and `refused-forms.test.tsx` ran | 0 | PASS |
| C02 | @borso-app/pragma | e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/pragma | `scripts/mutate-changed.sh 10f3f9a36779559b7fc60fb0d24f4b327e7ed9bc apps/pragma`: 4 files, 498 mutants killed, 0 survived, score 100 | 0 | PASS |
| C04 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run typecheck` | 0 | PASS |
| C05 | whole repository | `pnpm exec knip` | 0 | PASS |
| C06 | @borso-app/pragma | every `*.utils.ts` under `api`, `domain`, `site` and `cdk` has a sibling test | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 11: a read dropped by the network is read again by itself, also when a change was written over the copy in between | None. "shows the saved copy while a read fails on the network, and reads again by itself" at S/lib/kept-writes.test.tsx:298 makes no change in between. "keeps telling a failed read when a change is written over the saved copy, until a read is answered" at S/components/organisms/FailureNotice.test.tsx:125 calls `client.refetchQueries` itself, so it does not see that nothing reads again | FAIL (blocking) |
| D02 | The sentence stays after a write and leaves with an answer | Same FailureNotice test, `expect(readAlerts()).toEqual([READ_FAILED]);` then `await waitFor(() => expect(readAlerts()).toEqual([]));` | PASS |
| D03 | A write is not an answer of the server | "is not so for a read that failed, nor for a change written over the copy" in S/lib/failure-notice.core.test.ts, `expect(await listAnswers((client) => client.setQueryData(['a'], []))).toEqual([]);` | PASS |
| D04 | A copy whose last read failed is read again later | "leaves an entry whose last read failed to be read again" at S/lib/queries/cache-write.queries.test.ts:46, `expect(queryClient.getQueryState(LIST_KEY)?.isInvalidated).toBe(true);` | PASS |
| D05 | A creation saved again without a field clears its refusal | "goes once the same creation goes through, whatever was picked or left out in between" at S/lib/outbox-rows.core.test.ts:325. The refused body now has a `dueDate` and the test ends on `toEqual([refused])` | PASS |
| D06 | A number is named as its own form does | "names a number as its own form does" at S/components/molecules/refused-change.core.test.ts:21, `expect(selectNumberLabelKey('bars', 'capacity')).toBe('bars.capacity');` | PASS |
| D07 | A deleted record is said without naming a member | "says that a deleted record cannot be found, without blaming the connection" in S/components/organisms/FailureNotice.test.tsx, `'Something on this page cannot be found. It may have been deleted.'` | PASS |
| D08 | The comment field stays open | "takes no text a creation on its way would lose, except the next comment of a take" at S/refused-forms.test.tsx:214, `toEqual(['comments'])` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Database writes and server state | Does the diff write to a database or keep state in a server process? | No. The commit changes no file under `apps/pragma/api` or `apps/pragma/domain`, and adds no module-level variable | PASS |

## Blocking findings

- A01 — After a dropped read, a change saved before the automatic retry stops that retry. The screen then keeps saying the data could not be loaded, with a good network, until the member leaves the tab or the browser fires `online`.
- D01 — No test makes a change between a dropped read and its automatic retry.

## Non-blocking findings

- None.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- A read answered 500 is never retried on a timer, by design of `selectNetworkRetryDelay`. Its sentence now also outlives a change made over the copy. Is that wanted, since the spec promises a new read only for a network failure?
- In the probe, a live-update socket was not running. Would its reconnection read the list again in the case of A01? It would only help when the socket dropped too.

## Verdict: FAIL
