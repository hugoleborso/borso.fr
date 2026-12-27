# Friction inventory of PR #618

Swept in a session of its own. Sources: `operator-messages.md`, the friction log of the merge, the two specs and what they decided after the go, the 35 validation reports, the two red CI runs, GitHub's record of the pushes of PR #615 and PR #618, and the logs of the preview deploys. No transcript was read. Times are UTC, on 2026-12-27.

| # | When | Friction | Sources / evidence | Cause | Elsewhere | Decision |
| --- | --- | --- | --- | --- | --- | --- |
| 01 | log 10:25 | Two sessions wrote the merge of two organisers' changes in Last Loop. The branch met 47 conflicts | `git merge-tree` on the tips of 04:02 already names four files | Root 1 | the red `main` two sessions repaired, PR #527 | dantotsu: two-sessions-built-the-same-merge |
| 02 | `operator-messages.md`, « who seeded it again is not known » | The preview of Last Loop lost its open registration two hours after the burst | `[seed] …fixture=race-down-to-one-survivor -> 200` in the preview runs of 14:28 and 15:12 | Root 2. Every push deploys the preview, every deploy seeds it, and since PR #617 that fixture removes every edition first. The step still said that this seed only adds | Pragma's preview was already kept, by a test on the name of one function | refactor: a preview cloned from production is never seeded by a deploy |
| 03 | log 14:19 | The burst crashed on its last read, a 403, because a preview has no organiser an agent can be | `shotgun-burst.ts:119` | Root 2. The production list replaced the test organiser as soon as it was set | PR #615 met it when it filmed its video | refactor: a preview always holds the test organiser, beside the production list |
| 04 | log 08:20 | `lepin-2027` kept the organisers and the Wero handle of the run before after a new seed | the seed copied the settings it found | Root 2 | row 11 of PR #615, repaired for the race fixtures alone | refactor: `registration-open` starts from a removed edition and the default settings, as the race fixtures do |
| 05 | log 14:54 | A seed answered 500 after editions were deleted by `psql`, until `loop_punch_claims` was emptied too | log | The rows were deleted by hand, without the claims beside them | row 04 | no-op: `POST /api/__test/seed` removes an edition with its claims, and the hand-made deletion was only needed because of row 04 |
| 06 | log 15:24 and CI job 161191739958 | A stack test took 39 s, most of it building an API nobody reads, and turned the pull request red | measured here: the stack tests of seven applications built it too, 6 to 12 s each | Root 3. Building is the default of a synth, and each test file had to turn it off | seven applications | refactor: the setup every CDK test shares turns it off once. They take 2.3 to 3.7 s |
| 07 | log 10:51, reports 1040 and 1145 | A member alone was refused in Pragma, on a default, a trimmed text or a state stored otherwise | A01 to A03 of 1040, A01 of 1145 | Root 4. The tests of the forms ran on a stub that takes any value as seen | Last Loop, row 08 | fixed: `22d2820df` and `12a67eb27`, in #618. `one-member-alone.test.ts` plays each form on the real API, and fails when a change accepts a field no row fills |
| 08 | report 0515 | Two organisers who both emptied the relay price: the second was refused | A01 and A02 of 0515 | Root 4. An empty price is read as the bib price | none | fixed: `ed4bbb1e8`, in #618 |
| 09 | reports 0114 to 1010 | Review after review found one more write that a deleted edition accepted | E05 of 0114, A01 and E01 of 1010 | Root 5. Each write had to remember to look at its edition | Pragma, where each write claims the row it names | fixed: `9ac3ce80f`, in #618. A repository write takes the kept edition as an argument, so the compiler refuses one that has not looked |
| 10 | reports 0250 to 1650 | Eight visual rounds failed in Last Loop, most on a sentence of two lines at 375 x 553 | the visual reports | Those screens are full before any message shows | `main` | no-op: the operator reworks these screens himself |
| 11 | log 15:14, CI job 161186782980 | Nine sends counted where eight were expected | `restart.browser.test.ts:141` | The test closed the browser before the phone had kept the last answer | none | fixed: `f454f032b`, in #618 |
| 12 | log 10:11 | The fixtures of two pages held a value production lacks in 14 of 17 setlists | `SetlistVotePage.test.tsx:35` | Root 4 | row 07 | merge into row 07 |
| 13 | log 08:20 and 10:07 | `screens.ts` said a page fits while the bar covered its buttons | log | Hidden overflow does not scroll | PR #615 row 10 | fixed: `9a2140d8e`, the sweep of #615 names each covered control |
| 14 | log 10:48, 11:29 and 12:43 | The scan of a screenshot and `screens.ts` disagreed on a page that scrolls, and a list of clicks was called no list, 95 px in 92 | `screen-fits.core.ts` | A list explains a scroll only when it holds two rows and half the view. A single click is one row (inferred from `measureRows`) | none | no-op: the rule is what keeps a page wrapped in a list of one from passing, and the reader is told to confirm it |
| 15 | log 09:57 | `pre-push-passed.sh` printed nothing after a push of several steps | log | The record knew one push | PR #616 row 05 | merge into the record that follows the pushes, in the open PR #620 |
| 16 | log 05:35 | `tsc` said TS2589 in a file the change did not touch | log, and PR #615 at 05:42 | Unknown. 300 more keys pass today, 3.9 million instantiations for a limit of 5 | none | no-op: not reproduced |
| 17 | log 05:35, 09:10 to 12:22 | A worktree starts on `main`, and resets over changed files were refused, six times | `hook:no-discarding-reset` | The harness creates a worktree on `main` | PR #615 rows 18 and 19 | no-op: each refusal saved the work, and the brief gives the line to run |
| 18 | log 11:29, 11:43 and 13:53 | The scripts of a validator held its worktree, its database and its cookies in their code | three logs | Written for one run | none | no-op, already covered: `visual-validator.md` asks for them as arguments since PR #615, and these scripts were older |
| 19 | log 08:34, 06:36 and 12:43 | Three briefs said something the code or the spec did not | logs | Written from memory | PR #612 row 07 | no-op: each agent reported it, as its brief asks |
| 20 | log 09:40, 10:48, 11:36, 12:04 | A field emptied by `fill`, a list held inside a batch, 25 px of scroll, and tools tested by another project | logs | One of each: the browser tool, the shape of a read, a margin, the split of the tests | none | no-op: each was solved in the run that met it |
| 21 | log 05:55, 10:08, 13:54 | One refusal each for a whole browser suite, a hidden push error and a pull request without records | `hook:` lines | Habits of the shell | PR #615 row 20 | no-op: each came before CI |
| 22 | log 12:41 | A test of the settings form failed once in a full run at load 10 | log | It waited for the first render as long as for any other | none | fixed: `0a09c971c`, in #618 |
| 23 | log 14:54 and 13:53 | The branch moved under a validator, and one script drew one to three expired clicks | logs | The merge of `main` came during the run, and a click expires on the clock | none | no-op: the verdict names the commit it read |
| 24 | after the go | The operator chose that a deletion in Pragma always goes through | spec, *Decided after the go* | The spec phase. It listed what a change does over a change, and never what a deletion does | the invariant of `CLAUDE.md` says « change » | fixed: standard 04 holds the rule, in #618 |
| 25 | during the work | Two questions had no answer, on a cut file name and on sample data in Pragma's preview | `operator-messages.md` | The spec phase for the first. The second asked for a way to test on the production engine | none | no-op: neither was needed to ship |

