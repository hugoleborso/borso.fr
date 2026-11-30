# Technical validation — Friction inventory of PR #434

- Spec: [`../inventory.md`](../inventory.md) (kaizen sweep inventory; its `fixed:` and `dantotsu:` decisions are the claims)
- Plan: none (kaizen sweep, no plan by design)
- Branch: claude/lessons-from-pr-434
- Base: c0e72afcd720810086f46ad50bcaf06a10af56d8
- Run at: 2026-11-30T21:46:30Z
- Round: 2
- Reviewed: 652cd56c9048010f55a362bb74965a6c8c7eb5cc
- Touched workspaces: root (`scripts/`, `.husky/`, `docs/dantotsus/`)

Round 2 reads `git diff 2655abcc653b8bb13efa5cb8ec1740a40f9bcf68..652cd56c9`. Four commits: `2301f2296` (dantotsu text), `b7cb62d61` (friction log), `fbe4df55f` (the round-1 fixes) and `652cd56c9` (path resolution in the new lint test). No merge commit. HEAD stayed at the reviewed SHA for the whole review, so tests and probes ran in the working tree. No commit message dismisses a round-1 finding. `fbe4df55f` claims fixes for D04, D08, B10, D02 and two notes, and each claim gets a row below. The fix commits carry no new scope: no app, no new spec claim. Categories A and D are walked only for what the fixes touched. 0 use cases routed to /visual-validation; out of scope for this report.

Each "planted" probe below edited one line in the working tree, ran the named test, and restored the file with `git checkout`. `git status --porcelain` was empty after every probe.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Row 01 | dantotsu `the-decision-he-had-to-recall-from-a-label`, option C kept (round 1 asked round 2 to read `2301f2296`) | docs/dantotsus/the-decision-he-had-to-recall-from-a-label.md:84-90 | `**Type:** knowledge (level 5), option C.` / `So option A, which forbids the reply, is set aside on its premise.` The commit adds the operator's reason and keeps option C. `pnpm exec tsx scripts/quality/check-dantotsu-front-matter.ts` prints `356 dantotsus carry a complete, resolvable front matter`. | PASS |
| A02 | Row 12 | `kaizen.sh` logs a line that starts at `--from` or `--where`, and its comment now says so | scripts/kaizen.sh:51-53 | `# Logging is \`log\`, or a line opening on \`--from\` or \`--where\`, the form older` / `# briefs show. Any other first word is refused`. The `case` arm is unchanged since round 1. | PASS |

