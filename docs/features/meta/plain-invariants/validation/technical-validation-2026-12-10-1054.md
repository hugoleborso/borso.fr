# Technical validation — Plain invariants

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (a short-form spec with no plan, passed as `none`)
- Branch: claude/serene-cray-yi7599
- Base: b688463355a9b04e4acb6bb8ce880355a206d654
- Run at: 2026-12-10T10:57:22Z
- Round: 2
- Reviewed: aa075d54f00ff959439d0561823ac81f278b5890
- Touched workspaces: root `scripts/` (the vocabulary gate and its vitest suite, the screens-shown hook and its test), and the `INVARIANTS.md` files of pragma band-links, streaks and catalog

Round 2 reads `git diff 51f6515d08981716aa05af3b9ac8be3e79cb7fcd..HEAD`, which is two commits. `aa075d54f` answers round 1. `fbf12fcc6` is new scope that round 1 never read. It changes `scripts/hooks/checks/screens-shown.core.ts` and its test. The spec does not name that change, so it gets no category A or D row (see Notes), but it is linted, tested and mutation-tested in B and C. HEAD did not move during the review.

The spec was amended after round 1. Behaviour 3 now also claims the gate refuses "a `Held by:` line with no rule above it". Behaviour 5 now claims it refuses "a section with no rule". Behaviour 6 is new. Each gets an A row and a D row below. There is no plan, so the files come from the diff.

0 use cases routed to /visual-validation; out of scope for this report.

