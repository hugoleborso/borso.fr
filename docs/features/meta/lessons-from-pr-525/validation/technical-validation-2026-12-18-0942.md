# Technical validation — Friction inventory of PR #525

- Spec: [`../inventory.md`](../inventory.md)
- Plan: none (kaizen sweep)
- Branch: claude/lessons-from-pr-525
- Base: 998fbc031fde35fcefebbd3de9cb4c255fd15fa5
- Run at: 2026-12-18T09:46:44Z
- Round: 1
- Reviewed: 5a22c10a11a0931355922c6a31ec1f101a8704fc
- Touched workspaces: @borso-app/pragma (site), repository tooling (`scripts/blueprints/`, `.claude/skills/blueprint/`), docs

The contract is the inventory's `fixed:` and `dantotsu:` decisions (rows 06, 07, 08, 09) and the knowledge decision of row 01, which rows 02 and 03 merge into. The `no-op` rows (04, 05, 10 to 18) are not code claims and get no row. No merge of `main` sits above the base (`git rev-list --merges` printed nothing). 0 use cases routed to /visual-validation; out of scope for this report.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Row 08 | `useCopyText` presents its result through `useTimedOffer`, which clears before each start, and owns no timer | apps/pragma/site/src/lib/copy-text.hook.ts:13-20 | `// @FollowsBlueprint hook-stateless-callback` / `const feedback = useTimedOffer<'copied' \| 'failed'>(COPY_FEEDBACK_MS);` / `feedback.present(isCopied ? 'copied' : 'failed');`; `present` calls `clearPending()` first at timed-offer.hook.ts:27-28 | PASS |
| A02 | Row 08 | A fake-timer test copies twice and fails before the fix | apps/pragma/site/src/lib/copy-text.hook.test.tsx:76-84 | Red probe, hook restored to the base: `× keeps the second copy message for its full two seconds when the first timer ends`, `Expected: "copied"`, `Received: "none"`; green at HEAD | PASS |
| A03 | Row 08 dantotsu | "copy-text.hook.ts was the only [follower of hook-timer-owned-by-handlers] with no clear" | grep over `@FollowsBlueprint hook-timer-owned-by-handlers` | `debounced-value.hook.ts set=2 clear=1`, `latest-text-save.hook.ts set=2 clear=1`; the other four followers call neither | PASS |
| A04 | Row 09 | `fixed: ee6c5dd4d`, a page test that clicks *Copy order* | apps/pragma/site/src/routes/setlists/SetlistEditorPage.test.tsx:82-85, SetlistOrderPage.test.tsx:219-233 | `fireEvent.click(screen.getByRole('menuitem', { name: 'Copy order' }));`; `(button) => button.textContent === 'Copy order'` then `copy?.click()`. `git show ee6c5dd4d --stat` names both test files | PASS |
| A05 | Row 06 | `docs/standards/blueprint-subjects.json` is deleted, with `--accept`, `acceptSubjects`, `parseSubjectBaseline`, `listVanishedFiles` | diff `D docs/standards/blueprint-subjects.json`; blueprint-indexing.ts:19-23 | The import now reads `describeDetachedClaim, listDetachedClaims, type MarkerClaim`. `grep -rn "blueprint-subjects\|blueprint-indexing.ts --accept\|acceptSubjects\|listVanishedFiles" .claude docs/standards docs/knowledge docs/adr scripts .husky .github CLAUDE.md eslint-rules` prints nothing | PASS |
| A06 | Row 06 | `--check` compares each changed file with its own content at `git merge-base origin/main HEAD` | .claude/skills/blueprint/blueprint-indexing.ts:287-326 | `return git(['merge-base', 'origin/main', 'HEAD']).trim();` / `'--diff-filter=M',` / `comparedFiles.map((filePath) => [filePath, git(['show', \`${baseRevision}:${filePath}\`])])`. Probe 1 (a function planted under the `repository-query` marker above `listTeamMembers` in `registration.repository.ts`, a file the deleted baseline never recorded) → exit 1 with the dantotsu's quoted message | PASS |
| A07 | Row 06 | "A marker moved onto a declaration that already existed passes" | scripts/blueprints/subjects.core.ts:60-63 | `const inserted = gained.filter((subject) => !wasDeclaredAtBase(filePath, subject));` / `const movedOntoExisting = gained.length - inserted.length;` / `return lost.slice(movedOntoExisting)` | PASS |
| A08 | Row 06 dantotsu | "It flags a marker whose base subject is still declared and whose new subject is a declaration the base did not have" | scripts/blueprints/subjects.core.ts:62-63 | Probe 2: the same plant as probe 1 (marker above `listTeamMembers` now names the inserted `countPlantedRows`, `listTeamMembers` still declared), plus `// @FollowsBlueprint repository-query` added above the existing, unmarked `listMembersOfTeams` in the same change → `--check` exit 0, "Annotations are complete". The added marker on an existing declaration counts as a move and excuses the detached one. Introduced: this branch; Fix size: one file | FAIL (non-blocking) |
| A09 | Row 06 dantotsu | "`subjects.core.ts`: 39 tests, 100% coverage, mutation score 100 (49 killed)" | docs/dantotsus/the-baseline-that-only-knew-old-files.md, last line | `pnpm exec vitest run scripts/blueprints/subjects.core.test.ts` → `Tests 18 passed (18)`; coverage 100% and 49 killed both confirmed (C02, C04). The test count is wrong. Fix size: one line | FAIL (non-blocking) |
| A10 | Row 07 | `agent-browser-cli-quirks.md` gains the CDP grant section and an `output` trigger `(Write\|Read) permission denied` | docs/knowledge/agent-browser-cli-quirks.md:21, 505-535 | `- '(Write\|Read) permission denied'`; `## The clipboard refuses until a CDP grant is held open`; `grep -E` of the trigger matches `NotAllowedError: Write permission denied.` | PASS |
| A11 | Rows 01-03 | Knowledge entry `a-canvas-host-hidden-with-display-none-measures-zero` exists, says to guard each side and to check the hidden-state action in a browser | docs/knowledge/a-canvas-host-hidden-with-display-none-measures-zero.md:36-41 | `Guard every resize handler against a zero side, not only against both sides at zero.` / `Check it in a browser with the action that runs while hidden`; all five trigger paths exist; `scripts/check-knowledge-triggers.sh` exit 0 (183 entries) | PASS |
| A12 | Row 06 | `.gitignore` and `generated-reports-are-rebuilt-not-committed.md` stop naming the deleted file as a committed input | .gitignore:41-43; docs/knowledge/generated-reports-are-rebuilt-not-committed.md:20-25 | `# person accepted with \`--accept\`; and the CloudFormation template snapshots,`; `recorded anywhere: \`blueprint-indexing.ts --check\` reads it from each changed file at the merge base` | PASS |
| A13 | Dantotsus | The three new entries carry a valid front matter | docs/dantotsus/*.md | `pnpm exec tsx scripts/quality/check-dantotsu-front-matter.ts` → exit 0, "404 dantotsus carry a complete, resolvable front matter" | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the seven changed `.ts`/`.tsx` files | exit 0, no output | PASS |
| B02 | Typecheck | `tsc -p tsconfig.json --noEmit` (tooling) and `pnpm --filter @borso-app/pragma run typecheck` | both exit 0 | PASS |
| B03 | knip | `pnpm exec knip --no-progress` | exit 0; the removed exports leave no unused export | PASS |
| B04 | No `any` | `grep -nP '\bany\b'` on changed files | only `expect.any(Function)` at SetlistOrderPage.test.tsx:194, 207 (pre-existing, a matcher, not a type) | PASS |
| B05 | Assertions limited to `as const` / `as unknown` | grep `\bas [A-Za-z{]` | only `import * as fs/path` and prose in a test title | PASS |
| B06 | `noUncheckedIndexedAccess` | read in full | subjects.core.ts:64-66 guards `inserted[index]` with `=== undefined ? []`; :84 `claimedNow[filePath] ?? {}`; blueprint-indexing.ts:324 `contentAtBase.get(filePath) ?? ''` | PASS |
| B07 | `useEffect` | `grep -nE '\buseEffect\('` on changed files | none found | PASS |
| B08 | Magic numbers and strings | read in full | `COPY_FEEDBACK_MS = 2000` named; test timings 1500/1000/1999 are the scenario's own steps | PASS |
| B09 | Names carry intent | read in full | no abbreviation or one-letter local. See B10 | PASS |
| B10 | Standards checklist (01-naming): "a `build…` … returns what its verb says" and a name says what it holds | read in full | `export function buildSubjectBaseline(claims: …): SubjectBaseline` at scripts/blueprints/subjects.core.ts:23, and `const recorded = buildSubjectBaseline(atBase);` at :78. Nothing is a baseline or recorded any more: the function groups claims by file, and `recorded` holds the claims read from git at the base. Introduced: pre-existing name, made untrue by this branch; Fix size: one file plus its test | FAIL (non-blocking) |
| B11 | Standards checklist (14-tool-runtime-budgets): a check in `.husky/pre-commit` declares a scope naming everything it reads | .husky/pre-commit:221-224 | The `blueprint-index` check now also reads git history (`merge-base`, `diff`, `show`), which no staged path can make stale; the scope `blueprint_scope` stays the source files, which is what changes its answer. One `git show` per changed marked file | PASS |
| B12 | Standards checklist (01-naming): a comment documents something the code cannot say | read in full | subjects.core.ts:19 Stryker disable reason is pre-existing and checkable. No new comment in blueprint-indexing.ts | PASS |
| B13 | Blueprint markers on new files | read against blueprint-index.md | copy-text.hook.test.tsx:42 `test-hook-probe` (probe component publishing the hook's value, index row 286); SetlistEditorPage.test.tsx:87 `test-component-render`; copy-text.hook.ts:13 `hook-stateless-callback` ("holds no state of its own and hands a component callbacks over … another hook", index row 171). `blueprint-indexing.ts --check` exit 0 | PASS |
| B14 | Standards checklist (10-testing): a test name states behaviour and condition | read in full | e.g. `'keeps the second copy message for its full two seconds when the first timer ends'`, `'accepts a marker moved onto a declaration that already existed at the base'` | PASS |
| B15 | Layer direction | grep `from '../components` in `apps/pragma/site/src/lib` | copy-text.hook.ts:1 imports `../components/molecules/timed-offer.hook`; three other `lib/` modules already import from `components/` (tab-reveal.adapter.ts:1, query-client.setup.ts:6, push-subscription.adapter.ts:4), and lint passes | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma exec vitest run --project core --changed 998fbc031fde35fcefebbd3de9cb4c255fd15fa5 --coverage --reporter=verbose` | 0. 6 files, 59 tests, including `site/src/lib/copy-text.hook.test.tsx` (3), `site/src/routes/setlists/SetlistEditorPage.test.tsx` (2), `site/src/routes/setlists/SetlistOrderPage.test.tsx` (9) | PASS |
| C02 | @borso-app/pragma e2e | not run: no api/ or domain/ file changed | — | PASS |
| C03 | tooling (root) | `pnpm exec vitest run --changed 998fbc031fde35fcefebbd3de9cb4c255fd15fa5 --reporter=verbose`, and the same file with `--coverage --coverage.include=scripts/blueprints/subjects.core.ts` | 0. `scripts/blueprints/subjects.core.test.ts`, 18 tests, 100% statements, branches, functions and lines | PASS |
| C04 | mutation | `scripts/mutate-changed.sh 998fbc031fde35fcefebbd3de9cb4c255fd15fa5 scripts/blueprints apps/pragma` | 0. `subjects.core.ts` 100.00, 49 killed, 0 survived. No gated pragma file changed (the hook is not `.core`/`.utils`/`.adapter`) | PASS |
| C05 | blueprint gate | `pnpm exec tsx .claude/skills/blueprint/blueprint-indexing.ts --check` | 0. "Scanned 3897 source files: 247 blueprint(s), 3817 follower(s). Annotations are complete" | PASS |
| C06 | `*.utils.ts` siblings | no `*.utils.ts` added or changed | — | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Row 08: a second copy within two seconds keeps "copied" for its full two seconds | `it('keeps the second copy message for its full two seconds when the first timer ends', …)` at apps/pragma/site/src/lib/copy-text.hook.test.tsx:76; fails at :81 `expect(readFeedback()).toBe('copied');` (red probe in A02) and :83 `expect(readFeedback()).toBe('none');` | PASS |
| D02 | Row 08: a single copy says "copied" and stops two seconds later | `it('says the text was copied, then stops saying it two seconds later', …)` at copy-text.hook.test.tsx:57; :64 `expect(readFeedback()).toBe('copied');` after 1999 ms, :66 `toBe('none')` after 1 more | PASS |
| D03 | Row 08: a refused copy says "failed" | `it('says the copy failed when the browser refuses it', …)` at copy-text.hook.test.tsx:69; :73 `expect(readFeedback()).toBe('failed');` | PASS |
| D04 | Row 09: *Copy order* on the editor page writes the running order with keys and says so | `it('copies the running order with each key, and says so', …)` at SetlistEditorPage.test.tsx:93; :98-100 `expect(writeText).toHaveBeenCalledExactlyOnceWith('1. Take Five — Dave Brubeck (Ebm)\n2. So What — Miles Davis (Dm)')` | PASS |
| D05 | Row 09: the editor page says the order could not be copied on refusal | SetlistEditorPage.test.tsx:103; :108-111 `expect(await screen.findByRole('alert')).toHaveProperty('textContent', 'The running order could not be copied to the clipboard.')` | PASS |
| D06 | Row 09: *Copy order* on the order page, success and refusal | SetlistOrderPage.test.tsx:235 and :248; :239-241 `toHaveBeenCalledExactlyOnceWith('1. Take Five — Dave Brubeck (Ebm)\n2. So What — Miles Davis')`, :245 `toEqual(['status', 'Copied!'])`, :253-256 `toEqual(['alert', …])` | PASS |
| D07 | Row 06: a marker that now names a declaration inserted under it is flagged | `it('reports a marker that moved onto a declaration inserted under it', …)` at scripts/blueprints/subjects.core.test.ts:82; :92-99 `toStrictEqual([{ … insertedSubject: 'deleteAllEditionRunners' }])`; mutation 100 (C04) | PASS |
| D08 | Row 06: a marker moved onto a declaration that existed at the base passes | subjects.core.test.ts:122, :131 `toStrictEqual([])`; and :134 for a move plus a new marked declaration | PASS |
| D09 | Row 06: a new file has no base and nothing to drift from; a deleted file has nothing to go stale | **structural:** blueprint-indexing.ts:298 `'--diff-filter=M',` selects modified files only, so an added or deleted file never reaches `listDetachedClaims` | PASS |
| D10 | Row 06: `--check` reads the base claims from git at `merge-base origin/main HEAD`, for the files changed since | (none found) No test runs `listSubjectDrift`, `readBaseRevision` or `buildChangedFileSet` (.claude/skills/blueprint/blueprint-indexing.ts:279-326); the dantotsu's proof is a manual plant, which I reproduced (A06). Failing case: change `'--diff-filter=M'` to `'--diff-filter=A'`, or make `readBaseRevision` always return `'HEAD'` in a committed branch → probe 1 exits 0, and every test in C01 to C05 stays green. Not blocking: the wiring works today (probe 1) | FAIL (non-blocking) |
| D11 | Row 07: the clipboard refusal prints the recipe | **structural:** docs/knowledge/agent-browser-cli-quirks.md:21 `'(Write\|Read) permission denied'` matches `NotAllowedError: Write permission denied.` under `grep -E`; `scripts/check-knowledge-triggers.sh` exit 0 | PASS |
| D12 | Row 01: the canvas entry prints on the five canvas hosts | **structural:** a-canvas-host-hidden-with-display-none-measures-zero.md:4-9 list five paths, each exists; `scripts/check-knowledge-triggers.sh` exit 0 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep state across requests? | `git diff --name-status` lists no `*.service.ts`, `*.repository.ts`, `*.controller.ts`, nor any file under `api/` or `domain/`. The only new state is React state inside `useTimedOffer` (per component) and a one-shot CLI (`blueprint-indexing.ts`) with no module-level `Map`/`Set`/`let` added | PASS |

## Blocking findings

- none

## Non-blocking findings

- A08 — a detached marker passes `--check` when the same change adds a same-blueprint marker to an existing unmarked declaration in that file (probe 2), contrary to the dantotsu's countermeasure sentence.
- A09 — the dantotsu `the-baseline-that-only-knew-old-files.md` says 39 tests; `subjects.core.test.ts` runs 18.
- B10 — `buildSubjectBaseline` and `recorded` keep the names of the deleted baseline in subjects.core.ts:23 and :78.
- D10 — the git wiring of `--check` (merge base, changed-file set, `git show`) has no test, so a regression in it leaves every gate green.

## Notes

- `readBaseRevision` (blueprint-indexing.ts:287-293) falls back to `'HEAD'` silently when `origin/main` is missing, after which `--check` compares only uncommitted changes. CI's `build` job checks out with `fetch-depth: 0`, so `origin/main` exists there. Is any place that runs `--check` (a fresh clone with no `origin` remote, a shallow fetch) expected to hit the fallback, and should it say so rather than pass?
- The old gate flagged any recorded subject lost while still declared, so for the 1,666 files the deleted baseline recorded, probe 2's shape was caught before this branch and passes now (inferred from the base `listDetachedClaims`; `registration.repository.ts` itself was not recorded, so probe 2 is not a regression for that file). Is the trade, wider coverage against this one combined edit, intended?
- `--no-renames` with `--diff-filter=M` skips a renamed file, so a marker detached in the same commit as a rename is not compared. Is that acceptable?

## Verdict: PASS
