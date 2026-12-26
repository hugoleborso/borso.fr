# Technical validation — Friction inventory of PR #588

- Spec: [`../inventory.md`](../inventory.md)
- Plan: none (a kaizen sweep has none by design)
- Branch: claude/lessons-from-pr-588
- Base: 707d8c71da9edd68c028c3615b34ad209842d9af
- Run at: 2026-12-26T11:51:02Z
- Round: 1
- Reviewed: c64e9705201da48b6efff868221a44532c348f60
- Touched workspaces: repository root (`scripts/`, `lint-rules/`, `.claude/`, `docs/`), @borso-app/pragma, @borso-app/archipel, @borso-app/talos, @borso-app/borsouvertures, @borso-app/last-loop-lepin

Three findings block. The unfinished-runs note misses a check-runs read whose path is not the first argument (A12). No test fails when the recorder publishes again or when the opening agent stops publishing (D08). No test fails when a resumed run reads `outcome` again (D03).

Category A holds one row per `fixed:` and `dantotsu:` decision of the inventory, and per countermeasure its three dantotsus claim. The `no-op`, `knowledge` and `merge into` rows change no code. Their files exist (read) and they get no row. Rows 34 and 36 cite commit `eb7bb13e5`, which is an ancestor of `origin/main` (measured, `git merge-base --is-ancestor`, exit 0) and is not in this diff.

