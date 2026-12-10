# Technical validation — Plain invariants

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (passed as `none` in the brief; no plan row)
- Branch: claude/serene-cray-yi7599
- Base: 63999c4948a2998576bafc393d24fd6fbf1ae939
- Run at: 2026-12-10T11:56:15Z
- Round: 2
- Reviewed: 96b2862578bc8a11964788122691d7c1533b5067
- Touched workspaces: repository root (`scripts/`), every app's `INVARIANTS.md` (documents only, no app source)

This round reviews `git diff 795139c9b4b5ba651b2014440dc00477a653edc3..HEAD`. That is 9 commits with no merge commit. HEAD stayed at the reviewed SHA for the whole run, so the tests and probes ran in the working tree. The fix commits carry new scope. `8ff8e27` rewrites how the gate reads test titles (`read_test_titles`, `load_cited_titles`), and the spec's behaviour 4 was amended ("The one kept asserts every claim of the rule"). The seven `docs(<app>)` commits apply that amendment to 70 `INVARIANTS.md` files, adding 288 `Held by` lines (697 to 985 in those files, 1,019 across the repository). Categories A and D are walked for that new code and for the amended claim. The spec is in the short form, and its *Out of scope* holds only deferrals, which are skipped. 0 use cases routed to /visual-validation; out of scope for this report.

