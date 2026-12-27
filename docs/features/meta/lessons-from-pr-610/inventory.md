# Friction inventory of PR #610

Swept in a session of its own. Sources: `operator-messages.md`, the friction log of the branch, the spec, the four technical reports, the runs and job logs of `ci.yml`, the commits, and the shipping session's transcript from 04:06 to 07:27, read by an agent. The transcript before 04:06 was not read, so the brief behind the first commit is unknown. The pull request has no review comment. The one open pull request, #583, updates dependencies. Times are UTC, on 2026-12-27.

| # | When | Friction | Sources / evidence | Cause | Elsewhere | Decision |
| --- | --- | --- | --- | --- | --- | --- |
| 01 | review 06:13 | The walk of Pragma's pages with one read missing lost 43 of its 254 reads, and standard 06 was reworded to match | report 0613 A02; `ff4e7b6fd` | Root 1. The reads are a loop inside a test, so no title and no count moved | `an-invariant-held-by-a-narrower-test` | dantotsu: the-page-walk-that-lost-43-reads-and-stayed-green |
| 02 | reviews 06:13, 06:47 and 06:52 | Three reviews in a row met the rule that says which source a test belongs to. A split test graded no source, then graded none when the source was given by its path, then graded a neighbour. The last was dismissed | report 0613 Notes, 0647 A02, 0652 A02 | Root 2. The rule was written three times, in an `awk`, a pair of `sed` and a TypeScript function | none | refactor: one function, `listSourcesOf`, answers for every caller |
| 03 | this sweep | A weakened test of a `.hook.tsx` file graded nothing | replayed with the script of `7607bedc3` | Root 2. The `sed` wrote `.ts` for each test | No gated `.tsx` file has a test today, so nothing was missed | merge into row 02 |
| 04 | 06:05 | CI refused the pull request for want of a spec and a review, once files under `apps/archipel/api` changed | log 06:05; run 52066018184 | Root 3. The push printed a notice of its own, which named the report and neither the spec nor CI | PR #591 in the sweep of PR #588, row 40; `the-review-gate-that-only-watched-the-door` | refactor: the push prints what the CI check itself answers. It stays a notice, his choice of 2026-11-15 |
| 05 | whole task | The spec was written after the code | spec; transcript 06:03:38 | Root 3. The work touched only tests and CI until 05:57, and nothing asked for a spec before | PR #612 row 09 | merge into row 04 |
| 06 | this sweep | The setup that gives each worker a database, and its guard on the group, were written twice, in Pragma and Archipel | `apps/*/test/setup-worker-databases.ts` and `worker-database.setup.ts` | Root 2. The second application copied the first | none | refactor: `@borso/shared` holds the guard and the choice of the database |
| 07 | runs 05:46 and 06:00 | The guard on one long test file failed CI twice, at 58 s and 49 %, then 46 s and 23 % | jobs 160985535236 and 160989821012 | Root 4. The cut followed the themes of the tests. It was tried on a machine where the three files took 26.8 s, under the 30 s that arm the guard | none | fixed: `624c866ff`, in #610, one file per level |
| 08 | 05:57 | One file held 48 % of the browser suite and nothing said so | log 05:57 | The guard was on the pure suites alone | row 07 | fixed: `a35c90734`, in #610 |
| 09 | 06:10 and 06:58 | Two tests asked for the same work many times, and one measured a bubble while it grew | `operator-messages.md`; `24584262a`, `19cacce47` | A list of slow files shows a time and no repetition | row 07 | fixed: both commits, in #610. The guard's message asks what the file repeats |
| 10 | 05:33 | A push was refused after 14 minutes. Two tests took 16 s and 8.7 s against a limit of 5 s | log 05:33; transcript 05:32 | Two agents of other work ran suites on the same four cores, at a load of 14. One test also started its script twenty times | `the-gates-that-timed-each-other-out`; `a-timeout-under-parallel-gates-is-not-a-regression` | fixed: `613ec8c7f`, in #610, one start in place of twenty. The other test starts its script once and takes 1.2 s alone (measured). A longer limit is his decision, and it would hide the load |
| 11 | 02:51 to 07:14 | The first body gave simulated times, and the time before was never measured on earlier runs | `operator-messages.md`; spec, *Success* | Root 4. The 423 s called « before » is the first run of #610 itself | row 07 | fixed: this pull request measures the 40 green runs before #610 that reached 11 test jobs or more, and writes them in the spec |
| 12 | review 06:13 | Six waits went from 1 s to 5 s | report 0613 A04 | One constant replaced two limits | none | fixed: `2c60192e3`, in #610 |
| 13 | review 06:13 | The rule on whole bot games named a test that plays casual bots alone | report 0613 B01 | The split moved the four levels and the rule kept one name | `an-invariant-held-by-a-narrower-test` | fixed: `2c60192e3`, in #610 |
| 14 | the session | He pointed twice at conflicts on #610, asked what the agents were for, then asked for #610 alone | `operator-messages.md`; transcript 05:40:47 | One session carried several pull requests | PR #612 row 10; PR #609 rows 11 and 27 | no-op: `CLAUDE.md` already asks for one session and one pull request per ask |
| 15 | 07:20 | One closed question, then his go to merge | `operator-messages.md` | The change had no spec ended by a go | row 05 | no-op: the go he gives is the rule |
| 16 | this sweep 07:32 | A probe in a scratch repository was refused for a checkout that discards | this branch's log | The hook reads the command and not where it runs | PR #604 row 23 | no-op: rewritten in one call, as measured there |
| 17 | this sweep 07:38 | The list of the walk's reads sat under `site/`, where the records check takes it for a screen | the notice of row 04, on this branch's first push | `apps/pragma/test/` already holds such a file | none | fixed: moved there before the pull request |
| 18 | review of this sweep, 07:39 | The refactor of row 02 would have failed `mutation-shards` on every pull request, so no mutation would have run | report 0739 A02 | The job installs no package, and the new module sat in a file that imports a parser. No test ran the script without `node_modules` | none | fixed: the rule has a module of its own with no import, the job reads the Node version of the repository, and a test runs the script where nothing is installed |
| 19 | CI of this sweep, 19:22 | `app-tests (pragma-e2e)` failed on « deadlock detected » when a test of `two-members.test.ts` emptied the database | job 161285628764 | The phone of the test before still had reads on their way. Only `one-member-alone.test.ts` waited for them, by hand | none: the one failure of that job in the last 30 red runs of `ci.yml` | fixed: this pull request, a phone waits for its answers when its test ends. With each answer slowed by 0.4 s, the old helper gives the same error and the new one passes |