0 use cases routed to /visual-validation; out of scope for this report. The diff changes no screen.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Row 01, dantotsu "run record" | The agent that opens the pull request writes no run record | .claude/workflows/feature-pipeline.js:531 | `'Open it ready for review. Write no tracked file before the create call, a friction line included: …'`. The `record(shipLabel, 'open-pr', …)` line is removed from the brief | PASS |
| A02 | Row 01, dantotsu "run record" | A resumed run tells a merged run from an open one by a diff against `main` | .claude/workflows/feature-pipeline.js:193 | ``If ${featureDir}/runs/*/state.json exists and `git diff --quiet origin/main -- <that file>` exits 1, the run is not merged yet`` | PASS |
| A03 | Row 02 | A PASS that leaves a finding starts a fix round and the second run | .claude/workflows/feature-pipeline.js:461, :480 | `return reviewed.verdict === 'FAIL' \|\| (reviewed.findings \|\| []).length > 0;` and `if (runs === 1 && !hasOpenWork(last)) break;` | PASS |
| A04 | Row 02 | Findings of the second run get one closing fix round | .claude/workflows/feature-pipeline.js:499-500 | `if (!hasOpenWork(last)) return null;` then `const closeExit = await fix(kind, last, { findings: [] });` | PASS |
| A05 | Row 03 | The body carries only the UNVERIFIABLE rows of each validator's last run | .claude/workflows/feature-pipeline.js:519 | `const disclosures = [...(reviews.technical.disclosures \|\| []), ...(reviews.visual.disclosures \|\| [])];`. The growing `disclosures.push(...)` is gone (`grep -n "push(" .claude/workflows/*.js`, exit 1) | PASS |
| A06 | Row 04 | The pull request opens ready, never as a draft | .claude/workflows/feature-pipeline.js:543 | `{ outcome: 'pr-opened', url: shipped.url }`. `isDraft` is removed | PASS |
| A07 | Rows 05, 06 | The twelve tests list their sources with a module-level lazy glob, so a changed-only run selects them | apps/pragma/site/src/screens-fit.test.tsx:64 | `const COMPONENT_MODULES = import.meta.glob(['./**/*.tsx', '!./**/*.test.tsx']);`. Measured for seven planted source changes, one per app and layer: each `test:core --changed HEAD` run named the converted test, and four planted `truncate` or `break-words` comments failed it (pragma `screens-fit`, archipel `whole-names`, talos `wrapping`, last-loop-lepin `screens-fit`) | PASS |
| A08 | Rows 05, 06 | A lint rule refuses the three shapes in a front-end test | lint-rules/site-test-lists-sources-as-modules.js:117-123, .oxlintrc.json:971 | `hasQuery \|\| parent.type !== 'VariableDeclarator' \|\| parent.parent.parent.type !== 'Program'`. The rule reports nothing over the 1,293 site test files (measured) | PASS |
| A09 | Rows 07, 09 | The recorder publishes nothing. The agent that opens the pull request publishes the FAIL evidence | .claude/workflows/feature-pipeline.js:409, :531 | `Publish nothing: the agent that opens the pull request does, from that checkout.` and `First run step 6 of .claude/skills/visual-validation/SKILL.md for each visual report of this feature whose FAIL rows cite a screenshot.` | PASS |
| A10 | Row 08 | A published file keeps its path inside the run's folder | scripts/pr/publish-screenshots.sh:78-80, :104 | `sed -E 's#^.*/\.pending-upload/[^/]+/##; t; s#^.*/##'` and `--cacheinfo "100644,$blob,$target/$(published_name "$file")"` | PASS |
| A11 | Row 11 | `/open-pr` publishes each run's folder | .claude/skills/open-pr/SKILL.md:32 | "Run `scripts/pr/publish-screenshots.sh --pr <pr_number> <folder>` for each one, and link the last." | PASS |
| A12 | Row 30 | The unfinished-runs note answers `gh api …/check-runs` | scripts/hooks/checks/empty-checks-means-conflict.core.ts:4 | `const CHECK_RUNS_READ = /\bgh\s+api\s+\S*\/check-runs\b/u;`. Failing case, measured: command `gh api -H "Accept: x" repos/o/r/commits/abc/check-runs` with output `{"total_count":1,"check_runs":[{"name":"b","status":"queued"}]}` gives `{"kind":"pass"}`, where the note "Still running: b" is expected. `\S*` allows no flag between `api` and the path, so `--paginate`, `-H` or `-X GET` first silences the hook | FAIL (blocking) |
| A13 | Row 30 | The body-sanitizer hook is removed | scripts/hooks/hook-events.ts (diff) | `-import { githubPrBody } from './checks/github-pr-body.core.ts';` and `-    githubPrBody,`. No importer of `github-pr-body` or `markdown-code` remains under `scripts/` (grep) | PASS |
| A14 | Row 12 | A body file an earlier part of the same command names is refused, the checker excepted | scripts/hooks/pull-request-call.core.ts:319-335 | `changed.has(path) ? null : (written.get(path) ?? world.readText(path))`, `if (call.words.some((word) => BODY_CHECKER.test(word.value))) continue;`, `for (const word of call.words) changed.add(resolve(directory, word.value));`. Probed: `sed … body.md && check-pr-body.ts body.md && gh pr create` is refused, and so is the checker followed by a `sed` | PASS |
| A15 | Row 15 | A brief that names `scripts/adr.sh` passes, and the refusal says so | scripts/hooks/checks/spec-brief-runs-a-skill.core.ts:10, :20 | `const ADR_SCRIPT = /scripts\/adr\.sh\b/u;` and `const walks = [SKILL_NAMED, PLAN_PATH, BEHAVIOURS_WALK, ADR_SCRIPT];` | PASS |
| A16 | Row 18 | The template's pointer to a missing section is gone | .claude/skills/specification/template.md:15 | "so it returns the question to its caller and ticks the box once the answer comes back in its brief". `grep -rn "piloted subagent" .claude/skills/specification/` exits 1 | PASS |
| A17 | Row 27 | `screens.ts` prints "scrolls nowhere but through one list" | scripts/browser/screens.ts:28 | `` `${size} ${scan === '"[]"' ? 'scrolls nowhere but through one list' : scan}\n` `` | PASS |
| A18 | Row 29 | `screens.ts` makes its output folder | scripts/browser/screens.ts:15 | `mkdirSync(resolve(folder), { recursive: true });` | PASS |
| A19 | Row 38 | The cost row is written | docs/features/meta/lessons-from-pr-588/cost.md:5 | `\| #588 \| feature \| session_01K69KnBXLbERBj8L19kfAAu …` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <the 25 changed .ts, .tsx and .js files>` | exit 0, no output | PASS |
| B02 | Type assertions limited to `as const` and `as unknown`, no `any` | `grep -nw any` and `grep -nE '\bas [A-Za-z<{\[]'` over the same files | Every hit is prose in a string, a test name or a comment. No assertion and no `any` type | PASS |
| B03 | Standards checklist | read in full | The diff changes no source file under `apps/` or `infra/`, only twelve test files, and no `VOCABULARY.md` or `INVARIANTS.md`. No file to read against the `reviewer` bullets | PASS |
| B04 | Standards checklist: "`reviewer` checks that a file name says what the file holds" (01-naming.md:360), applied to a hook | read in full | `name: 'empty-checks-means-conflict'` at scripts/hooks/checks/empty-checks-means-conflict.core.ts:24, in a check that no longer holds the empty-checks note. Measured: `gh api repos/o/r/commits/abc/check-runs` answering `{"total_count":0,"check_runs":[]}` gives `{"kind":"pass"}`. The commit message names the property dropped with `github-pr-body` and not this one. The knowledge trigger `"total_count":\s*0` of `a-conflicted-pull-request-gets-no-checks.md` still fires on Bash output (read in `knowledge-triggers.core.ts:157`). Introduced: this branch; Fix size: one file | FAIL (non-blocking) |
| B05 | The rule refuses only what its message names | probe file linted with `pnpm exec oxlint` | lint-rules/site-test-lists-sources-as-modules.js:119 matches any `import.meta.<x>()` call. `const inner = import.meta.resolve('./App');` inside `it` got the glob message. `import.meta.glob('./**/*.tsx', { 'query': '?raw', eager: true })` at module level, with the key quoted, got none, because `isQuery` reads an `Identifier` key only (line 115). Introduced: this branch; Fix size: one file | FAIL (non-blocking) |
| B06 | A published file keeps its path whatever folder it comes from | probe test beside `publish-screenshots.test.ts` | scripts/pr/publish-screenshots.sh:79 keys the kept path on a `/.pending-upload/` segment. `--pr 512 <folder>` on a folder outside one, upload refused, with `I1/375x553.png` and `I2/375x553.png`, pushed one file `pr-512/run/375x553.png` and exited 0. The same loss with `.pending-upload/<stamp>/I1/375x553.png` given from inside the validation folder, where no slash precedes the segment. Every documented caller passes a path from the repository root, which keeps both files (measured). Introduced: this branch; Fix size: one file | FAIL (non-blocking) |
| B07 | Dantotsu front matter resolves | `pnpm exec tsx scripts/quality/check-dantotsu-front-matter.ts` | exit 0, "485 dantotsus carry a complete, resolvable front matter" | PASS |
| B08 | Knowledge entries carry a matchable trigger | `bash scripts/check-knowledge-triggers.sh` | exit 0, "195 knowledge entries, each with a trigger a hook can match" | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | repository root | `pnpm exec vitest run --changed 707d8c71da9edd68c028c3615b34ad209842d9af --reporter=verbose` | 0. 12 files, 293 tests, among them `lint-rules/site-test-lists-sources-as-modules.test.js`, `scripts/feature-pipeline-workflow.test.ts` (26), `scripts/hooks/pull-request-call.core.test.ts`, `scripts/hooks/checks/empty-checks-means-conflict.core.test.ts`, `scripts/hooks/checks/spec-brief-runs-a-skill.core.test.ts`, `scripts/pr/publish-screenshots.test.ts` | PASS |
| C02 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed 707d8c71da9edd68c028c3615b34ad209842d9af --coverage --reporter=verbose` | 0. 4 files, 126 tests: `api/src/realtime/derived-read-roots.test.ts`, `site/src/components/atoms/Icon.test.tsx`, `site/src/lib/queries/query-key-roots.test.ts`, `site/src/screens-fit.test.tsx` | PASS |
| C03 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:e2e --changed 707d8c71da9edd68c028c3615b34ad209842d9af --reporter=verbose` | 0, "No test files found". The one changed `api/` file is `derived-read-roots.test.ts`, which both e2e projects exclude and C02 runs. No `api/` or `domain/` source changed | not run: no e2e file selected |
| C04 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run test:core --changed 707d8c71da9edd68c028c3615b34ad209842d9af --coverage --reporter=verbose` | 0. 5 files, 214 tests: `DismissLayer.test.tsx`, `SheetPanel.test.tsx`, `brass-rimmed-look.test.ts`, `whole-names.test.tsx`, `outside-game-surfaces.test.ts` | PASS |
| C05 | @borso-app/talos | same command with `@borso-app/talos` | 0. `site/src/styles/wrapping.test.ts`, 2 tests | PASS |
| C06 | @borso-app/borsouvertures | same command with `@borso-app/borsouvertures` | 0. `site/src/styles/tokens.test.ts`, 4 tests | PASS |
| C07 | @borso-app/last-loop-lepin | same command with `@borso-app/last-loop-lepin` | 0. `site/src/screens-fit.test.tsx`, 84 tests | PASS |
| C08 | every touched workspace | each `*.utils.ts` has a sibling `*.utils.test.ts` | `find` over the five apps, `scripts/` and `lint-rules/` lists no file without one. The diff adds none | PASS |

