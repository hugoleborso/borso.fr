# Technical validation — A screen shows the failure and the wait of the send it is about

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1)
- Branch: claude/quirky-darwin-wbesov
- Base: d59f973851bea605a4ad6d3605e23f22aeb0392e
- Run at: 2026-12-29T22:00:00Z
- Round: 1
- Reviewed: 6461a2cfb11c70fb9199c4fcc1dac63823bdb7e7
- Touched workspaces: @borso-app/last-loop-lepin. Talos does not change in this range.

This is round 1 on the revision made since `technical-validation-2026-12-29-2200.md`, a round 2 that failed. It reads the one commit `6461a2cfb`. For this spec, that commit adds one test and rewrites one sentence of *Decided while building*. The other rows stand in the earlier reports and are left out. The check on repeated files belongs to the two other specs of the commit.

No commit message dismisses a finding. 0 use cases routed to /visual-validation; out of scope for this report.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Decided, amended | "A decision of Talos being recorded holds its row in the history too, so a row never offers to take back what is not recorded yet" | apps/talos/site/src/components/organisms/ProposalHistorySheet.tsx:32 and its button | `const slugsBeingWritten = useProposalsBeingWritten();` then `isDisabled={slugsBeingWritten.has(proposal.slug)}`. The set reads `proposalKeys.writes()`, the prefix of both `decision()` and `cancellation()` (lib/queries/proposals.queries.ts:26-28) | PASS |
| A02 | Decided, amended | "The order at the server does not depend on it, because both writes share one scope and leave one after the other" | apps/talos/site/src/lib/queries/proposals.queries.ts:93, :130 | `scope: PROPOSALS_WRITE_SCOPE,` on both mutations, with `const PROPOSALS_WRITE_SCOPE = { id: 'proposals-writes' } as const;` at :21. The 2200 report replayed the order on the real hooks, and this code has not changed since | PASS |

## Findings of the previous report

| # | Earlier row | Fixed by | Verdict |
|---|---|---|---|
| R01 | R01 of 2200 (blocking), the held row of Talos was justified by a race that cannot happen | `6461a2cfb` spec/spec.md:55. The false reason is gone, and the new one holds (A01, A02) | PASS |
| R02 | D07 of 2200 (non-blocking), no test saw `cancelQueries` removed | `6461a2cfb` apps/last-loop-lepin/site/src/routes/follow-stars.test.tsx:247 (D01) | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist | files in scope | The range changes no source file under `apps/` or `infra/` other than a test, and no `VOCABULARY.md` or `INVARIANTS.md` | PASS |
| B02 | Type assertions limited to `as const` and `as unknown`, no `any` | the added test read in full | It has neither | PASS |
| B03 | Lint and types | `pnpm exec oxlint` on the test, `pnpm --filter @borso-app/last-loop-lepin run typecheck` | exit 0, 0 | PASS |

## C. Tests pass

`scripts/pre-push-passed.sh d59f973851bea605a4ad6d3605e23f22aeb0392e` printed nothing and exited 1, so the tests ran here.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:core --changed d59f973851bea605a4ad6d3605e23f22aeb0392e --coverage --reporter=verbose`: 1 file, `follow-stars.test.tsx`, 14 tests. Its coverage summary is empty (0/0), so it measures nothing | 0 | PASS |
| C02 | @borso-app/talos | not run: no file of the workspace changed in the range | n/a | PASS |
| C03 | both | e2e: not run: no api/ or domain/ file changed | n/a | PASS |
| C04 | both | every `*.utils.ts` has a sibling `*.utils.test.ts` (loop over `find`) | no file missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 17. A list being read meanwhile takes no follow off, when the page is left before the answer | `keeps a follow answered after its page was left, before a reading that left first`, apps/last-loop-lepin/site/src/routes/follow-stars.test.tsx:247, `expect(client.getQueryData(['follows', SLUG])).toEqual({ runnerSlugs: ['chloe', 'alice'] });` :255. Run with the `cancelQueries` line deleted: this test alone fails, `expected { runnerSlugs: [ 'chloe' ] }` | PASS |
| D02 | Decided. The history holds the row whose decision is being recorded | `holds in the history the decision being recorded alone`, apps/talos/site/src/components/organisms/ProposalBoard.test.tsx:378, `expect(heldTitles).toEqual([expect.stringContaining('Réserver la salle')]);` :402. Unchanged, and not run again here | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep state? | `git log --stat d59f97385..HEAD` lists one site test, one quality script with its test, and documents. No `*.service.ts`, `*.repository.ts` or `*.controller.ts` | PASS |

## Blocking findings

- none

## Non-blocking findings

- none

## Notes

- none

## Verdict: PASS
