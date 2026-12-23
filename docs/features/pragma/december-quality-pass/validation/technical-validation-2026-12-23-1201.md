# Technical validation — pragma stays in place on a phone, calls less and goes back where it should

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none, a Tier 1 change
- Branch: claude/pensive-gates-gch1fz
- Base: 877a37b72b1e6b61272c3ca6ae7b3aa8d160ba46
- Run at: 2026-12-23T12:14:40Z
- Round: 2
- Reviewed: fbbae1fbf82ae9f3eff36d40980211a2fba99fd3
- Touched workspaces: @borso-app/pragma (site only)

0 use cases of this round routed to /visual-validation; out of scope for this report.

**Scope of this review.** The diff since the reviewed SHA of [round 1](technical-validation-2026-12-23-1136.md). `0adedc944` is the one commit that changes code, in four files of the pragma site. The two others record reviews and edit the spec of `writes-survive-the-network`, which I read and did not grade. No commit message dismisses a finding of round 1. There is no merge in the range.

**Probe.** A temporary test, deleted since, rendered the real `useUpcomingConcerts` on the real query client, presence watcher and live invalidation, with `fetch` and `WebSocket` stubbed. The network is down when the page opens, nobody touches the page for more than nine minutes, the network returns, then one `pointerdown`. Each case ran in its own process, with and without the call to `readAgainWhenMemberReturns`.

| Case | Reads while away | Reads in the 2 s after the touch | Final status |
|---|---|---|---|
| Visitor, with the fix | 0 | 1 | success |
| Visitor, without the call | 0 | 0 | error |
| Member whose socket never opened, with the fix | 0 | 1 | success |
| Member whose socket never opened, without the call | 0 | 0 | error |

## A. Correctness vs spec

Paths are under `apps/pragma/`.

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 4 | "Coming back to the page still shows current concerts. The first touch […] refreshes it", after a read the network dropped | site/src/lib/query-client.setup.ts:60-70, site/src/main.tsx:33 | `if (!isBack) return;` then `void queryClient.refetchQueries({ type: 'active', predicate: isDroppedByNetwork }, { cancelRefetch: false });`, started by `readAgainWhenMemberReturns();`. Both probe cases end in success | PASS |
| A02 | Behaviour 4 | An untouched page still does not ask for the upcoming concerts | site/src/lib/queries/network-retry.core.ts:14 | `if (!isMemberPresent \|\| !isDroppedByNetwork(read)) return false;`. By probe, 0 reads in the nine minutes away, in all four cases | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A06 | `0adedc944` apps/pragma/site/src/lib/query-client.setup.ts:60. The two failing cases of the row, a visitor and a member whose first socket opens on return, each send 1 read and succeed | PASS |
| R02 | D15 | `0adedc944` apps/pragma/site/src/lib/query-client.setup.test.ts:239. The manual `invalidateQueries` is gone. With the refetch removed from the code, the test fails with `expected "vi.fn()" to be called 1 times, but got 0 times` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the four changed files | exit 0, no output | PASS |
| B02 | Type assertions limited to `as const` and `as unknown`, no `any` | grep on the same files | `any` and `as` appear in test titles only | PASS |
| B03 | Standards checklist | `query-client.setup.ts`, `network-retry.core.ts` and `main.tsx` read in full against the `reviewer` bullets. No `VOCABULARY.md` or `INVARIANTS.md` changed | no finding | PASS |

## C. Tests pass

`<reviewed-sha>` is `877a37b72b1e6b61272c3ca6ae7b3aa8d160ba46`.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed <reviewed-sha> --coverage --reporter=verbose`: 15 files, 129 tests, 100 % coverage, with `query-client.setup.test.ts` and `network-retry.core.test.ts` | 0 | PASS |
| C02 | @borso-app/pragma | e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/pragma | `scripts/mutate-changed.sh <reviewed-sha> apps/pragma/site/src/lib/queries/network-retry.core.ts`: 8 mutants killed, 0 survive | 0 | PASS |
| C04 | @borso-app/pragma | Every `*.utils.ts` has a sibling `*.utils.test.ts` | none missing | PASS |

## D. Test coverage of spec

Paths are under `apps/pragma/`.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 4: coming back after a dropped read reads it again at the first gesture | `is asked again while a member is there, never after nine minutes without a gesture, and again at their first gesture` at site/src/lib/query-client.setup.test.ts:239. Assertion at :256, right after the touch: `expect(read).toHaveBeenCalledTimes(1)` | PASS |
| D02 | 4: an untouched page stops asking | Same test, before the touch: `expect(read).not.toHaveBeenCalled()` after a second absence delay | PASS |
| D03 | The return asks again only for what the network dropped, not for what the server refused | `is not asked again when the member comes back` at site/src/lib/query-client.setup.test.ts:264. Assertion at :276: `expect(read).toHaveBeenCalledTimes(1)`. With the predicate removed from the code, the full file fails, got 2 calls | PASS |
| D04 | The test of D03 holds when it runs alone | The listener it needs is registered by `beforeAll(readAgainWhenMemberReturns)` at :227, inside another `describe`. Failing case: remove `predicate: isDroppedByNetwork` from the code and run the file with `-t 'is not asked again when the member comes back'`. The test passes, 1 passed and 15 skipped, where it should fail. CI runs the whole file, so the gate holds today | FAIL (non-blocking) |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None | Does the round write to a database or keep server state? | `git diff --stat <reviewed-sha> HEAD -- apps/pragma/api apps/pragma/domain` prints nothing | PASS |

## Blocking findings

- none

## Non-blocking findings

- D04 — the test of a refused read depends on a listener another `describe` registers, so it proves nothing when run alone. Registering the listener once at the top of the file would close it.

## Notes

- No test imports `main.tsx`, so none fails if the call at line 33 is removed. The probe without that call shows the defect of round 1 comes back. Is reading the entry file enough there, as for the other starters it calls?
- Round 1 asked whether an untouched page is an exception to behaviour 11 of `writes-survive-the-network`. That spec now says so: "A page nobody has touched for nine minutes waits for the next gesture, then reads at once."
- `0adedc944` names A08, B03 and D11, which are rows of the `writes-survive-the-network` report. They describe the same defect as A06 and D15 here.

## Verdict: PASS
