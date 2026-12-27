# Technical validation — An action made offline fails at once, and says so

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none
- Branch: claude/pensive-ptolemy-ardt4u
- Base: dab74bc562d3274c9e069238c2db5bd8188709c1
- Run at: 2026-12-27T08:16:46Z
- Round: 1
- Reviewed: bfb447707c06cae6593854e1380625349d9599c3
- Touched workspaces: `@borso-app/last-loop-lepin`

This is a round 1 on the revision made since [`technical-validation-2026-12-27-1530.md`](technical-validation-2026-12-27-1530.md), a round 1 that passed. The base is its `Reviewed:` line. The revision is one commit, `bfb447707`. It adds two lines to one test file, `apps/last-loop-lepin/site/src/offline-writes.test.tsx`, and records that report. No shipped code changes. Every other row of the spec stands in the earlier reports. No commit message dismisses a finding. The two non-blocking findings of that report, D06 and D07, are the subject of the commit and are checked again below.

0 use cases routed to /visual-validation; the revision changes no screen.

In the tables, `TEST` is `apps/last-loop-lepin/site/src/offline-writes.test.tsx`. A « probe » puts a defect in the code and runs `TEST` against it. Every probe was undone, and `git status` was clean after them.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | G14, the archives | Editions never read are not announced as none | `apps/last-loop-lepin/site/src/routes/ArchivesPage.tsx:24,29` | `<Show when={editionList.data !== undefined}>` and `<WhenRead isRead={editionList.data !== undefined}>`. Unchanged by the revision | PASS |
| A02 | G17, « Inscriptions » | It reads « Chargement… » until it is read | `apps/last-loop-lepin/site/src/components/organisms/RegistrationConfigPanel.tsx:25` | `<WhenRead isRead={settings.data !== undefined}>`. Unchanged by the revision | PASS |
| A03 | Message of `bfb447707` | Both tests now look after the read is refused | TEST:527, TEST:585 | `await untilDrawn();` stands before the first `expect` of each. The probes of D01 and D02 turn red, where the previous report measured them green | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist, the `reviewer` bullets | No source file, `VOCABULARY.md` or `INVARIANTS.md` changed. Of the bullets of `docs/standards/10-testing.md`, no test name changed and no journey was added | No finding | PASS |
| B02 | Only `as const` and `as unknown`, no `any` | `grep -nwE 'any\|as'` on TEST | Only `as const` in code, lines 408 and 423. The other two matches are words in test names | PASS |
| B03 | Lint, types and unused code | `scripts/pre-push-passed.sh dab74bc562d3274c9e069238c2db5bd8188709c1` | Printed `typecheck-last-loop-lepin knip architecture-externals oxlint tests-last-loop-lepin commitlint` | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:core --changed dab74bc562d3274c9e069238c2db5bd8188709c1 --coverage --reporter=verbose`; 1 file, `site/src/offline-writes.test.tsx`, 80 tests. Pre-push also printed `tests-last-loop-lepin`. The coverage table is empty, because no source file changed | 0 | PASS |
| C02 | @borso-app/last-loop-lepin | The same file run 3 times with 8 busy loops on 4 cores, to look for a flaky test; 80 of 80 each time | 0 | PASS |
| C03 | @borso-app/last-loop-lepin | e2e | not run: no api/ or domain/ file changed | PASS |
| C04 | @borso-app/last-loop-lepin | a sibling test for every `*.utils.ts` | no `*.utils.ts` changed; the row stands in an earlier report | PASS |

## D. Test coverage of spec

The rows are the claims of G14 and G17 that the two changed tests hold.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | G14, the archives, once the read of the editions is refused (D06 of the previous report) | `'does not announce that no race is archived while the editions are not read'`, TEST:583, `expect(await screen.findByText(loading)).toBeDefined();` and `expect(screen.queryByText(french.archives.empty)).toBeNull();`. Probe `isRead={!editionList.isPending}` at `ArchivesPage.tsx:29`: this test alone is red, also under load | PASS |
| D02 | G17, « Inscriptions », once the read of the settings is refused (D07 of the previous report) | `'does not announce as none, on « %s », what is not read'`, TEST:524, `expect(await screen.findByText(said)).toBeDefined();`. Probe `isRead={!settings.isPending}` at `RegistrationConfigPanel.tsx:25`: the case « Inscriptions » alone is red, also under load | PASS |
| D03 | G14, the count of the archives is left out | The test of D01, `expect(screen.queryByText(/^0 édition/)).toBeNull();`. Probe `when={!editionList.isPending}` at `ArchivesPage.tsx:24`: red | PASS |
| D04 | G14, the punch, withdrawal, setup, runners, corrections and registrations tabs, whose cases share the test of D02 | The test of D02, `expect(screen.queryByText(unsaid)).toBeNull();`. Probe `!isPending` in place of `data !== undefined` in `AdminPage.tsx` (edition, standings), `RegistrationsPanel.tsx`, `CorrectionPanel.tsx` (runners) and `RunnerAdminPanel.tsx`: red each time | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None | Does the revision write to a database or keep state? | `git diff dab74bc562d3274c9e069238c2db5bd8188709c1...HEAD --stat` lists one test file, one report and the hook counts | PASS |

## Blocking findings

- None.

## Non-blocking findings

- None.

## Notes

- The case of D04 for the counts of the events, « — » in the corrections, was not probed in this round. It passes.
- `untilDrawn` waits a fixed 50 ms. On a machine so slow that the refusal comes later, the two tests would still pass on correct code and could miss the defect. Under the load of C02 they caught it.
- The browser suites were not run here. They are CI's.

## Verdict: PASS
