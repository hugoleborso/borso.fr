# Defects found before the review

The operator asked for this kaizen on 2026-12-29: first one improvement on the
rework between implementation and merge and one on the hooks, then one kaizen per
problem the analysis had found. He then had every dantotsu redone, down to the way
of working, so rows that share a cause now share one dantotsu. Nothing merges
without him.

He gets a finished feature sooner when the first review passes. The next
maintainer inherits checks that were tried on the defects they refuse.

| # | Seen | Evidence | Decision |
| --- | --- | --- | --- |
| 01 | 128 of 308 blocking findings are a behaviour no test holds | the oldest December technical report of each feature, 81 failed out of 104, read on 2026-12-29 | dantotsu: a-line-could-go-with-every-test-green, for the 68 whose code is right |
| 02 | 18 of 27 shell gates had no test, and 3 accepted their own defect | `scripts/planted-defects.test.ts`, run before the fixes | dantotsu: the-case-stopped-showing-and-its-cause-stayed |
| 03 | Three hooks read the artifact or end-of-turn tools by a name this session does not have: `kaizen-sweep-is-seeded`, `mockup-reads-visual-rules`, `mockup-copy`. `screens-shown` did not count a page published by the new tools | the tools of the session of 2026-12-29: `WrapUp`, `mcp__claude-artifacts__guide`, `mcp__claude-artifacts__publish_files` | dantotsu: the-case-stopped-showing-and-its-cause-stayed. The hooks name an action, and one hook says which of them do nothing in the session |
| 04 | 8 hooks have no recorded firing | `node scripts/hooks/firings.ts report`, whose record starts on 2026-12-24 | kept. Five days of silence prove nothing. Two of the eight are in row 03, three were written on 2026-12-26 or later, `no-shared-checkout-switch` is silent in a cloud session by design, and `no-hand-drawn-art` and `subagent-no-staging` guard rare acts |
| 05 | 32 of 377 findings of the first visual reviews sit under a sentence of the spec whose test covers another situation | the oldest December visual report of each feature, 68 failed out of 86, read on 2026-12-29 | dantotsu: a-green-test-held-one-case-of-its-sentence. It holds by words only |
| 06 | 48 of the 92 dantotsus of December repeat the class of an earlier one | the entries of `docs/dantotsus/` dated December 2026, read on 2026-12-29 | dantotsu: the-case-stopped-showing-and-its-cause-stayed |
| 07 | 18 of the 47 red jobs of `main` come from one test that took longer than its limit in the mutation run of `main` alone | the 47 job logs of `full-suite` on `main`, 2026-11-26 to 12-29 | dantotsu: three-million-pixels-per-mutant, corrected |
| 08 | 8 copies of one logging module, and a leak corrected in one of them | `diff` between the copies, 2026-12-29 | dantotsus: eight-copies-of-one-logging-module and archipels-site-sent-no-event-to-sentry. Spec: `../one-logging-for-every-application/` |
| 09 | 8 of 120 findings of code that contradicts its spec show a send under a subject it was not about | the same December reports as row 01 | dantotsu: the-send-read-without-its-subject. Spec: `../sends-that-carry-their-subject/` |
| 10 | 18 of the 21 screen alarms of Pragma come from the script that places the tab bar: 6 real losses, 9 false alarms, 3 undecidable | each event of 2026-11-30 to 12-26 read in Sentry | dantotsu: the-tab-bar-moved-by-the-script-that-placed-it. Spec: `../../pragma/bottom-bars-placed-by-css/` |
| 11 | `main` takes a push no check has passed | ruleset 24956487 targets no branch | `docs/operator-backlog/main-ruleset-requires-ci-and-an-up-to-date-branch.md`, a setting of the operator |
| 12 | Six hooks judged the folder a command starts in, and not the one its `cd` reaches | a clean pull request refused in this session, for the uncommitted files of another checkout | dantotsu: the-case-stopped-showing-and-its-cause-stayed |
| 13 | 9 merges landed on a red `main` in December | the runs of `full-suite` and the merges of December, read on 2026-12-29 | dantotsu: the-inspection-that-came-after-the-merge, a proposal for the operator |
| 14 | 40 Sentry alerts open, 31 of them already repaired | each alert read in Sentry or in the sessions that saw it, 2026-12-29 | dantotsu: the-alerts-that-went-quiet-counted-as-solved |

## Behaviours

1. A new `scripts/gates/*.gate.ts` with no planted defect fails `scripts/gates/planted-defects.test.ts`, and so does a new `scripts/check-*.sh`.
2. Each gate is silent on its clean case and names its planted defect.
3. `scripts/wiring-survivors.sh <base> [<path>...]` cuts each statement, property, attribute, nested element, chained call, list item, value and condition, and each list a loop reads, on a changed line of every TypeScript file, whatever it is called. The implementer runs it on each slice.
   - Case: the file is under `apps/<app>/api/`. Its tests run against the app's local Postgres, one cut at a time.
   - Case: the changed line sits in the middle of a longer statement. The smallest piece that holds it is cut.
   - Case: a test fails once and passes the second time. The cut does not count as noticed.
4. It prints one line per cut no test would miss, the outermost one when they nest, and exits 1 when there is one.
   - Case: a changed file is not TypeScript, has nothing to cut, or its run stopped, or belongs to no tested workspace. It is named as not graded.
   - Case: a cut times out. Its line is named as not graded.
   - Case: no cut removes a changed line, such as the head of a `switch`. The line is printed, and the exit code stays the same.
5. The question step of `/specification` writes each settled situation as a `- Case:` line under its behaviour, and both validators give it a row. No tool reads the line.
6. The four hooks of row 03 answer to the old and the new tool names. A hook whose tools the session does not have is named at the end of a turn.
7. A gate that finds nothing to judge, or that cannot read what it judges, is refused unless it says why that is normal.
8. A dantotsu whose table of ways holds a `passes` row is open. A `refused` row names a mechanism that exists.
9. A TypeScript or JavaScript file added to an application, with a function, a class or a table of values, and identical to one of another application, is refused at the commit and in CI.
   - Case: a configuration at the root of an application, a stylesheet, or a table that imports from its application. It is accepted.
10. A hook judges a command in the checkout its `cd` reaches. A move it cannot read, as `cd ~/x`, leaves it on the last folder it could read.
   - Case: a merge. The checkout the call starts in is judged too, because the merge ends the container that holds both.

## Success

| Figure | Before | Target | Read with |
| --- | --- | --- | --- |
| Blocking « test coverage of spec » findings in first technical reviews | 128 in 81 failed first reports, 1.6 each, December 2026 | 0.8 each, a guess | the blocking D rows of the oldest report in each `docs/features/*/*/validation/` |

## Out of scope

- A hook that refuses a pull request whose wires were not graded. The list has to prove useful first.
- The 60 findings of row 01 whose behaviour is also wrong. A test written from the same reading of the spec repeats the error.