No commit after `51f6515d0` dismisses a round-1 finding. The fix commit also answers the three non-blocking findings (A04, B10, D10). They are not re-graded here, except where the fix adds new code.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 2 | A rule of at most 200 characters passes, counted in characters | scripts/check-vocabulary-paths.sh:151-155 | `characters = rule_text` / `continuation_bytes = gsub(/[\200-\277]/, "", characters)` / `characters = length(rule_text) - continuation_bytes` / `if (characters > limit) shape(...)`. Probe in a scratch repository under mawk 1.3.4: 199 characters with two `’` (203 bytes) exits 0. 201 characters (205 bytes) exits 1 with `a rule runs 201 characters, over 200`. 200 characters holding `« à »` exits 0. | PASS |
| A02 | Behaviour 3 (amended) | The gate refuses a `Held by:` line with no rule above it | scripts/check-vocabulary-paths.sh:169-172 | `/^Held by:/ {` / `if (!rule_start) { rule_file = FILENAME; shape(FNR, "a Held by line with no rule above it") }`, with `rule_start = 0` reset on each `## ` at :166. Probe: a `Held by:` line above the section's first rule exits 1 with `INVARIANTS.md:5: a Held by line with no rule above it`. | PASS |
| A03 | Behaviour 5 (amended) | The gate refuses a section with no rule | scripts/check-vocabulary-paths.sh:160-164, 165, 178 | `if (in_section && !rules_in_section) { rule_file = section_file; shape(section_start, "a section with no rule; ...") }`. It is called from `FNR == 1`, from each `/^## /` and from `END`, so the last section of a file and the last file are both checked. | PASS |
| A04 | Behaviour 4 | The kept band-links rule keeps the test that deletes a link | apps/pragma/api/src/band-links/INVARIANTS.md:13 | `Held by: \`api/src/band-links/band-links.controller.test.ts\` › deletes a link once, then answers that it is not found`. The gate on the working tree exits 0, so the title exists. | PASS |
| A05 | Behaviour 2 | A rule is one plain sentence, or two | apps/pragma/api/src/streaks/INVARIANTS.md:48-49; apps/pragma/site/src/routes/catalog/INVARIANTS.md:28-29 | `- The reminder says what a missed day costs, a joker tonight or, with none` / `  left, the flame at midnight.` and `- A chart is named by its one instrument, or Chords or Ensemble when it is` / `  shared, with a rank when a name repeats.` Each is one sentence now. | PASS |
| A06 | Behaviour 6 (new) | A test title that says more than its test asserts is retitled. The preview test no longer claims to drop the poster key. | apps/pragma/cdk/test/stack.test.ts:193, 211 | `it('clones prod into a preview with its passwords and its takes, but no passkey, no avatar key, no concert registration, ...` and the assertion nullifies only `columnsToNullify: { member: ['avatar_s3_key'] }`. All seven `Held by:` lines that cite it use the new title (for example apps/pragma/api/src/realtime/INVARIANTS.md:42). | PASS |
| A07 | Behaviour 1-5 | Every `INVARIANTS.md` at HEAD meets the gate | `./scripts/check-vocabulary-paths.sh` on the working tree at aa075d54f | `[check-vocabulary-paths] every term names a folder that exists ...`, exit 0 | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A03: a 199-character rule with two `’` was refused as 203 characters | `aa075d54f` scripts/check-vocabulary-paths.sh:151-155 | PASS. The same input now exits 0 (A01 probe). |
| R02 | D05: no test sent a non-ASCII rule near the limit | `aa075d54f` scripts/check-vocabulary-paths.test.ts:296 | PASS. `it('passes a rule of 200 characters holding curly apostrophes'` sends `` `- A thing’s name stays${'x'.repeat(179)}.` `` (200 characters, 202 bytes) and expects `.toBe(0)` at :299-301. The byte-counting gate of round 1 would refuse it at 202. |
| R03 | A07: the band-links rule had lost the test that deletes a link | `aa075d54f` apps/pragma/api/src/band-links/INVARIANTS.md:13 | PASS (A04) |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware scripts/check-vocabulary-paths.test.ts scripts/hooks/checks/screens-shown.core.ts scripts/hooks/checks/screens-shown.core.test.ts` | exit 0, no output | PASS |
| B02 | No abbreviations / 1-letter locals | read the diff since 51f6515d0 | none found. The new names are `characters`, `continuation_bytes`, `rules_in_section`, `section_file`, `section_start`, `MARKDOWN_FILE`. | PASS |
| B03 | Magic numbers and strings are named | read the diff | the new regex is the named constant `MARKDOWN_FILE` at screens-shown.core.ts:21. The awk byte range `[\200-\277]` is explained by the comment at check-vocabulary-paths.sh:151. | PASS |
| B04 | No type assertion beyond `as const` / `as unknown`, no `any` | `grep -nP '\bany\b\|\bas (?!const\|unknown)\w'` on the changed TypeScript | only string literals and a comment in screens-shown.core.ts (:37, :40, :106), none added by this branch | PASS |
| B05 | `noUncheckedIndexedAccess` honoured | grep the added lines for an index access | none added | PASS |
| B06 | `useEffect` is a smell | `grep -nE '\buseEffect\('` on the added lines | none found | PASS |
| B07 | Standards checklist (10-testing): "checks that a test name states the behaviour and the condition" | read the 4 new or retitled gate test titles | `it('refuses a rule over 200 characters, and counts a curly apostrophe as one'` at scripts/check-vocabulary-paths.test.ts:259 sends `` `- A thing has a name${', and a name'.repeat(20)}.` ``, which holds no curly apostrophe. The title claims a case the test never sets up, the defect Behaviour 6 removes from the invariants. The curly-apostrophe case is held by the test at :296. Introduced: this branch; Fix size: one line | FAIL (non-blocking) |
| B08 | Standards checklist (01-naming): "checks that a rule in an `INVARIANTS.md` is still true" | read the three changed `INVARIANTS.md` hunks against their tests | the streaks rule is held by `warns a member whose open flame is above 2 days that tonight costs a joker` and `warns a member with no joker left that the flame goes out at midnight`. The catalog rule is held by `names a chart for one instrument after that instrument` and `reads Accords for a ChordPro chart for every instrument`. | PASS |
| B09 | Standards checklist (01-naming): the standard's text matches the gate | docs/standards/01-naming.md:324-327 | `a rule with no \`Held by\` line under it, a \`Held by\` line with no rule above it, and a section with no rule.` matches the two refusals added at check-vocabulary-paths.sh:162 and :170. | PASS |
| B10 | Standards checklist (01-naming): "checks that a comment documents something the code cannot say" | read the added comment | `# mawk counts bytes, so the UTF-8 continuation bytes are taken off.` at check-vocabulary-paths.sh:151 gives the reason for the subtraction | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | root `scripts/` (a gate and a hook no workspace imports, so `--changed` would select nothing) | `pnpm exec vitest run scripts/check-vocabulary-paths.test.ts scripts/hooks/checks/screens-shown.core.test.ts --reporter=verbose` | 0. 64 tests in the two named files passed, among them the 3 new gate tests and `lets a push end that touched no site source, or has not two upstream moves` | PASS |
| C02 | Mutation gate, `screens-shown.core.ts` (a `.core` module under `scripts/`) | `scripts/mutate-changed.sh 51f6515d08981716aa05af3b9ac8be3e79cb7fcd scripts/hooks/checks/screens-shown.core.ts` | 0. 273 mutants killed, 0 survived, score 100.00 | PASS |
| C03 | the gate on the working tree | `./scripts/check-vocabulary-paths.sh` | 0 | PASS |
| C04 | @borso-app/pragma | `pnpm --filter @borso-app/pragma exec vitest run --project core --changed 51f6515d08981716aa05af3b9ac8be3e79cb7fcd --reporter=verbose` | 0, and it named no test file. Not counted as a pass. Since 51f6515d0 pragma changed only three `INVARIANTS.md` files, which no pragma test imports and C03 reads. `stack.test.ts` did not change since round 1, which ran it green. | PASS (n/a) |
| C05 | @borso-app/pragma e2e | not run: no api/ or domain/ file changed (only `INVARIANTS.md` under them) | n/a | PASS |

`git rev-list --merges` from the base to HEAD printed nothing. No lockfile change. No `*.utils.ts` changed.

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Behaviour 2: a rule of at most 200 characters holding non-ASCII passes | `it('passes a rule of 200 characters holding curly apostrophes'` at scripts/check-vocabulary-paths.test.ts:296; `).toBe(0);` at :301 | PASS |
| D02 | Behaviour 2: a rule over 200 characters is refused | `it('refuses a rule over 200 characters, and counts a curly apostrophe as one'` at scripts/check-vocabulary-paths.test.ts:259; `expect(runGate(withFile(INVARIANTS_PATH, invariants))).toBe(1);` at :265 | PASS |
| D03 | Behaviour 3 (amended): a `Held by:` line with no rule above it is refused | `it('refuses a Held by line with no rule above it'` at scripts/check-vocabulary-paths.test.ts:313 removes the only rule, so its section has no rule either. Probe: with the `if (!rule_start)` line deleted from a copy of the gate, that test's exact input still exits 1, on `INVARIANTS.md:3: a section with no rule`. The test stays green with the check removed. Failing case it misses: `## Thing`, then a `Held by:` line, then `- A thing has a name.` and its `Held by:` line. The gate at HEAD refuses that (exit 1, `INVARIANTS.md:5: a Held by line with no rule above it`), and no test would notice if it stopped. Fix size: one line (put the orphan `Held by:` line above the rule instead of deleting the rule). | FAIL (blocking) |
| D04 | Behaviour 5 (amended): a section with no rule is refused | `it('refuses a section with no rule under it'` at scripts/check-vocabulary-paths.test.ts:304 removes the rule and its `Held by:` line, leaving `## Thing` and blank lines. No other check fires on that input. `.toBe(1)` at :310 | PASS |
| D05 | Behaviour 4: the kept band-links rule keeps its `Held by:` lines | **structural:** a one-time edit no test can hold. Checked in A04. | PASS |
| D06 | Behaviour 6: an overclaiming test title is retitled | **structural:** a one-time edit. Checked in A06, and the gate at C03 fails any `Held by:` line still citing the old title. | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep state? | `git diff 51f6515d0..HEAD -- '*.service.ts' '*.repository.ts' '*.controller.ts'` is empty. The code is a commit-time bash gate and a Stop hook predicate. | PASS |

## Blocking findings

- D03 — `refuses a Held by line with no rule above it` (scripts/check-vocabulary-paths.test.ts:313) passes because the section has no rule. Deleting the orphan check leaves it green, so the Behaviour 3 refusal the spec claims is held by no test.

## Non-blocking findings

- B07 — the test title at scripts/check-vocabulary-paths.test.ts:259 says it "counts a curly apostrophe as one", and its input holds no curly apostrophe.

## Notes

- The screens-shown change (`fbf12fcc6`, screens-shown.core.ts:21, :148) is not named by the spec, which is incomplete on that point. It is linted (B01), tested (C01) and holds a 100 mutation score (C02). Its test adds `diff: 'apps/a/site/src/x/INVARIANTS.md'` → `PASS` at screens-shown.core.test.ts:305-307. No tracked `.md` other than `INVARIANTS.md` sits under any `apps/*/site/src`, and no site source imports one (`git grep` printed nothing). `.mdx` is not matched by `/\.md$/u`.
- The character count was probed only under mawk 1.3.4, the only awk here. CI runs the gate (.github/workflows/ci.yml:119), and so does the pre-commit hook on the operator's machine. In a UTF-8 locale, gawk and the macOS awk count characters, and might read `[\200-\277]` as the characters U+0080 to U+00BF, which include `«`, `»` and the non-breaking space. Does the gate then count a French rule a few characters short? That would only make it lenient, never refuse a valid rule. It is unprobed here (logged to kaizen).

## Verdict: FAIL
