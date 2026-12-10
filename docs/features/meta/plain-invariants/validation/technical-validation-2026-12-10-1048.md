# Technical validation — Plain invariants

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (a short-form spec with no plan, passed as `none`)
- Branch: claude/serene-cray-yi7599
- Base: b688463355a9b04e4acb6bb8ce880355a206d654
- Run at: 2026-12-10T10:52:35Z
- Round: 1
- Reviewed: 51f6515d08981716aa05af3b9ac8be3e79cb7fcd
- Touched workspaces: root `scripts/` (the vocabulary gate and its vitest suite), `@borso-app/pragma` (one retitled test in `cdk/test/stack.test.ts`), and the `INVARIANTS.md` / `VOCABULARY.md` files of banana-rush, borso-fr, borsouvertures, last-loop-lepin, pragma, skull-king and talos

The spec is in the short form (*Goal*, *Behaviour*, *Out of scope*). Category A and D rows come from its five *Behaviour* bullets, and the files come from the diff. The *Goal*'s measured count (1,458 failures on `main`) is context, not a behaviour, and gets no row. *Out of scope* holds no behaviour.

0 use cases routed to /visual-validation; out of scope for this report. Nothing in the spec needs a browser.

The branch moved during the review. `fbf12fcc6 fix(meta): a pushed markdown file under site/src is not a screen` landed at 10:51:35 UTC and touches only `scripts/hooks/checks/screens-shown.core.ts` and its test. This review covers `51f6515d0` only. C01 and C02 ran before that commit, on the reviewed SHA. Round 2 diffs from `51f6515d0` and should read `fbf12fcc6` as new scope.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 1 | Every line under a `## ` section is a rule bullet, its indented continuation, a `Held by:` line or blank, and the gate refuses any other line | scripts/check-vocabulary-paths.sh:158-167 | `/^- / { finish_rule(); rule_file = FILENAME; ...` / `/^[[:space:]]*$/ { close_text(); next }` / `collecting && /^  +[^ ]/ { ... rule_text = rule_text " " line; next }` / `{ rule_file = FILENAME; shape(FNR, "a line that is neither a rule bullet nor a Held by line; ...") }` | PASS |
| A02 | Behaviour 2 | A rule has no code in backticks, and the gate refuses a backtick | scripts/check-vocabulary-paths.sh:150 | `if (index(rule_text, "`")) shape(rule_start, "a rule names code in backticks; ...")` | PASS |
| A03 | Behaviour 2 | A rule is at most 200 characters, and the gate refuses a longer rule | scripts/check-vocabulary-paths.sh:56, 151 | `RULE_CHARACTER_LIMIT=200` / `if (length(rule_text) > limit) shape(rule_start, "a rule runs " length(rule_text) " characters, over " limit ...` | FAIL (blocking) |
| A04 | Behaviour 2 | A rule is one plain sentence, or two | apps/pragma/api/src/streaks/INVARIANTS.md:48; apps/pragma/site/src/routes/catalog/INVARIANTS.md:28 | `- The reminder says what a missed day costs. With a joker left, tonight costs one. With none, the flame goes out at midnight.` / `- A chart is named by the one instrument it is for. A shared chart reads Chords when it is a chord chart, else Ensemble. A repeated name gets a rank.` | FAIL (non-blocking) |
| A05 | Behaviour 3 | Each rule is followed by `Held by:` lines, and the gate refuses a rule with none | scripts/check-vocabulary-paths.sh:152-156, 160 | `if (needs_held) shape(rule_start, "a rule with no Held by line under it; name the test that holds it, or remove the rule")` / `/^Held by:/ { close_text(); needs_held = 0; ...` | PASS |
| A06 | Behaviour 1-3 | Every `INVARIANTS.md` on the branch meets the new shape | `scripts/check-vocabulary-paths.sh` on the working tree at 51f6515d0 | `[check-vocabulary-paths] every term names a folder that exists ...` exit 0 | PASS |
| A07 | Behaviour 4 | Every existing `Held by:` line that still holds a kept rule survives | apps/pragma/api/src/band-links/INVARIANTS.md:8-12 | Kept rule `- Every signed-in member lists, adds and deletes the band's links. A request with no session is refused.` is now held only by `rejects every verb without a session cookie` and `lets any member add a link and lists the links oldest first`. The base line `Held by: ... band-links.controller.test.ts › deletes a link once, then answers that it is not found` was dropped. That test is the only one where a member deletes a link through the API (band-links.controller.test.ts:115-121, `expect(first.status).toBe(200)` ... `expect(await listBandLinks(band)).toEqual([])`). | FAIL (blocking) |
| A08 | Behaviour 4 | The 13 other `Held by:` lines dropped from the base held only rules that were removed | 14 dropped lines found by comparing every `Held by:` line at base and HEAD per file (690 at base, 1,163 at HEAD) | Each traced to its base rule. Examples: `sessions.schema.test.ts › refuses the free-text gear the gear checklist replaced` held the removed column note on `gear`; `home.core.test.ts › lists the songs where the member plays` sat under no rule it asserts; `ConcertsLandingPage.test.tsx › moves the message after the prize coupon ...` held the removed layout sentence. The realtime `stack.test.ts` line survives under its corrected title. | PASS |
| A09 | Behaviour 4 | Every `Held by:` line names a test that exists | scripts/check-vocabulary-paths.sh:72 and the gate run of A06 | `[[ ${test_sources[$1]} == *"'$2'"* \|\| ${test_sources[$1]} == *"\"$2\""* \|\| ${test_sources[$1]} == *"\`$2\`"* ]]`; gate exit 0 | PASS |
| A10 | Behaviour 5 | A section left with no rule is removed, with the `Invariants:` line of its term | apps/borso-fr/VOCABULARY.md, apps/borsouvertures/VOCABULARY.md, apps/talos/VOCABULARY.md; five `INVARIANTS.md` deleted | `-Invariants: \`site/src/styles/INVARIANTS.md\``, `-Invariants: \`api/src/history/INVARIANTS.md\``, `-Invariants: \`api/src/messages/INVARIANTS.md\``. A scan of all 84 tracked `INVARIANTS.md` for a `## ` section with no `- ` bullet printed nothing. | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware scripts/check-vocabulary-paths.test.ts apps/pragma/cdk/test/stack.test.ts` | exit 0, no output | PASS |
| B02 | No abbreviations / 1-letter locals | read the diff of both changed scripts | none found; awk names are `rule_text`, `rule_start`, `needs_held`, `collecting` | PASS |
| B03 | Magic numbers and strings are named | read the diff | the limit is `RULE_CHARACTER_LIMIT=200` at check-vocabulary-paths.sh:56 | PASS |
| B04 | No type assertion beyond `as const` / `as unknown`, no `any` | `grep -nP '\bany\b\|\bas (?!const\|unknown)'` on the changed test | only a string literal at check-vocabulary-paths.test.ts:230 (`'A check, as in [demo](...)'`) | PASS |
| B05 | `noUncheckedIndexedAccess` honoured | read the changed TypeScript | no array index access added | PASS |
| B06 | `useEffect` is a smell | `grep -nE '\buseEffect\('` on changed files | none found | PASS |
| B07 | Standards checklist (01-naming): "checks that a definition in a `VOCABULARY.md` and a rule in an `INVARIANTS.md` are still true" | read the changed `INVARIANTS.md` of band-links, inspirations, realtime, sketches, songs, sessions, streaks, home, band, last-loop-lepin punch and talos todos in full, plus the vocabulary diffs | Sampled rules match their tests' assertions, for example `realtime_connection` in the preview blocklist at apps/pragma/cdk/test/stack.test.ts:205 for "A preview's copy of production and the read-only reader never see a connection". No false rule found in the sample. | PASS |
| B08 | Standards checklist (01-naming): "checks that each test named under a rule asserts that rule" | sampled 10 new `Held by:` pairs and read each test body | e.g. "Picking a new Deezer track clears the Spotify one" is held by song-draft.core.test.ts:276, which asserts `spotifyTrackId: null` after a pick | PASS |
| B09 | Standards checklist (01-naming): "checks that a comment documents something the code cannot say" | read the added comments in check-vocabulary-paths.sh | the comment at :44-46 gives the reason (`it grew into a copy of the code`), and the one at :206-207 the cause (`awk stops at the first file it cannot open`) | PASS |
| B10 | Standards checklist (10-testing): "checks that a test name states the behaviour and the condition" | read the 7 new test titles | `it('refuses a rule longer than one plain sentence allows'` at scripts/check-vocabulary-paths.test.ts:259 names a condition the gate does not check (sentences). The gate checks 200 characters. Introduced: this branch; Fix size: one line | FAIL (non-blocking) |
| B11 | Standards checklist (14-tool-runtime-budgets): "a new check in `.husky/pre-commit` declares a scope ... fits the budget" | the check is the existing `vocabulary-paths` entry (.husky/pre-commit:315-317), with its scope unchanged; timed by hand | `real 0m0.475s` for the whole tree | PASS |
| B12 | Standards checklist (01-naming): the standard's own text matches the gate | docs/standards/01-naming.md:237-251, 321-326 | `It is one bullet of at most 200 characters with no code in backticks` matches the gate's four new refusals | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | root `scripts/` (a gate no workspace imports; the test spawns it by path) | `pnpm exec vitest run scripts/check-vocabulary-paths.test.ts --reporter=verbose` | 0. 25 tests in `scripts/check-vocabulary-paths.test.ts` passed, including the 7 new ones | PASS |
| C02 | @borso-app/pragma | `pnpm --filter @borso-app/pragma exec vitest run --project core --changed b688463355a9b04e4acb6bb8ce880355a206d654 --coverage --reporter=verbose` | 0. 34 tests in `cdk/test/stack.test.ts` passed, among them `clones prod into a preview with its passwords and its takes, but no passkey, no avatar key, ...` | PASS |
| C03 | @borso-app/pragma e2e | not run: no api/ or domain/ file changed (only `INVARIANTS.md` under them) | n/a | PASS |
| C04 | root `scripts/hooks/checks/` (the other tests naming `INVARIANTS.md`) | `pnpm exec vitest run scripts/hooks/checks/knowledge-triggers.core.test.ts scripts/hooks/checks/screens-shown.core.test.ts` | 0, 85 tests | PASS |
| C05 | Mutation gate | no `.core`, `.utils` or `.adapter` file changed (`git diff --name-only ... \| grep -E '\.(core\|utils\|adapter)'` printed nothing) | n/a | PASS |
| C06 | `*.utils.ts` siblings | no `*.utils.ts` added or changed | n/a | PASS |

`git rev-list --merges <base>..HEAD` printed nothing. No lockfile change.

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Behaviour 1: a line of prose in a section is refused | `it('refuses a line of prose in a section that is neither a rule nor a Held by line'` at scripts/check-vocabulary-paths.test.ts:268; `expect(runGate(withFile(INVARIANTS_PATH, invariants))).toBe(1);` at :271 | PASS |
| D02 | Behaviour 1: a bullet's indented continuation is accepted | `it('passes a rule wrapped over two lines and followed by its Held by line'` at scripts/check-vocabulary-paths.test.ts:235; `.toBe(0)` at :241 | PASS |
| D03 | Behaviour 2: a rule naming code in backticks is refused | `it('refuses a rule naming code in backticks'` at scripts/check-vocabulary-paths.test.ts:253; `.toBe(1)` at :256 | PASS |
| D04 | Behaviour 2: a rule over 200 characters is refused | `it('refuses a rule longer than one plain sentence allows'` at scripts/check-vocabulary-paths.test.ts:259, a rule of about 280 ASCII characters; `.toBe(1)` at :265 | PASS |
| D05 | Behaviour 2: a rule of at most 200 characters is accepted | No test sends a rule near the limit or with a non-ASCII character. The probe in A03 shows the missing case fails. | FAIL (blocking) |
| D06 | Behaviour 2: one plain sentence, or two | **structural:** no gate counts sentences, and the spec's *Evidence* line claims only backticks and length. A04 records the two rules that break it. | PASS |
| D07 | Behaviour 3: a rule with no `Held by:` line is refused | `it('refuses a rule with no Held by line under it'` at scripts/check-vocabulary-paths.test.ts:244; `.toBe(1)` at :250 | PASS |
| D08 | Behaviour 4: every `Held by:` still names a test that exists | `it('refuses a Held by line naming a test file that is not there'` and `it('refuses a Held by line naming a title the test file does not have'` (pre-existing, both pass in C01); `it('reads a test title written between double quotes'` at scripts/check-vocabulary-paths.test.ts:286, `.toBe(0)` at :293 | PASS |
| D09 | Behaviour 4: kept rules keep their `Held by:` lines | **structural:** a one-time edit claim no test can hold. It is checked in A07 and A08. | PASS |
| D10 | Behaviour 5: a section with no rule is removed | No test refuses an empty section. A probe tree with `## Thing` and no line under it passes the gate with exit 0. The tree is clean today (A10). | FAIL (non-blocking) |
| D11 | Behaviour 5: its term's `Invariants:` line is removed | `it('refuses a term whose invariants file is not there'` and `it('refuses a term whose invariants file holds only another term'` (pre-existing, pass in C01) | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep state? | `git diff <base>...HEAD -- '*.service.ts' '*.repository.ts' '*.controller.ts' \| wc -l` printed `0`. The only code is a commit-time bash gate and a test retitle. | PASS |

## Blocking findings

- A03 / D05 — mawk 1.3.4, the `awk` here (`/usr/bin/mawk`), counts bytes, not characters. A rule of 199 characters holding two `’` (203 bytes) is refused with `apps/demo/api/src/things/INVARIANTS.md:5: a rule runs 203 characters, over 200`, and the spec allows it. The message also gives a false count. Probed in a scratch repository with the branch's gate. No test sends a non-ASCII rule near the limit.
- A07 — `apps/pragma/api/src/band-links/INVARIANTS.md` keeps "Every signed-in member lists, adds and deletes the band's links". It dropped `Held by: ... band-links.controller.test.ts › deletes a link once, then answers that it is not found`, the only test where a member deletes a link through the API. The "deletes" part of a kept rule is now held by no test, against Behaviour 4.

## Non-blocking findings

- A04 — two rules run three sentences against "one plain sentence, or two": apps/pragma/api/src/streaks/INVARIANTS.md:48 and apps/pragma/site/src/routes/catalog/INVARIANTS.md:28.
- B10 — the test title at scripts/check-vocabulary-paths.test.ts:259 says "longer than one plain sentence allows", while it asserts the 200-character limit.
- D10 — the gate accepts a `## ` section with no rule under it, so Behaviour 5 holds only because the tree is clean today.

## Notes

- The pragma retitle in `apps/pragma/cdk/test/stack.test.ts:193` (dropping "or poster key") is not named by the spec. The new title matches the assertion, which nullifies only `member: ['avatar_s3_key']`. Should the spec mention it as the fix that let the realtime rule keep its `Held by:` line truthfully?
- The gate accepts a `Held by:` line straight under a `## ` heading with no rule above it (probe exit 0). The spec does not forbid that. Should an orphan `Held by:` line be refused like an orphan rule?
- Behaviour 4 lets a rule that a test holds be removed, and the branch does that in several places. For example, the band-links rule "A write announces the band-links written root" went, with its `stale-scope-coverage.test.ts` line. Each one was a judgement call, and this review does not second-guess them.
- `shellcheck` is not installed in this sandbox, so the changed bash gate got no shell lint (logged to kaizen).

## Verdict: FAIL
