# Technical validation — An action made offline fails at once, and says so

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none
- Branch: claude/pensive-ptolemy-ardt4u
- Base: 8304e46c5910f908f3aa2baf899cec9dad5ad456
- Run at: 2026-12-27T08:08:46Z
- Round: 1
- Reviewed: dab74bc562d3274c9e069238c2db5bd8188709c1
- Touched workspaces: `@borso-app/last-loop-lepin`

This is a round 1 on the revision made since [`technical-validation-2026-12-27-1500.md`](technical-validation-2026-12-27-1500.md), a round 2 that passed. The base is its `Reviewed:` line. The revision is two commits. `95341af0c` records that report. `dab74bc56` adds two lines to one test file, `apps/last-loop-lepin/site/src/offline-writes.test.tsx`, and no shipped code changes. Every other row of the spec stands in the earlier reports. No commit message dismisses a finding.

0 use cases routed to /visual-validation; the revision changes no screen.

In the tables, `TEST` is `apps/last-loop-lepin/site/src/offline-writes.test.tsx`. A « probe » puts a defect in the code and runs `TEST` against it. « Before » is `TEST` without the two new lines. Every probe was undone.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | O1 | The tests still run with `networkMode: 'always'` for every mutation | TEST:251-252 | `const { queries, ...defaults } = queryClient.getDefaultOptions();` then `queryClient.setDefaultOptions({ ...defaults, queries: { ...queries, retryDelay: 0 } });`. The `mutations` defaults and `retry: 1` are spread back. Only the pause changes | PASS |
| A02 | Out of scope, "Reads, which still wait for the network" | The application keeps its own pause before it tries a read again | `apps/last-loop-lepin/site/src/lib/query-client.setup.ts` | The file is not in the diff. `retryDelay: 0` is set in `TEST` alone | PASS |
| A03 | Message of `dab74bc56` | "Twenty tests each waited one second" | TEST | Before, exactly 20 tests took between 1016 and 1172 ms, and none does now. The tests of the file take 7.0 to 7.2 s here over five runs, against 27.4 s before. The CI gate, `scripts/test-file-share.setup.ts`, reads a file only past 30 s | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist, the `reviewer` bullets | No source file, `VOCABULARY.md` or `INVARIANTS.md` changed. Of the bullets of `docs/standards/10-testing.md`, the names of the tests did not change | No finding | PASS |
| B02 | Only `as const` and `as unknown`, no `any` | `grep -nwE 'any\|as'` on TEST | Only `as const` in code | PASS |
| B03 | Lint, types and unused code | `scripts/pre-push-passed.sh 8304e46c5910f908f3aa2baf899cec9dad5ad456` | Printed `typecheck-last-loop-lepin knip architecture-externals oxlint tests-last-loop-lepin commitlint` | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:core --changed 8304e46c5910f908f3aa2baf899cec9dad5ad456 --coverage --reporter=verbose`; 1 file, `site/src/offline-writes.test.tsx`, 80 tests. Pre-push also printed `tests-last-loop-lepin`. The coverage table is empty, because no source file changed | 0 | PASS |
| C02 | @borso-app/last-loop-lepin | The same file run 5 times on an idle machine, then 3 times with 8 busy loops on 4 cores, to look for a test the shorter pause makes flaky; 80 of 80 each time | 0 | PASS |
| C03 | @borso-app/last-loop-lepin | e2e | not run: no api/ or domain/ file changed | PASS |
| C04 | @borso-app/last-loop-lepin | a sibling test for every `*.utils.ts` | no `*.utils.ts` changed; the row stands in the last report | PASS |

## D. Test coverage of spec

The rows are the claims of G14 and G17 whose tests wait for a refused read, because the revision changes when that refusal arrives.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | G14, the page of a runner does not announce as none what was never read | `'does not count the punches of a runner while they are not read'`, `expect(await screen.findAllByText(loading)).toHaveLength(2);`. Probe `!isPending` in place of `data !== undefined` in `RunnerProfilePage.tsx`: red now, green before. The revision makes this test stronger | PASS |
| D02 | G14, the runners tab | `'does not announce as none, on « %s », what is not read'`, TEST:524, `expect(await screen.findByText(said)).toBeDefined();`. The same probe in `RunnerAdminPanel.tsx`: red now, green before | PASS |
| D03 | G14, the punch, withdrawal, corrections and editions tabs | The same test, and `'does not say in the corrections that a runner has no punch while they are not read'`. The same probe in `AdminPage.tsx` (edition, standings) and `CorrectionPanel.tsx` (runners, punches): red each time | PASS |
| D04 | G14, "What was read once stays when a later read fails" | `'keeps on %s what was read of %s when a later read fails'`, `expect(screen.queryByText(french.spectator['server-unreachable'])).toBeNull();`. Probe `isError` in place of `isLoadingError` in `SpectatorPage.tsx`: red | PASS |
| D05 | G17, the race page reads « Chargement… » until it is read | `'says that %s is loading until its race is read'`, `expect(await screen.findByText(loading)).toBeDefined();`. Probe `isReading={false}` in `SpectatorPage.tsx`: red | PASS |
| D06 | G14, the archives, once the read of the editions is refused | `'does not announce that no race is archived while the editions are not read'`, TEST:582, looks before the refusal arrives. **Case:** write `isRead={!editionList.isPending}` at `ArchivesPage.tsx:29`. A refused `/api/editions` then announces that no race is archived, and the 80 tests stay green. With `await untilDrawn();` before the first `expect`, the correct code passes and this defect is red. The code is right today. Introduced: this branch, before this revision. Fix size: one line | FAIL (non-blocking) |
| D07 | G14 and G17, « Inscriptions », once the read of the settings is refused | `'does not announce as none, on « %s », what is not read'`, the case of TEST:521, has the same gap. **Case:** write `isRead={!settings.isPending}` at `RegistrationConfigPanel.tsx:25`. A refused read of the settings then leaves an empty tab without « Chargement… », and the 80 tests stay green. With `await untilDrawn();` before the `findByText(said)` of that test, the correct code passes and this defect is red. The code is right today. Introduced: this branch, before this revision. Fix size: one line | FAIL (non-blocking) |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None | Does the revision write to a database or keep state? | `git diff --stat 8304e46c5910f908f3aa2baf899cec9dad5ad456 HEAD` lists one test file, one report, the friction log and the hook counts. The options set on the shared `queryClient` stay inside `TEST`, the one file that sets `retryDelay` on it | PASS |

## Blocking findings

- None.

## Non-blocking findings

- D06 — the test of the unread archives looks before the read is refused, so it misses a page that announces no archive after the refusal.
- D07 — the test of the unread « Inscriptions » has the same gap, so it misses an empty tab after the refusal.

## Notes

- The time of the file on CI was not measured here. From 34 s before, as the commit message says, it should fall by about 20 s, which is under the 30 s of the gate. This is inferred.
- The browser suites were not run here. They are CI's.

## Verdict: PASS
