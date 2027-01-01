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
| 01 | 128 of 308 blocking findings are a behaviour no test holds | the oldest December technical report of each feature, 81 failed out of 104, read on 2026-12-29 | dantotsu: a-name-moved-no-decision, for the 68 whose code is right |
| 02 | 18 of 27 shell gates had no test, and 3 accepted their own defect | `scripts/planted-defects.test.ts`, run before the fixes | dantotsu: the-case-stopped-showing-and-its-cause-stayed |
| 03 | Three hooks read the artifact or end-of-turn tools by a name this session does not have: `kaizen-sweep-is-seeded`, `mockup-reads-visual-rules`, `mockup-copy`. `screens-shown` did not count a page published by the new tools | the tools of the session of 2026-12-29: `WrapUp`, `mcp__claude-artifacts__guide`, `mcp__claude-artifacts__publish_files` | dantotsu: the-case-stopped-showing-and-its-cause-stayed. The hooks name an action, and one hook says which of them do nothing in the session |
| 04 | 8 hooks have no recorded firing | `node scripts/hooks/firings.ts report`, whose record starts on 2026-12-24 | kept. Five days of silence prove nothing. Two of the eight are in row 03, three were written on 2026-12-26 or later, `no-shared-checkout-switch` is silent in a cloud session by design, and `no-hand-drawn-art` and `subagent-no-staging` guard rare acts |
| 05 | 32 of 377 findings of the first visual reviews sit under a sentence of the spec whose test covers another situation | the oldest December visual report of each feature, 68 failed out of 86, read on 2026-12-29 | dantotsu: a-name-moved-no-decision |
| 06 | 48 of the 92 dantotsus of December repeat the class of an earlier one | the entries of `docs/dantotsus/` dated December 2026, read on 2026-12-29 | dantotsu: the-case-stopped-showing-and-its-cause-stayed |
| 07 | 18 of the 47 red jobs of `main` come from one test that took longer than its limit in the mutation run of `main` alone | the 47 job logs of `full-suite` on `main`, 2026-11-26 to 12-29 | dantotsu: three-million-pixels-per-mutant, corrected |
| 08 | 8 copies of one logging module, and a leak corrected in one of them | `diff` between the copies, 2026-12-29 | dantotsu: a-new-application-was-a-copied-folder. Spec: `../one-logging-for-every-application/` |
| 09 | 8 of 120 findings of code that contradicts its spec show a send under a subject it was not about | the same December reports as row 01 | dantotsu: the-send-read-without-its-subject. Spec: `../sends-that-carry-their-subject/` |
| 10 | 18 of the 21 screen alarms of Pragma come from the script that places the tab bar: 6 real losses, 9 false alarms, 3 undecidable | each event of 2026-11-30 to 12-26 read in Sentry | dantotsu: the-tab-bar-moved-by-the-script-that-placed-it. Spec: `../../pragma/bottom-bars-placed-by-css/` |
| 11 | `main` takes a push no check has passed | ruleset 24956487 targets no branch | `docs/operator-backlog/main-ruleset-requires-ci-and-an-up-to-date-branch.md`, a setting of the operator |
| 12 | Six hooks judged the folder a command starts in, and not the one its `cd` reaches | a clean pull request refused in this session, for the uncommitted files of another checkout | dantotsu: the-case-stopped-showing-and-its-cause-stayed |
| 13 | 9 merges landed on a red `main` in December | the runs of `full-suite` and the merges of December, read on 2026-12-29 | dantotsu: the-inspection-that-came-after-the-merge, a proposal for the operator |
| 14 | 40 Sentry alerts open, 31 of them already repaired | each alert read in Sentry or in the sessions that saw it, 2026-12-29 | dantotsu: the-alerts-that-went-quiet-counted-as-solved |
| 15 | 357 decisions taken outside a pure file, in eight applications, the shared package, `infra/` and one script | `oxlint` with the rule and no exemption, 2026-12-29 | dantotsu: a-name-moved-no-decision |
| 16 | 17 places of six applications replaced a page already read by an error when its refresh failed. An Archipel game in progress could read as one that does not exist | each query state read while row 15 was converted | dantotsu: a-name-moved-no-decision |
| 17 | Talos's sign-in page showed its title alone once the first reading of the session had failed. The openings search of Borsouvertures lost its button to show every opening when the text typed was one accent | the same conversion | dantotsu: a-name-moved-no-decision |
| 18 | Ten adapters moved to `packages/shared` left their external systems undeclared in the maps. Four other dependencies had never been declared | `scripts/architecture/architecture-graph.ts --check-externals`, 2026-12-30 | the check follows the shared modules an application imports |
| 19 | A first reading that failed left no way to try again: blank account and organiser pages in Last Loop, a game said not to exist in Archipel, a sentence with no button in Pragma | the three technical reviews of 2026-12-30, in `validation/` | the retry of each reading is held by a test of its application |
| 20 | Talos measured a long name once per letter to cut each line of its graph. On one core with the longest names, the page answered nothing for 10 s in 7 runs of 7, and in none of 5 after | a red `screens (talos)` of CI, then a CPU profile | a test bounds the number of measures |
| 21 | `pnpm screens` showed each page a clock that never moved. The graph of Talos waits 1 ms before it lays its links, so the command had measured it without one link since #622 | the pictures of 2026-12-30, then the same page with a clock that runs | a test opens a page that waits on the clock |
| 22 | `pnpm screens` gave its unbroken names to every second item, and a sheet opens on the first. A name ran out of the password sheet of Last Loop, the recording sheet and the sketch clips of Pragma, and the lines of Borsouvertures. Two screens of Last Loop were a few pixels too tall | row D7 of the visual validation of 2026-12-30, then the nine walks | the first item now holds the unbroken name. The command names the password sheet when its fix is removed |
| 23 | 20 kaizens took a whole day, and one was accepted. The operator refused causal chains that told the day instead of the causes | his comments of 2026-12-30 and 31 | `.claude/workflows/kaizen.js`, its page in `scripts/kaizen/`, drawn with the two libraries of the ADR of 2026-12-30 |

