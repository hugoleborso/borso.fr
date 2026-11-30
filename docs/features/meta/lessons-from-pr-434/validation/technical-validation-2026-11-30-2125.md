# Technical validation — Friction inventory of PR #434

- Spec: [`../inventory.md`](../inventory.md) (kaizen sweep inventory; its `fixed:` and `dantotsu:` decisions are the claims)
- Plan: none (kaizen sweep, no plan by design)
- Branch: claude/lessons-from-pr-434
- Base: c0e72afcd720810086f46ad50bcaf06a10af56d8
- Run at: 2026-11-30T21:42:11Z
- Round: 1
- Reviewed: 2655abcc653b8bb13efa5cb8ec1740a40f9bcf68
- Touched workspaces: root (`scripts/`, `.husky/`), @borso-app/pragma, @borso-app/talos, @borso-app/banana-rush, @borso-app/skull-king

The branch moved to `b7cb62d61` during the review. `git diff --name-only 2655abcc6 HEAD -- . ':!docs/features' ':!docs/kaizen'` printed only `docs/dantotsus/the-decision-he-had-to-recall-from-a-label.md`. Tests ran in the working tree, and that dantotsu was reviewed as it stands at the reviewed SHA (`git show 2655abcc6:<path>`). Commit `2301f2296` edits it after that SHA. Round 2 should read that commit.