## Round-1 findings

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | D04 (blocking): no test logs a line starting at `--where` | `fbe4df55f` scripts/kaizen.test.ts:179-190, `['--where', SEEN, '\`main\` the list carries a count']`, asserting `expect(repository.kaizen(repository.directory, ...command).status).toBe(0);` and `.toContain(line)`. Planted: `log \| --from \| --where)` changed to `log \| --from)` in kaizen.sh. Result: `× logs a line that starts at --where, …`, `Tests 1 failed \| 13 passed`. Restored. | PASS |
| R02 | D08 (blocking): no test runs the pre-commit shared-package scope | `fbe4df55f` scripts/pre-commit-shared-scope.test.ts:36-42. It extracts the hook's own scope line with `/git diff --cached [^)]*-G'@borso\/shared' -- apps/u` (line 8), renames an importer in a scratch repository and asserts `expect(listed).toContain('storage.adapter.test.ts');`. If the line stops matching, the fallback `'false'` (line 27) makes `execFileSync` throw, so the test fails loudly. Planted: `--no-renames ` removed from .husky/pre-commit. Result: `× lists an importer renamed into a test file, …`, `Tests 1 failed \| 1 passed`. Restored. | PASS |
| R03 | B10 (non-blocking): test title named `--where` but ran `--from` only | `fbe4df55f` scripts/kaizen.test.ts:179-184. The case is now `it.each` with title `'logs a line that starts at %s, …'`, and each row runs the flag its title names. | PASS |
| R04 | D02 (non-blocking): no suite runs the declaration-file branch of `lint-staged-files.sh` | `fbe4df55f` and `652cd56c9`, scripts/lint-staged-files.test.ts:10-17. It lints `apps/pragma/site/src/lib/query-client.setup.ts`, whose line 50 reads `buster: __BUILD_VERSION__,`, declared in apps/pragma/site/src/types.d.ts:4. Assertions: `expect(run.stdout + run.stderr).not.toContain('no-unsafe-assignment');` and `expect(run.status).toBe(0);`. Planted: lines 107-109 of lint-staged-files.sh deleted. Result: `query-client.setup.ts:50:3: Unsafe assignment of an error typed value`, test failed. Restored. | PASS |
| R05 | Note: pragma's third copy of the API port was unchecked | `fbe4df55f` scripts/dev-ports.test.ts:39-46, `'names the port %s listens on in every test setup'`, asserting `expect(named.filter((port) => port !== listened)).toEqual([]);`. Planted: `DEFAULT_API_PORT = 3001` in apps/pragma/test/dev-database.setup.ts:6. Result: `× names the port apps/pragma/api/src/main.dev.ts listens on in every test setup`. Restored. | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware scripts/dev-ports.test.ts scripts/kaizen.test.ts scripts/lint-staged-files.test.ts scripts/pre-commit-shared-scope.test.ts` | exit 0, no output | PASS |
| B02 | knip | `pnpm run knip` | exit 0. It printed 8 configuration hints, none about a changed file. The `652cd56c9` refusal it fixed no longer appears. | PASS |
| B03 | Shell syntax | `bash -n scripts/kaizen.sh` | exit 0. Only a comment changed. | PASS |
| B04 | No abbreviations / 1-letter locals | read the changed lines | `listened`, `named`, `setup`, `directory`, `repositories`, `listed`, `run`. The one `_` is the unused title argument of `it.each` (kaizen.test.ts:184). | PASS |
| B05 | Magic strings are named | read the changed lines | Named: `PRE_COMMIT`, `SHARED_SCOPE`, `IMPORTER`, `ROOT`, `GATE`, `READS_A_DECLARED_GLOBAL`. | PASS |
| B06 | No `any`, assertions only `as const`/`as unknown` | `grep -nP '\bany\b\| as (?!const\|unknown)'` on the four changed test files | none found | PASS |
| B07 | `noUncheckedIndexedAccess` | read the changed lines | `?.[1] ?? []` (dev-ports.test.ts:42), `?.[1]` (line 40), `?.[0] ?? 'false'` (pre-commit-shared-scope.test.ts:27). | PASS |
| B08 | `useEffect` is a smell | `grep -nE '\buseEffect\('` on the changed files | none found | PASS |
| B09 | Standards 10: "a test name states the behaviour and the condition" | read the four new `it` names | `'lists an importer renamed into a test file, so the gate runs on that commit'`, `'lists nothing when no staged app line names @borso/shared'`, `'keeps the declaration files of a project, so a staged file reading a declared global passes'`, `'names the port %s listens on in every test setup'`. Each body sets up its named condition. | PASS |
| B10 | Scratch-repository tests clear the hook's git variables | `grep -n setup vitest.config.ts` | `setupFiles: ['scripts/git-hook-variables-cleared.setup.ts']` (vitest.config.ts:11) deletes `GIT_DIR`, `GIT_INDEX_FILE`, `GIT_WORK_TREE` and `GIT_PREFIX` before every `scripts/` test, so pre-commit-shared-scope.test.ts cannot act on the checkout when the pre-push `tooling` gate runs it. | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | root (`scripts/`) | `pnpm exec vitest run --changed $(git rev-parse 2655abcc653b8bb13efa5cb8ec1740a40f9bcf68) --reporter=verbose` | 0. `Test Files 4 passed (4)`, `Tests 30 passed (30)`. Named: scripts/dev-ports.test.ts (13), scripts/kaizen.test.ts, scripts/lint-staged-files.test.ts (1), scripts/pre-commit-shared-scope.test.ts (2). | PASS |
| C02 | apps | none | No file under `apps/` or `infra/` changed since the reviewed SHA. Round 1 ran pragma, talos, banana-rush and skull-king (its C02-C07). | PASS |
| C03 | gated files | `scripts/mutate-changed.sh` | No `.core`, `.utils` or `.adapter` module or test changed since the reviewed SHA. | PASS |
| C04 | `*.utils.ts` siblings | changed files | The round-2 diff adds and changes no `*.utils.ts`. | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Row 12: a line starting at `--where` is logged | `it.each(…)('logs a line that starts at %s, …')`, row `'--where'`, at scripts/kaizen.test.ts:179-190. Assertion: `expect(readFileSync(join(repository.directory, FRICTION_LOG), 'utf8')).toContain(line);` with `line = '\`main\` the list carries a count'`. Red when planted (R01). | PASS |
| D02 | Row 20: a pure rename of an importer triggers the shared-package gate | `it('lists an importer renamed into a test file, so the gate runs on that commit')` at scripts/pre-commit-shared-scope.test.ts:36. Assertion: `expect(listed).toContain('storage.adapter.test.ts');` (line 41). Red when planted (R02). | PASS |
| D03 | Row 10: staged lint keeps unimported `.d.ts` | `it('keeps the declaration files of a project, …')` at scripts/lint-staged-files.test.ts:10. Assertion: `expect(run.stdout + run.stderr).not.toContain('no-unsafe-assignment');` (line 16). Red when planted (R04). | PASS |
| D04 | Row 15: every copy of the API port agrees | `it.each(DEV_ENTRY_POINTS)('names the port %s listens on in every test setup')` at scripts/dev-ports.test.ts:39. Assertion: `expect(named.filter((port) => port !== listened)).toEqual([]);` (line 45). Red when planted (R05). | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the round-2 diff write to a database or keep state? | `git diff 2655abcc6..HEAD --name-only` lists four test files, one shell comment and three documents. No `*.service.ts`, `*.repository.ts` or `*.controller.ts`. The one module-level array, `repositories` (pre-commit-shared-scope.test.ts:11), is test cleanup state emptied by `afterEach`. | PASS |

## Blocking findings

- None.

## Non-blocking findings

- None.

## Notes

- scripts/lint-staged-files.test.ts covers the declaration-file branch only while `apps/pragma/site/src/lib/query-client.setup.ts` reads `__BUILD_VERSION__`. If that line moves to another file, the test stays green and stops covering the branch. Should the test assert the fixture still reads the global, for example with a `toContain('__BUILD_VERSION__')` on the file?
- scripts/lint-staged-files.test.ts and scripts/pre-commit-shared-scope.test.ts reach their subjects through `spawnSync` and `readFileSync`, not imports. Per `docs/knowledge/vitest-changed-skips-a-test-that-reads-files.md`, the pre-push `tooling` gate (`vitest run --changed`) will not select them when only `lint-staged-files.sh` or `.husky/pre-commit` changes. CI's full run still does. This is the same question round 1 asked about dev-ports.test.ts.
- pre-commit-shared-scope.test.ts runs `git commit` with the user's global configuration. Here `/root/.gitconfig` sets `commit.gpgsign true`, and the test passed because the signer is available. scripts/kaizen.test.ts sets `GIT_CONFIG_GLOBAL: '/dev/null'` for the same purpose. Would a machine whose signer needs a prompt or a key it lacks fail this test? Not probed.

## Verdict: PASS