## Causal tree

- A rule he asked for in a sentence took 16 hours and 35 reports
  - Part of it was built twice
    - **Root 1.** A branch is compared with `main` alone, so two sessions meet when the first one merges
  - What was built could not be checked on a preview
    - **Root 2.** What a preview holds was decided in three places, the deploy, the stack and the seed, and each one erased or replaced what the others gave
  - It went red on tests that checked something else
    - **Root 3.** A stack test builds the whole API unless its author says no
  - Each review found one more case of the same defect
    - **Root 4.** What an author saw is compared with what is stored, and nothing but the real API knows how it stores it
    - **Root 5.** A deleted row refuses nobody, because the database does not know that another row names it

## Structure

- **Root 1.** `scripts/branches-in-conflict.sh` owns the question, and `.husky/pre-push` asks it. `/route` asks it by hand before the first change, now of the branches of the last two days alone.
- **Root 2.** `.github/workflows/preview.yml` says who seeds, `cdk/lib/stack.ts` who is an organiser, and `test-seed.service.ts` what a fixture holds. In a year a preview would hold its clone or a fixture, chosen by whoever opens it, and never both by turns.
- **Root 3.** `scripts/vitest-cdk-outdir-teardown.js` is run by every workspace that synthesizes in a test. The tests of `infra/cdk` that read a bundle ask for it by name. CI still builds every bundle, in `pnpm --filter "@borso-app/*" run synth`.
- **Root 4.** The comparison lives in `packages/shared/persistence/database/seen-change.core.ts`, and what a form sends in each form. `one-member-alone.test.ts` joins the two.
- **Root 5.** The rule lives in each service, as a lock on the row named, and in the type `KeptEdition`. Its owner should be the database, as a foreign key: no lock to write, no type to carry, and a deletion that takes its rows with it. The repository keeps none, because Aurora DSQL refused them when it started. AWS now documents them (`docs/knowledge/dsql-postgres-compat-gaps.md`, §2). Nobody has tried one on our clusters, six runners of a deleted edition would have to be handled first, and the paid registrations of a deleted edition stay on purpose. The first step worth shipping alone is a key from a new table, on a preview. It is not built here, because the type and the locks of #618 hold the rule today.

## What this sweep drops

- A preview of Last Loop no longer opens on the race of the fixture. It opens on the editions of production, and a validator seeds the fixture it needs with `POST /api/__test/seed?fixture=<name>`.
- A stack test no longer proves that a handler builds. The `synth` step of CI does.

## Proof

| Friction planted again | Before | After |
| --- | --- | --- |
| The two branches as GitHub held them at 04:02 | the push says nothing | four files named |
| The seed of `6991716fc` | the new test of the seed fails on the Wero handle and the organisers left | passes |
| The shared setup of `6991716fc` | the new test of `infra/cdk` finds a built handler | none is written |
| A preview given the production list | the test organiser is not in it | the list holds both |