No ADR was added by the merge.

## Causal tree

- A faster CI took four reviews, two red runs of its own guard and one refused push
  - Checks were lost and every run stayed green
    - **Root 1.** What a loop inside a test covers is written nowhere, so a filter can shrink it unseen
  - Each review met the rule the review before had repaired
    - **Root 2.** A rule was copied to where it was needed, and a repair reached one copy
  - The pull request was refused after its push
    - **Root 3.** The push had its own shorter version of what CI asks
  - Splits and times were judged twice
    - **Root 4.** They were sized on a figure from another machine or a simulation, and a real run came late

## Structure

- **Which source a test belongs to.** `scripts/tested-sources.core.ts` owns it. `mutate-changed.sh` reads it through `paths-to-grade.ts`. In a year the whole choice of files and shards would be TypeScript, and the shell would only start Stryker. That is not built. This sweep also shortened `not_mutated_by_shards` in the same script, with the same answer.
- **A database per worker.** `packages/shared/persistence/database/local-schema.setup.ts` owns it. The next application that wants parallel database suites writes two calls.
- **What a pull request owes.** `scripts/pr/feature-records.core.ts` owns it, for CI, the opening and now the push.
- **What the walk covers.** `apps/pragma/test/__snapshots__/one-missing-read.txt` lists it.

## Proof

| Defect put back | Before | After |
| --- | --- | --- |
| The filter that dropped 43 reads | the walk passes | both files of the walk fail and list the lost reads |
| `price.sales.core.test.ts` loses a line, run given `price.core.ts` | grades `price.sales.core.ts` | grades nothing |
| `tax.hook.test.tsx` loses a line | grades nothing | grades `tax.hook.tsx` |
| The head CI refused, `a35c90734` | the notice says a report is owed | the check names the missing spec and report |
