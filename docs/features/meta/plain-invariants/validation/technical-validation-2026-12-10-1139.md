# Technical validation — Plain invariants

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (passed as `none` in the brief; no plan row)
- Branch: claude/serene-cray-yi7599
- Base: 63999c4948a2998576bafc393d24fd6fbf1ae939
- Run at: 2026-12-10T11:43:08Z
- Round: 1
- Reviewed: 795139c9b4b5ba651b2014440dc00477a653edc3
- Touched workspaces: repository root (`scripts/`, `.husky/`), every app's `INVARIANTS.md` (documents only, no app source)

Scope is `63999c4948a2998576bafc393d24fd6fbf1ae939...HEAD`, the revision after the operator changed behaviours 3 and 4. That is 8 commits, with no merge commit. HEAD stayed at the reviewed SHA for the whole run, so tests and probes ran in the working tree. The spec is in the short form (*Goal*, *Behaviour*, *Out of scope*), so categories A and D are built from the *Behaviour* bullets. *Out of scope* holds only deferrals, which are skipped. 0 use cases routed to /visual-validation; out of scope for this report.

Probes are in `/tmp/claude-0/s/212658724939/scratchpad/probe/` (`b4.py`, `b4s.py`). The in-repo mutant and timing copies were deleted before writing this report.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | B1 | "Every line under a `## ` section … is a rule bullet, a bullet's indented continuation, a `Held by:` line or blank" | scripts/check-vocabulary-paths.sh:182 | `{ rule_file = FILENAME; shape(FNR, "a line that is neither a rule bullet nor a Held by line; …") }`. `bash scripts/check-vocabulary-paths.sh` on HEAD exits 0 | PASS |
| A02 | B2 | "at most 200 characters, with no code in backticks" | scripts/check-vocabulary-paths.sh:152,158 | `if (index(rule_text, "`")) shape(…)` and `if (characters > limit) shape(…)`. The gate exits 0 on HEAD. The probe found 0 rule texts changed in base..HEAD | PASS |
| A03 | B3 | "Each rule is followed by one `Held by:` line" / the gate refuses "a rule with two" | scripts/check-vocabulary-paths.sh:176 | `else if (!needs_held) { rule_file = FILENAME; shape(FNR, "a second Held by line under one rule; keep the test that holds the rule most directly") }`. The gate exits 0 on HEAD over 731 `Held by` lines for 731 rules (probe) | PASS |
| A04 | B3 | "A test beside the `INVARIANTS.md` is named by its file name alone, any other by its path from the application folder" / the gate refuses "a test beside the file named by its path" | scripts/check-vocabulary-paths.sh:212-224 | `if [[ $test_file == */* ]]; then test_path=$app_directory/$test_file else test_path=$invariants_directory/$test_file` … `elif [[ $test_file == */* && $(dirname "$test_path") == "$invariants_directory" ]]; then fail "… named by its file name alone …"` | PASS |
| A05 | B3 | "A rule no test holds is removed" | every changed `INVARIANTS.md` | The probe (`b4.py`) compared each rule at base with HEAD and found 0 rules removed and 0 rule texts changed in this round. Every one of the 731 rules carries a `Held by` line | PASS |
| A06 | B4 | "A kept rule keeps one of the tests already cited for it" | e.g. apps/talos/api/src/routine/INVARIANTS.md:12 | Base had `api/src/routine/routine-tools.controller.test.ts` › fires the routine …. HEAD has `routine-tools.controller.test.ts` › fires the routine …. The probe found 731 of 731 kept tests among the rule's base citations once each path is resolved | PASS |
| A07 | B4 | "every `Held by:` line names a test that exists" | scripts/check-vocabulary-paths.sh:221-226 | `elif [ ! -f "$test_path" ]; then fail …` and `elif ! test_source_names_title "$test_path" "$test_title"; then fail …`. The gate exits 0 on HEAD | PASS |
| A08 | B4 | "The one kept is the test beside the file when there is one" | every changed `INVARIANTS.md` | The probe found 0 rules whose base citations held a test beside the file while HEAD kept a test elsewhere | PASS |
| A09 | B4 | "then the one whose title shares most words with the rule" | apps/talos/api/src/routine/INVARIANTS.md:9-12 | Rule: "A run's subject keeps at most 200 characters of what was fired. A run the assistant started carries its own id and the instruction." Kept: "fires the routine with the run id and the instruction, and keeps the run" (6 shared words). Dropped: "keeps at most 200 characters of the fire text as the subject" (7). The raw word count gives 22 such rules (`b4.py`). The count without stop words gives 14 (`b4s.py`). The two lists differ, so the spec's "words" picks a different test depending on how words are counted. Each kept test still exists and comes from the rule's base citations | FAIL (non-blocking) |
| A10 | B5 | "A section left with no rule is removed" | scripts/check-vocabulary-paths.sh:166 | `if (in_section && !rules_in_section) { … shape(section_start, "a section with no rule; …") }`. The gate exits 0 on HEAD. No section was removed in this round | PASS |
| A11 | B6 | "A test title that says more than its test asserts is retitled" | n/a | `git diff --name-only <base>...HEAD` lists no app test file, so no title changed in this round. The claim was settled in the round before `base_ref` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware scripts/check-vocabulary-paths.test.ts` | no output, exit 0 (the other changed files are shell and markdown, which oxlint does not read) | PASS |
| B02 | No abbreviations / 1-letter locals | read in full | new names are `invariants_directory`, `test_path`, `otherTestPath`, `beside` and `cited`. None found | PASS |
| B03 | Magic numbers / strings named | read in full | no new literal besides test fixtures. `RULE_CHARACTER_LIMIT` is unchanged | PASS |
| B04 | No `any`, assertions only `as const` / `as unknown` | `grep -nP '\bany\b\|\bas (?!const\|unknown)\w'` on the test file | one hit at :230, `'A check, as in [demo](…)'`, which is fixture prose and not a type assertion | PASS |
| B05 | `noUncheckedIndexedAccess` | read in full | no new array index access in the three new tests (:320-338) | PASS |
| B06 | `useEffect` is a smell | `grep -nE '\buseEffect\('` | none found | PASS |
| B07 | Standards checklist (01-naming:329): "a rule in an `INVARIANTS.md` [is] still true" | read the changed `INVARIANTS.md` diffs, plus the probe | the probe found 0 rule texts changed in this round. Only `Held by` lines and the file preambles changed. The preambles agree on every file (`grep -L "A \`Held by\` file name sits in this folder"` prints nothing) | PASS |
| B08 | Standards checklist (01-naming:332): "each test named under a rule asserts that rule, because a title can match while the test checks something else" | read the kept test for 4 rules whose base citations were cut to one | (1) apps/talos/api/src/routine/INVARIANTS.md:9-12. The kept test at routine-tools.controller.test.ts:56-80 asserts the id and the instruction and never the 200-character cap. The cap is asserted only at :82-89 (`expect(run?.subject).toHaveLength(200)`), which no line cites any more. (2) apps/pragma/api/src/auth/INVARIANTS.md:28-32. The kept test at auth.controller.test.ts:207-226 asserts 401 then 429 from one address. It never asserts "a wrong band password and an unknown username alike" or "whatever forwarding header". (3) apps/talos/api/src/todos/INVARIANTS.md:33-37. The kept test at todo-list.core.test.ts:85-91 asserts only the merge order and the list mark. It does not assert "acts on each row's own list" or "a quick add always goes to the personal list". Concrete case: a change that made recovery answer 404 for an unknown username would leave every cited test green. Introduced: this branch (335 rules went from 2 or more citations to 1, and not each was walked). Fix size: one rule each, by splitting the rule or keeping the test that covers its second claim | FAIL (non-blocking) |
| B09 | Standards checklist (01-naming:340): "a comment documents something the code cannot say" | read in full | the new header lines at check-vocabulary-paths.sh:43-46 and .husky/pre-commit:305-307 give the reason ("so the line stays short") and the path rule. They are not restatements | PASS |
| B10 | Standards checklist (14-tool-runtime-budgets:273): "a new check in `.husky/pre-commit` declares a scope naming everything it reads" | probe the scope regex built at .husky/pre-commit:309-317 | `cited = (index(cited, "/") ? folder : beside) cited`. On HEAD it resolves 273 cited test paths, and all of them exist. `M apps/talos/api/src/routine/routine-tools.controller.test.ts` (cited by its file name alone) and `M apps/borso-fr/site/src/art/mondrian/url-state.utils.test.ts` both match the scope | PASS |
| B11 | Standards checklist (14-tool-runtime-budgets:11 and :273): "One pre-commit check: 300 ms … CPU time of the check and everything it starts" | timed `bash scripts/check-vocabulary-paths.sh` 3 times on HEAD, then a probe copy with the two new forks replaced | `invariants_directory=$(dirname "$invariants")` at scripts/check-vocabulary-paths.sh:212 runs once per `Held by` line (731 on HEAD), and `$(dirname "$test_path")` at :223 runs once per path-named line. Measured on HEAD: 2.21 to 2.39 s real, 1.65 to 1.70 s user plus 0.54 to 0.67 s sys. With `${invariants%/*}` and `${test_path%/*}` instead: 0.33 to 0.38 s real, 0.25 to 0.31 s user. Concrete case: a commit that edits any `INVARIANTS.md` or a cited test pays about 2 s more CPU in this one check, close to seven times its cost without the forks, and more than six times the 300 ms budget. The script's own header (:64-66, :137-139) records two earlier removals of per-line process costs of 1.8 s and 1.5 s. Introduced: this branch. Fix size: two lines | FAIL (blocking) |
| B12 | Standards checklist (14:277): a new check answers *Earning the run* | read the diff | no new check. The `vocabulary-paths` scope only follows the new way a file name resolves | PASS |
| B13 | Standards checklist (10-testing:225): "a test name states the behaviour and the condition" | read :320-338 | "refuses a second Held by line under one rule", "refuses a test beside the invariants named by its path", "reads a test in another folder by its path from the application folder" | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | root `scripts/` | `pnpm exec vitest run scripts/check-vocabulary-paths.test.ts --reporter=verbose` | 0. 31 of 31 passed in `scripts/check-vocabulary-paths.test.ts`, including the 3 new ones | PASS |
| C02 | root `scripts/` | planted mutants in a probe copy: (a) deleted the second-`Held by` branch at :176, (b) replaced the path-named-beside condition at :223 with `false` | (a) `× refuses a second Held by line under one rule`, 1 failed of 31. (b) `× refuses a test beside the invariants named by its path`, 1 failed of 31. Both mutants are killed | PASS |
| C03 | repository | `bash scripts/check-vocabulary-paths.sh` on HEAD | 0. It prints "every term names a folder that exists and reaches its invariants, every Held by names a test that exists …" | PASS |
| C04 | @borso-app/pragma | `pnpm --filter @borso-app/pragma exec vitest run --project core --changed 63999c4948a2998576bafc393d24fd6fbf1ae939 --reporter=verbose` | 0, with no test file selected. Not run in effect, because no source of the workspace changed: the diff touches only its `INVARIANTS.md` files, which no test imports | not applicable |
| C05 | @borso-app/pragma | e2e | not run: no api/ or domain/ file changed | not applicable |
| C06 | root `scripts/` | `pnpm exec vitest run scripts/hooks/checks/knowledge-triggers.core.test.ts scripts/hooks/checks/screens-shown.core.test.ts` (the other tests that name `INVARIANTS`) | 0. 85 of 85 passed | PASS |
| C07 | root `scripts/` | every `scripts/**/*.utils.ts` has a sibling `.utils.test.ts` | 2 of 2 present. No gated `.core`, `.utils` or `.adapter` file changed, so `mutate-changed.sh` has nothing to run | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | B1: the gate refuses a line that is not a rule, a continuation, a `Held by` line or blank | `it('refuses a line of prose in a section that is neither a rule nor a Held by line')` at scripts/check-vocabulary-paths.test.ts:268, `expect(runGate(withFile(INVARIANTS_PATH, invariants))).toBe(1)` at :271 | PASS |
| D02 | B1: a bullet's indented continuation is accepted | `it('passes a rule wrapped over two lines and followed by its Held by line')` at :235 | PASS |
| D03 | B2: refuses a backtick | `it('refuses a rule naming code in backticks')` at :253, `.toBe(1)` at :256 | PASS |
| D04 | B2: refuses a rule over 200 characters | `it('refuses a rule over 200 characters')` at :259, `.toBe(1)` at :265. The boundary is covered by `it('passes a rule of 200 characters holding curly apostrophes')` at :296, `.toBe(0)` at :301 | PASS |
| D05 | B3: refuses a rule with no `Held by` line under it | `it('refuses a rule with no Held by line under it')` at :244, `.toBe(1)` at :250 | PASS |
| D06 | B3: refuses a rule with two `Held by` lines | `it('refuses a second Held by line under one rule')` at :320, `.toBe(1)` at :323. The C02 mutant (a) is killed | PASS |
| D07 | B3: refuses a `Held by` line with no rule above it | `it('refuses a Held by line with no rule above it')` at :313, `.toBe(1)` at :317 | PASS |
| D08 | B3: refuses a test beside the file named by its path | `it('refuses a test beside the invariants named by its path')` at :326, `.toBe(1)` at :329. The C02 mutant (b) is killed | PASS |
| D09 | B3: a test beside the file is accepted by its file name alone | `it('passes a glossary whose term reaches its invariants and whose invariant names a real test')` at :123, `expect(runGate(VALID_TREE)).toBe(0)` at :124. The fixture's line is ``Held by: `things.test.ts` › …`` (:40) | PASS |
| D10 | B3: any other test is accepted by its path from the application folder | `it('reads a test in another folder by its path from the application folder')` at :332, `.toBe(0)` at :337 | PASS |
| D11 | B4: every `Held by` line names a test file that exists | `it('refuses a Held by line naming a test file that is not there')` at :172 | PASS |
| D12 | B4: every `Held by` line names a title the file has | `it('refuses a Held by line naming a title the test file does not have')` at :178 | PASS |
| D13 | B4: a kept rule keeps a test already cited, preferring the one beside the file | **structural:** a one-time edit of documents, with no lasting code to test. The probe over base..HEAD found 731 of 731 kept tests among the base citations, and 0 rules where a test beside the file was passed over (A06, A08) | PASS |
| D14 | B5: refuses a section with no rule | `it('refuses a section with no rule under it')` at :304, `.toBe(1)` at :310 | PASS |
| D15 | B6: an over-claiming title is retitled | **structural:** no test file changed in this round (A11) | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep state? | `git diff <base>...HEAD \| grep -nE '^\+.*(insert\(\|update\(\|delete\(\|onConflict\|transaction\()'` prints nothing. No `*.service.ts`, `*.repository.ts` or `*.controller.ts` changed. The changes are a shell gate, its test, a hook scope and documents | PASS |

## Blocking findings

- B11: `$(dirname …)` runs once per `Held by` line at scripts/check-vocabulary-paths.sh:212 and :223. It lifts the `vocabulary-paths` pre-commit check from about 0.3 s to about 2.3 s on HEAD (measured, 3 runs each), against a 300 ms budget. The fix is `${invariants%/*}` and `${test_path%/*}`.

## Non-blocking findings

- A09: 22 kept tests (raw word count) or 14 (without stop words) are not the title that shares most words with the rule. Example: talos routine run keeps "fires the routine …" over "keeps at most 200 characters …".
- B08: a kept test asserts only one claim of a two-claim rule in talos routine run, pragma recovery and talos Todo screen. The other claim is no longer cited, so deleting its test would leave the rule standing with nothing that checks it.

## Notes

- The `held_tests` scope change in `.husky/pre-commit` (:309-317) is code the spec does not name, so the spec is incomplete there. A probe shows it resolves every cited test on HEAD (B10), but no test runs that awk. Should it get a vitest case beside `scripts/check-vocabulary-paths.test.ts`, or move into the gate script so the gate's own suite covers it?
- `docs/standards/01-naming.md` was updated to match behaviours 3 and 4 (:239-260, :327-328). The spec does not name this change, which is consistent with it.
- Spec behaviour 2 allows a rule of two sentences, and behaviour 3 allows one `Held by` line. Together they let a rule make two claims with only one of them cited (B08). Should the rule be one claim per bullet whenever no single test asserts both, or is the half-cited rule the accepted cost of the shorter file?
- Spec behaviour 4's "shares most words" does not say how words are counted. Two reasonable counts disagree on which test to keep (A09). Is "most words" meant as a tiebreak the implementer judges, or as a mechanical rule?
- Before this branch's forks, the gate already took about 0.74 s CPU on HEAD with only the `:212` fork removed (measured). It took 0.3 s with both removed. So the gate fits the budget once B11 is fixed.

## Verdict: FAIL