Claims checked in A: the six `fixed:` rows (10, 12, 15, 20, 21, 23) and the one `dantotsu:` row (01). The 17 `no-op:` rows are decisions to change nothing. They have no code to check and are left out. Rows 10 and 13 name commits squash-merged into base `0ef753e6`, so I checked them by content, not ancestry. 0 use cases routed to /visual-validation; out of scope for this report. The sweep adds no user-visible behaviour.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Row 01 | dantotsu `the-decision-he-had-to-recall-from-a-label`, option C kept | docs/dantotsus/the-decision-he-had-to-recall-from-a-label.md:1-14, *Eradication* | `eradication-level: 5` / `fix-commits: none (the operator kept the written rule, option C)` / `**Type:** knowledge (level 5), option C.` Front-matter gate: `[check-dantotsu-front-matter] 356 dantotsus carry a complete, resolvable front matter` | PASS |
| A02 | Row 10 | `lint-staged-files.sh` keeps the declaration files (from PR #434) | scripts/lint-staged-files.sh:104-108 (at base) | `# A declaration file that no source imports, such as one declaring a Vite` / `while IFS= read -r declaration; do` / `[[ "$entries" == *"$declaration,"* ]] \|\| entries+="$declaration,"` | PASS |
| A03 | Row 12 | `kaizen.sh` logs a line that starts at `--from` or `--where` | scripts/kaizen.sh:106-109 | `case "${1:-}" in` / `  log \| --from \| --where)` / `    [ "$1" != log ] \|\| shift` / `    log_line "$@"` | PASS |
| A04 | Row 12 | An unknown first word is still refused | scripts/kaizen.sh:106-129 | No other branch was added to the `case`. Only `show`, `balance` and the usage fallback remain. | PASS |
| A05 | Row 15 | pragma listens on 3008 | apps/pragma/api/src/main.dev.ts:8, apps/pragma/vite.config.ts:9, apps/pragma/test/dev-database.setup.ts:6 | `const DEFAULT_API_PORT = 3008;` / `const LOCAL_API_PORT = 3008;` / `const DEFAULT_API_PORT = 3008;`. `git grep -nE '\b(3008\|3009)\b'` finds no other listener. | PASS |
| A06 | Row 15 | talos listens on 3009 | apps/talos/api/src/main.dev.ts:5, apps/talos/vite.config.ts:8, apps/talos/README.md:25, docs/knowledge/screenshotting-talos-behind-its-passkey.md:43 | `const DEFAULT_PORT = 3009;` / `const LOCAL_API_PORT = 3009;` / `the Hono API on port 3009` / `` `tcp:3009` ``. `git grep ':3001'` under apps/pragma, apps/talos, scripts, .claude and docs/knowledge prints nothing. | PASS |
| A07 | Row 15 | `scripts/dev-ports.test.ts` fails when two apps share a listening port or a site proxies to another port | scripts/dev-ports.test.ts:7-9, 16-37 | `const LISTENING_PORT = /^const DEFAULT_(?:API_\|SOCKET_)?PORT = (\d+);$/gmu;` / `expect(owners.filter((_, index) => ports.indexOf(ports[index]) !== index)).toEqual([]);` / `expect(proxied).toBe(listened);`. All six `apps/*/api/src/main.dev.ts` declare their ports in the matched form (read each). | PASS |
| A08 | Row 20 | The pre-commit scope runs `git diff --no-renames`, which lists both sides of a rename | .husky/pre-commit:240 | `[ -n "$(git diff --cached --no-renames --name-only -G'@borso/shared' -- apps)" ]; then`. Probe in a scratch bare repo, a pure rename of a file importing `@borso/shared`: `-M` printed nothing, and `--no-renames` printed `apps/a/f.test.ts` and `apps/a/f.ts`. | PASS |
| A09 | Row 21 | The spill pattern takes `saved to <path>.txt` and `saved to: <path>.json` | scripts/kaizen/operator-messages.core.ts:119 | `const SPILLED_TO = /saved to:? (\/\S+\.(?:txt\|json))/u;` | PASS |
| A10 | Row 23 | The three back-e2e setup messages name `test:e2e` | apps/banana-rush/test/setup-postgres.ts:57, apps/pragma/test/setup-postgres.ts:90, apps/skull-king/test/setup-postgres.ts:60 | `` Run via `pnpm --filter @borso-app/banana-rush run test:e2e`, which boots the sandbox Postgres. `` (pragma and skull-king say the same). Each `package.json:20` defines `"test:e2e": "DATABASE_URL=$(../../scripts/local-postgres.sh start <app>) vitest run --project back-e2e…"`. | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 12 changed TS files | exit 0, no output | PASS |
| B02 | knip | `pnpm run knip` | exit 0. It printed configuration hints only, none about a changed file. | PASS |
| B03 | No abbreviations / 1-letter locals | read the changed lines | `entryPoint`, `application`, `listened`, `proxied`, `owners`. The one `_` is an unused filter parameter (dev-ports.test.ts:24). | PASS |
| B04 | Magic numbers and strings are named | read the changed lines | Every port is a named constant (`DEFAULT_API_PORT`, `DEFAULT_PORT`, `LOCAL_API_PORT`). The regexes are named (`LISTENING_PORT`, `API_PORT`, `PROXIED_API_PORT`, `SPILLED_TO`). | PASS |
| B05 | Assertions only `as const`/`as unknown`, no `any` | `grep -nP '\bany\b\| as (?!const\|unknown)'` on the changed TS | Two hits, both in prose: a Stryker comment (operator-messages.core.ts:106) and a regex literal (operator-messages.core.ts:141). Neither is code the diff added. | PASS |
| B06 | `noUncheckedIndexedAccess` | read dev-ports.test.ts | `match[1] ?? ''` (line 20) and `?.[1]` (lines 31, 34). `ports[index]` is compared through `indexOf`, which takes `undefined`. | PASS |
| B07 | `useEffect` is a smell | `grep -nE '\buseEffect\('` on the changed files | none found | PASS |
| B08 | Standards 14: "a new check in `.husky/pre-commit` declares a scope naming everything it reads…" | read .husky/pre-commit:231-243 | No check is new. The changed scope still names the manifest, the admission scripts and every app line that adds or removes an `@borso/shared` import, and now includes both sides of a rename. CI's whole-tree run is unchanged. | PASS |
| B09 | Standards 01: "a comment documents something the code cannot say" | read .husky/pre-commit:231-235 and scripts/kaizen.sh in full | `# or removes such an import, a deleted or renamed file's lines included.` says why the scope uses `--no-renames`, which the flag alone does not. | PASS |
| B10 | Standards 10: "a test name states the behaviour and the condition" | read the new and changed `it` names | `'logs a line that starts at --from or --where, the form agents copy from older briefs'` at scripts/kaizen.test.ts:179 names a `--where` condition the body never sets up. The body calls only `'--from', 'agent', ...SEEN`. Introduced: this branch. Fix size: one file. D02 carries the missing case. | FAIL (non-blocking) |
| B11 | Standards 01 (VOCABULARY/INVARIANTS still true) | `git diff --name-only` for VOCABULARY.md / INVARIANTS.md | None changed. `git grep 3001` under apps/pragma and apps/talos finds no stale port in any of them. | PASS |
| B12 | Sweep balance | `scripts/kaizen.sh balance c0e72afcd` | `Balance: added 14, removed 14 outside what a sweep does not count` | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | root (`scripts/`) | `pnpm exec vitest run --changed $(git rev-parse c0e72afcd) --reporter=verbose` | 0. 138 files, 2477 tests. Named runs include `scripts/dev-ports.test.ts` (7), `scripts/kaizen.test.ts` (13) and `scripts/kaizen/operator-messages.core.test.ts` (15). | PASS |
| C02 | @borso-app/pragma | `pnpm --filter @borso-app/pragma exec vitest run --project core --changed $(git rev-parse c0e72afcd) --coverage --reporter=verbose` | 0. 496 files, 4735 tests. The `vite.config.ts` change forces every test to rerun. | PASS |
| C03 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:e2e --changed $(git rev-parse c0e72afcd) --reporter=verbose` | 0. 60 files, 567 tests. | PASS |
| C04 | @borso-app/talos | `pnpm --filter @borso-app/talos exec vitest run --project core --changed … --coverage --reporter=verbose` | 0. 178 files, 1571 tests. | PASS |
| C05 | @borso-app/talos | `pnpm --filter @borso-app/talos run test:e2e --changed … --reporter=verbose` | 0. 38 files, 243 tests. | PASS |
| C06 | @borso-app/banana-rush | `pnpm --filter @borso-app/banana-rush run test:e2e --changed … --reporter=verbose` (setup file changed) | 0. 6 files, 52 tests. | PASS |
| C07 | @borso-app/skull-king | `pnpm --filter @borso-app/skull-king run test:e2e --changed … --reporter=verbose` (setup file changed) | 0. 8 files, 64 tests. | PASS |
| C08 | root, gated file | `scripts/mutate-changed.sh c0e72afcd scripts/kaizen/operator-messages.core.ts` | 0. `operator-messages.core.ts \| 100.00`: 139 killed, 0 survived. | PASS |
| C09 | `*.utils.ts` siblings | changed workspaces | The diff adds and changes no `*.utils.ts`. | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Row 01: dantotsu recorded with its option | **structural:** a document, no behaviour. `check-dantotsu-front-matter.ts` validates its front matter (exit 0, A01). | PASS |
| D02 | Row 10: staged lint keeps unimported `.d.ts` | (none found). No suite runs `scripts/lint-staged-files.sh`. Failing case: delete lines 104-108 and every test stays green, while a staged pragma file reading `__BUILD_VERSION__` is refused again. Introduced: pre-existing (PR #434, merged code this branch does not touch). | FAIL (non-blocking) |
| D03 | Row 12: a line starting at `--from` is logged | `it('logs a line that starts at --from or --where, …')` at scripts/kaizen.test.ts:179. Assertions: `expect(repository.kaizen(repository.directory, '--from', 'agent', ...SEEN).status).toBe(0);` (line 182) and `toContain('`agent` the list carries a count')` (lines 183-185). | PASS |
| D04 | Row 12: a line starting at `--where` is logged | (none found). Every `repository.kaizen(` call in scripts/kaizen.test.ts (lines 152, 166, 173, 182, 193, 203, 204) starts with `log`, `--from` or `list`. Failing case: change scripts/kaizen.sh:107 to `log \| --from)`. Then `scripts/kaizen.sh --where x "seen"` exits 1 with the usage line, the form row 12 says agents copy, and kaizen.test.ts stays green. Fix size: one `it` in kaizen.test.ts. | FAIL (blocking) |
| D05 | Row 12: an unknown first word is still refused | `it.each([['list'], ['list', '--where', 'here', 'a sentence']])('refuses %s as a subcommand, …')` at scripts/kaizen.test.ts:188. Assertions: `expect(repository.kaizen(repository.directory, ...command).status).toBe(1);` (line 193) and `expect(repository.git('status', '--porcelain')).toBe('');` (line 194). | PASS |
| D06 | Row 15: two apps sharing a listening port fail the test | `it('gives every port an API or socket listens on to one app only, …')` at scripts/dev-ports.test.ts:16. Assertion: `expect(owners.filter((_, index) => ports.indexOf(ports[index]) !== index)).toEqual([]);` (line 24). | PASS |
| D07 | Row 15: a site proxying to another port fails the test | `it.each(DEV_ENTRY_POINTS)("proxies the site's /api to the port %s listens on", …)` at scripts/dev-ports.test.ts:28. Assertions: `expect(proxied).toBeDefined();` and `expect(proxied).toBe(listened);` (lines 35-36). | PASS |
| D08 | Row 20: a pure rename of an importer triggers the shared-package gate | (none found). No suite runs `.husky/pre-commit` or its scope lines (`grep -rln 'husky/pre-commit\|no-renames' --include=*.test.ts` finds nothing relevant). Failing case: drop `--no-renames` from .husky/pre-commit:240. Then `git mv apps/x/f.ts apps/x/f.test.ts` on a file importing `@borso/shared` again skips `shared-package-admission`, the gap row 20 says is fixed, and every test stays green. The inventory's own evidence is "probed in a scratch repository". Fix size: one test file. | FAIL (blocking) |
| D09 | Row 21: a page spilled as `saved to: <path>.json` is found | `it('finds each list_events page, inline or spilled, and nothing else')` at scripts/kaizen/operator-messages.core.test.ts:153. It sets up `'…Full output saved to: /root/x/toolu_f.json\n'` (lines 166-170) and asserts `{ spilledTo: '/root/x/toolu_f.json' }` inside `.toEqual([...])` (line 175). Stryker: 0 survivors (C08). | PASS |
| D10 | Row 23: the setup messages name `test:e2e` | **structural:** the string literal is the behaviour. apps/banana-rush/test/setup-postgres.ts:57, apps/pragma/test/setup-postgres.ts:90 and apps/skull-king/test/setup-postgres.ts:60 each contain `` run test:e2e` ``, and each `package.json:20` defines `test:e2e`. | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep state? | `git diff c0e72afcd...HEAD -- '*.service.ts' '*.repository.ts' '*.controller.ts'` prints nothing. The diff changes port constants, error strings, one regex, one `case` arm and one `git diff` flag. `socketsByConnectionId` (apps/pragma/api/src/main.dev.ts:15) is pre-existing, dev-only state the diff does not touch. `kaizen.sh` appends with O_APPEND, which this diff does not change. | PASS |

## Blocking findings

- D04: no test logs a line that starts at `--where`. Dropping `--where` from scripts/kaizen.sh:107 leaves the suite green.
- D08: no test runs the pre-commit shared-package scope. Dropping `--no-renames` from .husky/pre-commit:240 brings back row 20's rename gap with every test green.

## Non-blocking findings

- B10: the test at scripts/kaizen.test.ts:179 names `--where` in its title but exercises only `--from`.
- D02: no suite runs `scripts/lint-staged-files.sh`'s declaration-file branch (from PR #434, outside this diff).

## Notes

- scripts/kaizen.sh:50-52 still says "Logging is its own subcommand, and any other first word is refused." Line 107 now also accepts `--from` and `--where` as the first word. Should the comment name the two flag forms, so the next reader does not take them for a bug?
- `DEFAULT_API_PORT = 3008` is now written in three pragma files: main.dev.ts:8, vite.config.ts:9 and test/dev-database.setup.ts:6. `scripts/dev-ports.test.ts` compares the first two only. If the API moves and dev-database.setup.ts does not, `dev:db` seeds the fixture with an origin the API no longer serves, and the suite stays green. Should dev-database.setup.ts read the port from the same place, given row 15's cause was "each in two or three files"?
- `scripts/dev-ports.test.ts` finds its subjects with `globSync` and `readFileSync`. Per `docs/knowledge/vitest-changed-skips-a-test-that-reads-files.md`, `vitest --changed` will not select it when only a `main.dev.ts` changes. CI's `pnpm exec vitest run --coverage` (ci.yml:75) runs it in full, so the gate holds in CI. Is local `--changed` blindness acceptable here?
- A `main.dev.ts` that names its port outside `DEFAULT_(API_|SOCKET_)?PORT` (for example `const PORT = 3002`) is not matched by `LISTENING_PORT`. It would be left out of the duplicate check. Today all six entry points match. Is the naming enforced anywhere, or does the blueprint `api-dev-entrypoint` carry it?
- Row 21's "the script now prints all ten messages" depends on a remote session transcript and was not re-run here.
- The `subagent-no-staging` hook refused a scratch-repo probe, and while doing so registered `docs/kaizen/claude/lessons-from-pr-434.md` with `git add -N` in this checkout. That file holds the validator's friction lines and is the main session's to commit.

## Verdict: FAIL
