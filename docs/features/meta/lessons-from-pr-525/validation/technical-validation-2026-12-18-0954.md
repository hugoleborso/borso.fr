# Technical validation — Friction inventory of PR #525

- Spec: [`../inventory.md`](../inventory.md)
- Plan: none (kaizen sweep)
- Branch: claude/lessons-from-pr-525
- Base: 998fbc031fde35fcefebbd3de9cb4c255fd15fa5
- Run at: 2026-12-18T09:57:10Z
- Round: 2
- Reviewed: de50a5a0eb714dd301f6d0ce3ae3cc9f14703daf
- Touched workspaces: @borso-app/pragma (site), repository tooling (`scripts/blueprints/`, `.claude/skills/blueprint/`), docs

Round 2 reads `git diff 5a22c10a11a0931355922c6a31ec1f101a8704fc..HEAD` (4 commits, no merge commit). Round 1 had no blocking finding. The commit messages answer all four round-1 non-blocking findings (A08, A09, B10, D10), so each gets a re-check row. A08 is answered by documenting the gap rather than by a code change, and its row checks that the document says what the commit claims. The fix commits carry new scope: inventory rows 19 to 26, with a code fix for row 19 (`GearStageBoard.tsx`, its i18n keys and a page test, none read in round 1) and a test file for row 20. Categories A and D are walked for those rows. Rows 22, 24, 25 and 26 are `no-op` and get no row. 0 use cases routed to /visual-validation; out of scope for this report.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A14 | Row 19 | "fixed: 2c46705fe". With no channel source, the Channels tab shows an empty state and no copy button | apps/pragma/site/src/components/organisms/GearStageBoard.tsx:142-145 | `const channelList =` / `channelRows.length === 0 ? (` / `<EmptyState icon="clipboard">{t('gear.stage.noChannels')}</EmptyState>`; the `Button` with `copyChannels` is only in the `: (` branch | PASS |
| A15 | Row 19 | "like the gear list's own empty state" | GearStageBoard.tsx:114 | `<EmptyState icon="clipboard">{t('gear.stage.nothing')}</EmptyState>`, the same component and icon | PASS |
| A16 | Row 19 | Visible text through i18n in each declared locale | apps/pragma/site/src/i18n/en.json:548, fr.json:548 | `"noChannels": "No channel is set for this concert yet."` / `"noChannels": "Aucune piste n’est encore définie pour ce concert."` | PASS |
| A17 | Row 20 | "fixed: 056476434". The blueprint check's git calls get a test | scripts/blueprints/blueprint-indexing.test.ts:94-150 | `spawnSync(TSX, [INDEXER, '--check', '--root', directory], …)` against a temporary repository built with `git init`, `commit` and `update-ref refs/remotes/origin/main` | PASS |
| A18 | Row 20 | The fallback to `HEAD` without `origin/main` is no longer silent | .claude/skills/blueprint/blueprint-indexing.ts:302-310 | `} catch {` / `process.stderr.write(` / `` `Blueprint subjects: ${BASE_BRANCH} has no merge base with HEAD here, so markers are compared against HEAD and only uncommitted changes are checked.\n` `` | PASS |
| A19 | Row 20 | `--root` lets the test point the indexer at another repository without changing the default | blueprint-indexing.ts:29-37 | `if (flagIndex === -1) return path.resolve(scriptDirectory, '../../..');` / `if (root === undefined) throw new Error(\`${ROOT_FLAG} needs a directory.\`);`. The default run `pnpm exec tsx .claude/skills/blueprint/blueprint-indexing.ts --check` still exits 0, "Scanned 3897 source files" | PASS |
| A20 | Rows 21, 23 | Merged into `the-clipboard-wall-a-sweep-called-too-small`: a clicked copy writes with no grant, and only reading back needs it | docs/dantotsus/the-clipboard-wall-a-sweep-called-too-small.md:60-62; docs/knowledge/agent-browser-cli-quirks.md:531-534 | `A copy button clicked by the validator writes without any grant, because the click is a user gesture, so only reading the text back needs it`; `Its \`writeText\` runs on a user gesture and succeeds with no grant` | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A08 (non-blocking; dismissed as "fixed in the entry": the false negative is written down, with the rename skip) | `077c25d28` docs/dantotsus/the-baseline-that-only-knew-old-files.md:99-110. The entry now reads `A false negative. When the same change also adds marker B to a declaration that already existed in that file, that addition counts as a move and forgives one lost claim, so an insertion beside it passes` and `A file renamed in the change is not compared (\`--no-renames --diff-filter=M\`)`. Both claims match the code: subjects.core.ts:60-63 (`movedOntoExisting = gained.length - inserted.length`) and blueprint-indexing.ts:315-317. The behaviour itself is unchanged, as the commit says | PASS |
| R02 | A09 (non-blocking) | `077c25d28` the dantotsu's last line: `` `subjects.core.ts`: 18 tests in `subjects.core.test.ts`, 100% coverage, mutation score 100 (49 killed) ``. The run in C02 lists 18 tests of `subjects.core.test.ts`; C03 prints 49 killed | PASS |
| R03 | B10 (non-blocking) | `056476434` scripts/blueprints/subjects.core.ts:7, :23, :78: `type ClaimsByFile`, `export function groupClaimsByFile(claims: readonly MarkerClaim[]): ClaimsByFile`, `const claimedAtBase = groupClaimsByFile(atBase);`. `grep -rn "buildSubjectBaseline\|SubjectBaseline" scripts .claude` prints nothing (knip exit 0) | PASS |
| R04 | D10 (non-blocking) | `056476434` scripts/blueprints/blueprint-indexing.test.ts. Red probes, each restored with `git checkout HEAD --` after: (1) `'--diff-filter=M'` → `'--diff-filter=A'` makes `reports a marker that a committed declaration detached …` and `says it compares against HEAD …` fail; (2) `readBaseRevision` returning `'HEAD'` always makes the same two fail; (3) `git show` of `HEAD:` instead of the base makes `reports a marker that a committed declaration detached …` fail. Every failing case named in round 1 is now caught | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B16 | Lint clean | `pnpm exec oxlint --type-aware` on blueprint-indexing.ts, blueprint-indexing.test.ts, subjects.core.ts, subjects.core.test.ts, GearStageBoard.tsx, SessionGearPage.test.tsx | exit 0, no output | PASS |
| B17 | Typecheck and knip | `pnpm exec tsc -p tsconfig.json --noEmit`, `pnpm --filter @borso-app/pragma run typecheck`, `pnpm exec knip --no-progress` | all three exit 0 | PASS |
| B18 | No `any`; assertions limited to `as const` / `as unknown` | `grep -nP '\bany\b'` and `grep -nE '\bas [A-Za-z{]'` on the changed source files | no `any`; only `import * as fs` / `import * as path` at blueprint-indexing.ts:4-5 | PASS |
| B19 | `noUncheckedIndexedAccess` | read the new code | blueprint-indexing.ts:33-34 `const root = argumentList[flagIndex + 1];` / `if (root === undefined) throw …` | PASS |
| B20 | `useEffect` | `grep -nE '\buseEffect\('` on GearStageBoard.tsx | none found | PASS |
| B21 | Magic numbers and strings | read in full | `ROOT_FLAG = '--root'`, `BASE_BRANCH = 'origin/main'` (blueprint-indexing.ts:26-27); `SPAWN_TIMEOUT_MILLISECONDS = 60_000` in the test | PASS |
| B22 | Names carry intent | read the diff | `readRepositoryRoot`, `OUTPUT_DIRECTORY`, `groupClaimsByFile`, `claimedAtBase`; no abbreviation or one-letter local | PASS |
| B23 | Blueprint marker gate | `pnpm exec tsx .claude/skills/blueprint/blueprint-indexing.ts --check` | exit 0, "Annotations are complete" | PASS |
| B24 | Standards checklist (10-testing): a test name states behaviour and condition | read the new tests | `'says no channel is set, and offers no copy, when nothing on stage takes a channel'`; `'says it compares against HEAD when origin/main is missing, and still checks uncommitted changes'` | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C07 | @borso-app/pragma | `pnpm --filter @borso-app/pragma exec vitest run --project core --changed 5a22c10a11a0931355922c6a31ec1f101a8704fc --coverage --reporter=verbose` | 0. 84 files, 539 tests, including `site/src/routes/sessions/SessionGearPage.test.tsx > … > says no channel is set, and offers no copy, when nothing on stage takes a channel` | PASS |
| C08 | @borso-app/pragma e2e | not run: no api/ or domain/ file changed | — | PASS |
| C09 | tooling (root) | `pnpm exec vitest run --changed 5a22c10a11a0931355922c6a31ec1f101a8704fc --reporter=verbose` | 0. `scripts/blueprints/subjects.core.test.ts` (18) and `scripts/blueprints/blueprint-indexing.test.ts` (3), 21 tests | PASS |
| C10 | mutation | `scripts/mutate-changed.sh 5a22c10a11a0931355922c6a31ec1f101a8704fc scripts/blueprints apps/pragma` | 0. `subjects.core.ts` 100.00, 49 killed, 0 survived. `GearStageBoard.tsx` is not a gated layer | PASS |
| C11 | `*.utils.ts` siblings | no `*.utils.ts` added or changed | — | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D13 | Row 19: a concert with no channel source shows "No channel is set" on the Channels tab | `it('says no channel is set, and offers no copy, when nothing on stage takes a channel', …)` at apps/pragma/site/src/routes/sessions/SessionGearPage.test.tsx:461; :465 `expect(screen.getByText('No channel is set for this concert yet.')).toBeTruthy();`. Red probe with `GearStageBoard.tsx` at the reviewed SHA: `Unable to find an element with the text: No channel is set for this concert yet.` | PASS |
| D14 | Row 19: that tab offers no copy, so no lone heading reaches the clipboard | same test, :466 `expect(screen.queryByRole('button', { name: 'Copy the channels' })).toBeNull();` | PASS |
| D15 | Row 20: `--check` flags a committed detached marker against `origin/main` | `it('reports a marker that a committed declaration detached from its subject since origin/main', …)` at scripts/blueprints/blueprint-indexing.test.ts:95; :108-110 `expect(stderr).toContain(DETACHED_LIST_THINGS);` / `expect(status).toBe(1);`. Fails under probes 1, 2 and 3 of R04 | PASS |
| D16 | Row 20: a marker moved onto an existing declaration passes through the git path | `it('accepts a marker moved onto a declaration that already existed at origin/main', …)` at blueprint-indexing.test.ts:115; :125-126 `expect(stderr).toBe('');` / `expect(status).toBe(0);` | PASS |
| D17 | Row 20: without `origin/main` the check says so and still checks uncommitted changes | `it('says it compares against HEAD when origin/main is missing, …')` at blueprint-indexing.test.ts:132; :142-144 `expect(stderr).toContain(FALLBACK_MESSAGE);` / `toContain(DETACHED_LIST_THINGS)` / `toBe(1)` | PASS |
| D18 | Rows 21, 23: the clipboard knowledge prints on the refusal | **structural:** the merged text sits in docs/knowledge/agent-browser-cli-quirks.md under the trigger `'(Write\|Read) permission denied'` at :21, checked in round 1 (D11) | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E02 | none | Does the round-2 diff write to a database or keep state across requests? | `git diff --stat 5a22c10a1..HEAD` lists no `*.service.ts`, `*.repository.ts`, `*.controller.ts`, nor any file under `api/` or `domain/`. The new module-level values in blueprint-indexing.ts (`REPOSITORY_ROOT`, `OUTPUT_DIRECTORY`) are constants of a one-shot CLI | PASS |

## Blocking findings

- none

## Non-blocking findings

- none

## Notes

- `--check` prints "the index was refreshed" and rewrites `.claude/skills/blueprint/blueprint-index.md` under `--root`, so the new test writes an index into each temporary repository. It is removed in `afterEach`. No finding: the index is not tracked.
- Round 1's notes on the `HEAD` fallback and the rename skip are now answered: the fallback prints its reason (A18) and the rename skip is written in the dantotsu (R01). The trade between the old gate's coverage of 1,666 recorded files and the new false negative stays a documented choice, not a defect.

## Verdict: PASS