## Behaviours

1. A new `scripts/gates/*.gate.ts` with no planted defect fails `scripts/gates/planted-defects.test.ts`, and so does a new `scripts/check-*.sh`.
2. Each gate is silent on its clean case and names its planted defect.
3. The four hooks of row 03 answer to the old and the new tool names. A hook whose tools the session does not have is named at the end of a turn.
4. A gate that finds nothing to judge, or that cannot read what it judges, is refused unless it says why that is normal.
5. A dantotsu whose table of ways holds a `passes` row is open. A `refused` row names a mechanism that exists.
6. A TypeScript or JavaScript file added to an application, with a function, a class or a table of values, and identical to one of another application, is refused at the commit and in CI.
   - A configuration at the root of an application, a stylesheet, or a table that imports from its application is accepted.
7. A hook judges a command in the checkout its `cd` reaches. A move it cannot read, as `cd ~/x`, leaves it on the last folder it could read.
   - For a merge, the checkout the call starts in is judged too, because the merge ends the container that holds both.
8. A calculation that combines two facts or orders two amounts, outside a `.core.ts` or a `.utils.ts`, is refused whatever name holds it. A fact is a value named as a claim, as standard 02 defines it. What each screen and each API answers is unchanged, rows 16, 17, 19 and 20 aside.
9. In every application, a refresh that fails leaves on screen the page already read. A first reading that fails shows its error and a way to try again.
   - A reading the page can do without, such as an alert switch, says nothing. A record that is gone offers no other try.
10. Talos's sign-in page offers « Réessayer » when the first reading of the session failed.
11. The openings search of Borsouvertures keeps its button to show every opening when the text typed holds no letter.
12. The offline changes of Pragma leave in order, keep what the server refused to be told, and come back after a reload, as before their code moved.
13. The `kaizen` workflow gives each subject one analysis, one challenge, one correction with its build, and one test by another agent. A subject set aside never holds the others back, and each friction ends in a piece or in `stuck`.
14. The kaizen page shows each cause with its code cut from git, the root on top and at the bottom of the chain, and a disagreement left with the challenger.

## Success

| Figure | Before | Target | Read with |
| --- | --- | --- | --- |
| Blocking « test coverage of spec » findings in first technical reviews | 128 in 81 failed first reports, 1.6 each, December 2026 | 0.8 each, a guess | the blocking D rows of the oldest report in each `docs/features/*/*/validation/` |

## Out of scope

- The 60 findings of row 01 whose behaviour is also wrong. A test written from the same reading of the spec repeats the error.
