# Technical validation — An action made offline fails at once, and says so

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none
- Branch: claude/pensive-ptolemy-ardt4u
- Base: bfb447707c06cae6593854e1380625349d9599c3
- Run at: 2026-12-27T08:50:50Z
- Round: 1
- Reviewed: b0c5d23060396eb06f2da3965774c8e2950efb1a
- Touched workspaces: `@borso-app/archipel`

This is a round 1 on the revision made since [`technical-validation-2026-12-27-1600.md`](technical-validation-2026-12-27-1600.md), a round 1 that passed. The base is its `Reviewed:` line. The revision is one commit, `b0c5d2306`. It changes one browser test helper, `apps/archipel/browser/table-content.test-utils.ts`, records that report, and adds lines to the friction log and the hook counts. No shipped code changes, and no claim of the spec is touched. Every row of the spec stands in the earlier reports. The previous report has no finding, and no commit message dismisses one.

0 use cases routed to /visual-validation; the revision changes no screen.

In the tables, `TEST` is `apps/archipel/browser/table-content.test-utils.ts`. « Slowed 12 times » means `Emulation.setCPUThrottlingRate` at 12, set for the run on each page the tests open. A « probe » puts a defect in the code and runs the panel tests against it. Every probe was undone, and `git status` was clean after them.

## A. Correctness vs spec

The spec names nothing in this revision, so the rows are the claims of the commit message.

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Message of `b0c5d2306` | The panels are measured once they show the awards | TEST:282 | `await expect.poll(shown, { timeout: 10_000 }).toEqual(expected);` stands before `measurePanels` at TEST:284 | PASS |
| A02 | Message of `b0c5d2306` | The panels are measured once they are still | TEST:283 | `await waitUntilStill(table.page);`, which awaits `finished` of every ending animation of `document.getAnimations()` (TEST:200-206). The size of the mark follows from the same render as the awards (`OpponentPanel.tsx:40`, `const isOnTwoLines = !isWide && awards.length > 1;`), and its change runs as a CSS transition of 1 ms under reduced motion (`tokens.css:690`) | PASS |
| A03 | Message of `b0c5d2306` | On a slow processor the old test fails and the new one passes | TEST:274-283 | Slowed 12 times, on the phone file. Old lines: exit 1, the case of 6 seats is red with `expected +0 to be 1`, the cases of 4 and 5 seats pass, one run. New lines: 3 of 3 cases pass, in three runs on the phone and two on the desktop | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist, the `reviewer` bullets | No source file, `VOCABULARY.md` or `INVARIANTS.md` changed. Of the bullets of `docs/standards/10-testing.md`, no test name changed and no journey was added | No finding | PASS |
| B02 | Only `as const` and `as unknown`, no `any` | `grep -nw any` on TEST, and the added lines read | One match, a word in a test name at line 342. The added lines hold no assertion | PASS |
| B03 | Lint, types and unused code | `scripts/pre-push-passed.sh bfb447707c06cae6593854e1380625349d9599c3` | Printed `typecheck-archipel knip architecture-externals oxlint tests-archipel commitlint` | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run test:browser` on `browser/table-content.{phone,tablet,laptop,desktop}.browser.test.ts`, the four files that import TEST, with `--reporter=verbose`; 4 files, 60 tests passed | 0 | PASS |
| C02 | @borso-app/archipel | The phone and desktop files whole, slowed 12 times; 15 of 15 each | 0 | PASS |
| C03 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run test:core --changed bfb447707c06cae6593854e1380625349d9599c3 --coverage --reporter=verbose` | 0 | not a proof: « No test files found », because no core test imports TEST. C01 is the run that covers the change |
| C04 | @borso-app/archipel | e2e | not run: no api/ or domain/ file changed | PASS |
| C05 | @borso-app/archipel | a sibling test for every `*.utils.ts` | no `*.utils.ts` changed; the row stands in an earlier report | PASS |

## D. Test coverage of spec

The revision changes how one test waits. The rows check that this test still catches what it caught before. All are the test `'keeps the coin, the turn, the awards and the cards of each panel apart, with %s seats'`, TEST:264, on the phone.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | The parts of a panel do not overlap or spill | TEST:287, `expect(panels.flatMap(({ faults }) => faults)).toEqual([]);`. Probe: the turn mark and the awards never shrink on two lines (`OpponentPanel.tsx:98,104`). 3 of 3 cases red | PASS |
| D02 | The holder shows each award. The assertion on `awards` was removed and moved into the poll | TEST:282. Probe: a panel draws two awards at most. 3 of 3 red, `awards: 2` where 3 is expected | PASS |
| D03 | Only the seat that plays has the mark. The assertion on `marks` was removed and moved into the poll | TEST:282. Probe: the mark is drawn on seat 2. 3 of 3 red | PASS |
| D04 | No state is measured in place of the one before it | **structural:** TEST:278-281. From the second step on, each step expects a number of awards or a holder that differs from the step before, so the poll cannot pass on the former drawing | PASS |

The poll is stricter than what it replaces. It also refuses an award on a seat that holds none.

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None | Does the revision write to a database or keep state? | `git log --stat bfb447707c06cae6593854e1380625349d9599c3..HEAD` lists one test helper, one report, the friction log and the hook counts | PASS |

## Blocking findings

- None.

## Non-blocking findings

- None.

## Notes

- The commit message says the old test « failed each time » when slowed 12 times. Here the old lines were run once that way. The file was red, by one of its three cases.
- `show()` still waits a fixed 100 ms (`apps/archipel/browser/browser-table.test-utils.ts:133`), and other tests rely on it, such as the count of walled cities read at once at TEST:352. Could one of them fail on a slow runner for the same cause? No failing case was found. Slowed 12 times, the phone and desktop files of `table-content` and `board-size` all passed. Slowed 25 times, no test had failed when the run was stopped at its limit of 280 s, before its end.
- The whole browser suite was not run here. It is CI's.

## Verdict: PASS