## D. Test coverage of spec

The inventory has no *Use cases* section. The rows are the `fixed:` and `dantotsu:` claims of category A, in its order.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | A01: the opening agent's brief asks for no run record | `it('drives a spec from plan to a pull request that is ready, whatever a validator could not verify')` at scripts/feature-pipeline-workflow.test.ts:174. Fails on `expect(find(run, 'open-pr-01').prompt).not.toContain('journal.md.jsonl');` (:203) | PASS |
| D02 | A01: the brief says to write no tracked file before the create call | (none found). With that sentence deleted from feature-pipeline.js:531, `pnpm exec vitest run scripts/feature-pipeline-workflow.test.ts` still passes 26 of 26 (measured) | FAIL (non-blocking) |
| D03 | A02: a resumed run is told from a merged one by `git diff --quiet origin/main` | (none found). With the start brief put back to "exists with no outcome set", the same run passes 26 of 26 (measured). No agent writes `outcome` any more (A01), so that brief would resume every merged run | FAIL (blocking) |
| D04 | A03: a PASS with a finding gets a fix round and a second run | `it('runs a fix round and a second run on a PASS that leaves a finding, and keeps it out of the body')` at scripts/feature-pipeline-workflow.test.ts:206. Fails on `expect(run.labels.slice(6)).toEqual([... 'implementation-03', 'integrate-02', 'technical-validation-02', ...])` | PASS |
| D05 | A04: what the second run leaves open gets a closing fix round, and a product call leaves as a question | `it('closes what the second run leaves open before the pull request, and asks a product call')` at :231. Fails on `expect(closed.labels.slice(-3)).toEqual(['implementation-04', 'integrate-04', 'open-pr-01']);` and `expect(asked.labels).not.toContain('open-pr-01');` | PASS |
| D06 | A05: the body holds the last run's UNVERIFIABLE rows and no finding | same test, `expect(find(closed, 'open-pr-01').prompt).not.toContain('row 34');` (:258) and `.not.toContain('Question:')` (:259). Also `toContain('- nothing to disclose')` (:228) | PASS |
| D07 | A06: the pull request opens ready on a PASS_EXCEPT_UNVERIFIABLE | test at :174, `expect(run.outcome).toEqual({ outcome: 'pr-opened', url: 'https://github.com/o/r/pull/1' });` (:185) and `toContain('Open it ready for review')` | PASS |
| D08 | A09: the recorder publishes nothing, and the opening agent publishes the FAIL evidence | (none found). With the recorder brief put back to "run step 6 … for each file a FAIL row cites", the workflow test passes 26 of 26. With the "First run step 6 …" sentence deleted from the opening brief, it passes 26 of 26 (both measured). Either reversion ships unseen: the first returns the refusal of row 07, the second leaves a FAIL report linking screenshots nobody published (row 10) | FAIL (blocking) |
| D09 | A07: a changed source selects the test that scans it | **structural:** a lazy module-level glob is a set of dynamic imports in the test's module graph, e.g. apps/pragma/site/src/screens-fit.test.tsx:64. The rule of D10 keeps the shape, and the seven planted changes of A07 measured the selection | PASS |
| D10 | A08: the rule refuses `readdirSync`, a glob with a `query`, and a glob outside a module-level `const` | `createRuleTester('apps/pragma/site/src/screens-fit.test.tsx').run('site-test-lists-sources-as-modules', …)` at lint-rules/site-test-lists-sources-as-modules.test.js:8. Six `invalid` cases, each with `errors: ERRORS`, and two further testers for a file that is not a test and for a back-end test | PASS |
| D11 | A10: two files of the same name in two row folders both publish | `it('keeps the folder a file has inside its pending run, since every row names its shots after the sizes')` at scripts/pr/publish-screenshots.test.ts:153. Fails on ``expect(result.stdout).toBe(`${URL_BASE}/I1/375x553.png\n${URL_BASE}/I2/375x553.png\n`);`` | PASS |
| D12 | A10: the refused upload keeps sub-folders on the orphan branch, and the gallery page lists them | `it('puts the folder on the orphan branch when the upload is refused, without asking for a comment')` at :207. Fails on ``toBe(`pr-512/${STAMP}/a.png\npr-512/${STAMP}/row/e.png`)`` (:221). Gallery at :198 | PASS |
| D13 | A12: the note names the runs still going and a partial page on a `gh api` read | `it('names the runs still going')` at scripts/hooks/checks/empty-checks-means-conflict.core.test.ts:40 and `it('names a page that leaves runs out, alongside the runs still going')` at :49. Fail on ``expect(contextOf(checksRead(page))).toBe(`${HEADER}\n${STILL_RUNNING}`);`` | PASS |
| D14 | A12: the same note when a flag precedes the path | (none found). Every case reads `const READ = 'gh api repos/o/r/commits/abc/check-runs';` (:11). The failing case is A12's | FAIL (blocking) |
| D15 | A14: a body file an earlier call names is unreadable, and the checker does not count | `it('reads no body file an earlier part of the same command names, but for the checker')` at scripts/hooks/pull-request-call.core.test.ts:370. Fails on the `unreadable: expect.stringMatching(/…an earlier part of this command names: \/s\/body\.md\. …/u)` case and on `toMatchObject({ body: { text: 'B' } })` for the checker | PASS |
| D16 | A15: an ADR brief passes, and the refusal names the script | `it.each` case `'a brief that writes an ADR of the spec'` at scripts/hooks/checks/spec-brief-runs-a-skill.core.test.ts:58, and the refusal's expected lines at :50 | PASS |
| D17 | A17: the scan's word for an empty result | **structural:** the literal at scripts/browser/screens.ts:28 is the only thing printed for `'"[]"'`. The script drives a live browser and has no test file | PASS |
| D18 | A18: a missing output folder | **structural:** scripts/browser/screens.ts:15 runs `mkdirSync(resolve(folder), { recursive: true })` before the first `browse` call | PASS |