The probes are in `/tmp/claude-0/s/212658724939/scratchpad/r2/`. Two in-repo probe copies of the gate (`scripts/zz-probe-*.sh`) and two planted mutants in `scripts/check-vocabulary-paths.sh` were removed or restored before this report. `git diff --stat -- scripts/` prints nothing. A hook appended one line to `docs/kaizen/claude/serene-cray-yi7599.md` when it refused a probe command, and this run logged one more line there.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | B4 (amended) | "spec amended after the plan; files taken from the diff" | docs/features/meta/plain-invariants/spec/spec.md:37-40 | `The one kept asserts every claim of the rule. When no single test does, the rule is split into rules that one test each holds, or narrowed to what its test asserts.` | PASS |
| A02 | B4 | "A kept rule keeps one of the tests already cited for it" | 70 changed `INVARIANTS.md` | The probe (`prov.py`) resolves each of the 985 `Held by` lines of the changed files. 0 of them cite a test that the same file did not already cite at base or at the round-1 SHA | PASS |
| A03 | B4 (amended) | "The one kept asserts every claim of the rule … split … or narrowed" | e.g. apps/pragma/api/src/auth/INVARIANTS.md:23-42 | Round 1's recovery rule is now three rules. "Recovery answers a wrong band password and an unknown username alike." is held by `answers a wrong band password and an unknown username identically`, which asserts `expect(await unknownMember.json()).toEqual(await wrongShared.json());` (auth.controller.test.ts:204). "Recovery closes after three failures from one address, whatever forwarding header it carries." is held by `keeps the recovery door closed when each try forges a new X-Forwarded-For`, which asserts `expect(blocked.status).toBe(429);` after three tries with forged headers (:228-247). A seeded sample of 10 of the 543 new or changed rules (`sample.py`) was read against its test. In each, the test asserts every claim of the rule, e.g. skull-king "A round deals fewer cards when the deck cannot give every player as many as its number." against `expect(selectCardCount(9, 8)).toBe(8);` (apps/skull-king/domain/round.core.test.ts:41) | PASS |
| A04 | B4 | "every `Held by:` line names a test that exists" | scripts/check-vocabulary-paths.sh:77 | `while (match(rest, /((^\|[^A-Za-z0-9_.$])(it\|test)(\.[A-Za-z]+)*\|\][ ]*\)\|\.each\([A-Za-z0-9_.$]+\))\(…`. The `\][ ]*\)` and `\.each\(…\)` branches do not check which call precedes them, and `(\.[A-Za-z]+)*` lets `test.describe` through. Fed a file holding `describe.each([['a'], ['b']])('a describe.each group %s', …)`, `test.describe('a playwright describe', …)` and `it.todo('a todo with no body')`, `read_test_titles` prints all three as test titles (probe). So a `Held by` line citing a `describe.each` group title, a Playwright `test.describe` title or an `it.todo` passes the gate with exit 0, though none of them is a test that asserts anything. Commit `8ff8e27` says "a describe title is not a test", which holds only for a plain `describe(`. No `Held by` line on HEAD cites any of the three (probe over 1,019 lines), and the base gate accepted any quoted string, so this round narrows the hole. Introduced: this branch. Fix size: one line | FAIL (non-blocking) |
| A05 | B1, B2, B3, B5 | The changed files still meet the shape rules | scripts/check-vocabulary-paths.sh on HEAD | `bash scripts/check-vocabulary-paths.sh` exits 0. `git diff 795139c…HEAD` adds or removes no `## ` heading and changes no preamble | PASS |
| A06 | B6 | "A test title that says more than its test asserts is retitled" | n/a | `git diff --name-only 795139c…HEAD` lists no app test file. No title changed in this round | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | B11 (blocking): `$(dirname …)` once per `Held by` line | `ca861cc` scripts/check-vocabulary-paths.sh:252 `invariants_directory=${invariants%/*}` and :262 `${test_path%/*} == "$invariants_directory"`. `grep -n 'dirname' scripts/check-vocabulary-paths.sh` finds only :54 and :293, both outside the loop. The 2 s of forks is gone. The gate still runs over budget, which B07 records as a new finding | PASS |
| R02 | B08 (non-blocking): a kept test asserted one claim of a two-claim rule, in talos routine run, pragma recovery and talos Todo screen. The seven `docs(<app>)` commits say each such rule "is split …, swapped …, or narrowed" | `5239bb7` to `96b2862`. Talos routine run is now two rules (apps/talos/api/src/routine/INVARIANTS.md:9-15), each with its own test. Pragma recovery: see A03. The talos Todo screen's second claim is now its own rule (apps/talos/api/src/todos/INVARIANTS.md:42-45), held by `checks a work row on the work list, and adds to the personal list whatever the view`, which asserts `/api/work-todos/w1` for the PATCH and `/api/todos` for the POST (apps/talos/site/src/App.todo.test.tsx) | PASS |
| R03 | A09 (non-blocking): "shares most words" picks a different test by how words are counted | `ca861cc` replaced that sentence of the spec with "The one kept asserts every claim of the rule". A09 no longer has a claim to test. The new claim is checked in A03 | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware scripts/check-vocabulary-paths.test.ts` | no output, exit 0. The other changed files are shell and markdown | PASS |
| B02 | No abbreviations / 1-letter locals | read the diff of scripts/check-vocabulary-paths.sh and the test | new names are `test_titles`, `read_test_titles`, `load_cited_titles`, `cited_paths`, `existing`, `title_record`, `withTitle`. None found | PASS |
| B03 | Magic numbers / strings named | read the diff | no new literal besides the test fixture at :341-347 | PASS |
| B04 | No `any`, assertions only `as const` / `as unknown` | `grep -nP '\bany\b\|\bas (?!const\|unknown)\w' scripts/check-vocabulary-paths.test.ts` | one hit at :230, fixture prose (`as in [demo]`), not a type assertion | PASS |
| B05 | `noUncheckedIndexedAccess` / `useEffect` | read :340-356, `grep -nE '\buseEffect\('` | no index access, no effect | PASS |
| B06 | Standards checklist (01-naming): "a comment documents something the code cannot say" | read :65-72, :204-205 | the new header gives the reasons: the 1.8 s cost of one grep per line, why a describe title is excluded, why a file is read as one line | PASS |
| B07 | Standards checklist (14-tool-runtime-budgets:11, :273): "One pre-commit check: 300 ms, plus 20 ms per touched path in its scope past the first … CPU time of the check and everything it starts" | timed `bash scripts/check-vocabulary-paths.sh` 5 times each on the same HEAD tree, as user plus sys | HEAD: 0.55 to 0.82 s CPU (e.g. `user 0.434 sys 0.218`). The `ca861cc` version on the same tree: 0.45 to 0.54 s. The base version on the base tree (an export with `git init`): 0.43 to 0.53 s. Stage timing with `$EPOCHREALTIME` puts the new `load_cited_titles` (scripts/check-vocabulary-paths.sh:206-227) at 0.19 to 0.22 s wall, of which `read_test_titles` over the 290 cited files is about 0.07 s and the record loop at :208-218 about 0.1 s. Swapping the `<<<` here-string or the `while read` loop for parameter expansion or `mapfile` changed nothing measurable (probes). Concrete case: a commit that stages one `INVARIANTS.md` runs this one check for about 0.6 s of CPU, twice its 300 ms budget. Round 1's note that the gate fits once the forks go was wrong, because it timed user time alone. Introduced: pre-existing at about 0.5 s, and this branch adds about 0.1 s through `load_cited_titles`. Fix size: one file (the check reads less, for example only the `INVARIANTS.md` and cited tests the commit stages, with the whole tree left to CI) | FAIL (blocking) |
| B08 | Standards checklist (14:273): the check's scope names everything it reads | `.husky/pre-commit` is not in the round-2 diff | the gate still reads the cited test files, as in round 1, and the round-1 B10 probe of that scope still applies | PASS |
| B09 | Standards checklist (10-testing): "a test name states the behaviour and the condition" | read :340 | `reads the title of an it.each after its table, and never a describe title` | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | root `scripts/` | `pnpm exec vitest run scripts/check-vocabulary-paths.test.ts --reporter=verbose` | 0. 32 of 32 passed in `scripts/check-vocabulary-paths.test.ts`, including `reads the title of an it.each after its table, and never a describe title` | PASS |
| C02 | root `scripts/` | planted mutants in scripts/check-vocabulary-paths.sh:77, then restored: (a) `(it\|test)` became `(it\|test\|describe)`, (b) the `\][ ]*\)` branch was deleted | (a) and (b) each give `× reads the title of an it.each after its table, and never a describe title`, 1 failed of 32. Both mutants are killed | PASS |
| C03 | repository | `bash scripts/check-vocabulary-paths.sh` on HEAD | 0 | PASS |
| C04 | @borso-app/pragma | core `--changed 795139c9b4b5ba651b2014440dc00477a653edc3` | not run: `git diff --name-only 795139c…HEAD` lists only `INVARIANTS.md` files in the app, which no test imports | not applicable |
| C05 | @borso-app/pragma | e2e | not run: no api/ or domain/ file changed | not applicable |
| C06 | root `scripts/` | gated `.core`, `.utils`, `.adapter` files | none changed in this round, so `mutate-changed.sh` has nothing to run | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | B4: a `Held by` title is read from an `it.each` after its table | `it('reads the title of an it.each after its table, and never a describe title')` at scripts/check-vocabulary-paths.test.ts:340, `expect(withTitle('refuses a thing with no name in %s')).toBe(0);` at :353 and `expect(withTitle('refuses a thing named %s')).toBe(0);` at :354. Mutant (b) is killed | PASS |
| D02 | B4: a `describe` title is not a test that exists | same test, `expect(withTitle('groups things')).toBe(1);` at :355. Mutant (a) is killed. `describe.each` and `test.describe` titles have no test (A04) | PASS |
| D03 | B4 (amended): the kept test asserts every claim of its rule | **structural:** a one-time edit of documents, with no lasting code to test. A02 shows every citation comes from the earlier ones. A03 and R02 read the named cases and a seeded sample of 10 | PASS |
| D04 | B1 to B3, B5 | unchanged since round 1 (round-1 D01 to D14), and the 32 tests still pass (C01) | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep state? | `git diff 795139c…HEAD --name-only` lists no `*.service.ts`, `*.repository.ts` or `*.controller.ts`, and no file under `apps/` other than `INVARIANTS.md`. The code change is a shell gate and its test | PASS |

## Blocking findings

- B07: `check-vocabulary-paths.sh` takes 0.55 to 0.82 s of CPU (user plus sys, 5 runs) on HEAD against a 300 ms budget. It was about 0.5 s before this branch, and the new `load_cited_titles` stage adds about 0.1 s.

## Non-blocking findings

- A04: a `Held by` line citing a `describe.each` title, a `test.describe` title or an `it.todo` passes the gate. The new title reader's `\][ ]*\)`, `.each(…)` and `(\.[A-Za-z]+)*` branches let them through.

## Notes

- B07's earlier baseline was wrong. Round 1 said the gate takes about 0.3 s once the two forks go, but that figure was user time alone. The commit message of `ca861cc` repeats "0.35 s (measured)", which matches user time (0.33 to 0.41 s measured here) and not the CPU time the standard names. Should the budget row's fix also add a `TIMEFORMAT='%U+%S'` example to `docs/standards/14-tool-runtime-budgets.md`, so the next measurement counts sys too?
- One rule of the sample reads close to its test without matching it word for word. apps/pragma/api/src/mcp/INVARIANTS.md says "Only an assistant a member allowed can call a tool. A call without a valid token is refused." The test asserts 401 for no token, an unknown token and another scheme (mcp.controller.test.ts:121-133). It never uses a token whose grant was revoked. Is "a member allowed" meant to say the same thing as "a valid token", or does it claim that revoking an assistant locks it out?

## Verdict: FAIL