A11, A13, A16 and A19 are a skill's text, a removal and two documents. They have no behaviour to test.

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep state? | `git diff 707d8c71da9edd68c028c3615b34ad209842d9af...HEAD --name-only -- '*.service.ts' '*.repository.ts' '*.controller.ts'` prints nothing. The only `apps/` files changed are twelve `*.test.ts(x)` files. `changed` and `written` at scripts/hooks/pull-request-call.core.ts:318-319 are locals of one hook call | PASS |

## Blocking findings

- A12 — `gh api -H "Accept: x" repos/o/r/commits/abc/check-runs` with a queued run gets no unfinished-runs note, because `CHECK_RUNS_READ` allows no flag between `api` and the path.
- D14 — no test reads check runs with a flag before the path, which is how A12 passed its suite.
- D08 — no test fails when the recorder brief publishes again, nor when the opening brief stops publishing the FAIL evidence.
- D03 — no test fails when the start brief resumes on "no outcome set" again, which no agent writes any more.

## Non-blocking findings

- B04 — the check named `empty-checks-means-conflict` no longer answers an empty checks list, and the commit message does not name that dropped note.
- B05 — the lint rule reports `import.meta.resolve()` inside a function with the glob message, and misses a glob whose `'query'` key is quoted.
- B06 — `published_name` falls back to the basename outside a `/.pending-upload/` segment, so two rows' shots of one size become one file there.
- D02 — no test holds the "Write no tracked file before the create call" sentence of the opening brief.

## Notes

- Is the unfinished-runs note meant to stay silent on `gh api …/check-runs --jq '<filter>'`? Measured: with `--jq '.check_runs[] | {name,status}'` and a queued run the hook passes, because the output is no page. The test "stays silent … on a read it cannot parse as a page of runs" pins it as intended. A session trims a check-runs read with `--jq` to keep it short, so the note may reach few reads.
- `docs/knowledge/a-conflicted-pull-request-gets-no-checks.md` still tells the reader to call `mcp__github__pull_request_read method:get`, a tool the inventory's row 30 says a hosted session no longer has. The file is not in the diff. Should the sweep that retired the hook's note give that entry its `gh api` form?
- `docs/dantotsus/a-knowledge-entry-did-not-stop-the-second-hit.md:63` says the check "matches `mcp__github__pull_request_read`, fires only when `total_count` is `0`". That is no longer what the file does. It is a dated record, and the dantotsu gate passes (B07).
- The dantotsu on the name-cutting test says `vitest related` selects 8 files after the fix. This run used `test:core --changed HEAD` with `// truncate` planted in `BandSpotifyRow.tsx` and saw 9 files, `screens-fit.test.tsx` among them and failing. The command differs, so the counts are not compared.
- The figures of `cost.md` come from `get_session` and the workflow's own report. This run could read neither, so A19 holds the file and its row, not its numbers.
- `apps/archipel/site/src/components/brass-rimmed-look.test.ts:33` globs `./**/*.{ts,tsx}` with no exclusion and filters the test files after, so every test file under `components/` is in its graph. Does a change to any of them need to select it?
- Every probe file is deleted, and `git status --short` lists only this report's folder.

## Verdict: FAIL
