# Technical validation — Friction inventory of PR #490

- Spec: [`../inventory.md`](../inventory.md) (kaizen sweep; its `fixed:` and `dantotsu:` decisions are the claims)
- Plan: none (kaizen sweep, by design)
- Branch: claude/lessons-from-pr-490
- Base: d8c1c64f1ff0da866d36ec9ef94102906b0d2be7
- Run at: 2026-12-11T09:42:00Z
- Round: 2
- Reviewed: a3bc3474c09b56f478462121c83ccab6064448b1
- Touched workspaces: @borso-app/last-loop-lepin, @borso-app/banana-rush, @borso-app/borsouvertures, @borso-app/pragma, @borso-app/skull-king, @borso-app/talos, root tooling (`scripts/`, `.claude/`)

Round 2 reviews `git diff 8a3b60ed32414229fc8cf08f2726e95d599a8b93..HEAD` (three commits: 275d27f58, 03afa96d5, a3bc3474c). The fix commits add new scope. Inventory rows 34 to 36 are new, and row 36 is decided `fixed:`. So category A and D get rows for row 36, and for `.claude/skills/technical-validation/template.md`, which round 1 never read. Rows 34 and 35 are `no-op` and claim no code change. 0 use cases routed to /visual-validation; out of scope for this report. No merge commit sits above the base. This validator ran in `.claude/worktrees/agent-a50252314c9633d76` and wrote this report at the relative `report_path` inside that worktree, as row 36's fix says.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Row 36 | "the validator writes in its worktree" | .claude/skills/technical-validation/SKILL.md:45-46, 60-61; template.md:25 | `` `report_path =`` / ``docs/features/<app>/<slug>/validation/technical-validation-<YYYY-MM-DD-HHmm>.md` ``; `It cannot write outside that worktree, so it writes` / `` `report_path` there.``; `- report_path:  {{report_path}}      # relative to your worktree root`. Measured: this run received a relative `report_path`, and the Write to it inside the worktree succeeded | PASS |
| A02 | Row 36 | "the skill copies the report out" | .claude/skills/technical-validation/SKILL.md:62-64 | `8. **Copy the report into this checkout** from the worktree path the` / `agent's completion notice names, plus \`report_path\`. Then read its` / `verdict and its two finding lists, not the tables.` | PASS |
| A03 | Row 20 (dantotsu text revised) | The dantotsu's "Not proven here" is replaced by the measured run | docs/dantotsus/a-red-probe-reached-the-visual-validators-dev-server.md:84-86 | `**Honoured by Claude Code:** this sweep's own validator was dispatched with` / `no \`isolation\` field, and ran in \`.claude/worktrees/agent-ac3696d4d42b2817e\``. Round 1's preamble records the same worktree path | PASS |
| A04 | Round-1 Note (DSQL unique-index exception) | The agent's category E step 2 cites the ADR exception the standard grants | .claude/agents/technical-validator.md:120 | `…which builds non-primary indexes asynchronously, unless an ADR grants that index, as \`docs/standards/11-database.md\` says.`; the standard at docs/standards/11-database.md:145-146 holds `The one exception is a unique index an ADR grants` | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | C09 (blocking): four surviving mutants in the hook | `a3bc3474c` scripts/hooks/checks/worktree-agent-starts-on-branch.core.ts:17-21, 25. `const toolInput = input.tool_input ?? {};` replaces the four `?.`, and `const requiresBase = !['', 'main'].includes(branch) && !prompt.includes(commit);` drops `commit !== ''`. `scripts/mutate-changed.sh 8a3b60ed32414229fc8cf08f2726e95d599a8b93 scripts/hooks/checks/worktree-agent-starts-on-branch.core.ts` exits 0, with 60 killed, 0 survived, a score of 100.00 | PASS |
| R02 | D11 (non-blocking), dismissed in `a3bc3474c` | The message gives two reasons. First, "scripts/local-postgres.sh has no test suite". `grep -rl local-postgres.sh --include='*.test.ts' .` outside node_modules prints nothing, so this holds. Second, "the old-port restart was measured". I reproduced it this session with a probe cluster `validator-probe-port`. It was started by the script on 61263, then restarted by hand with `pg_ctl … -p 59680`. A rerun of `scripts/local-postgres.sh start` left `postmaster.pid` line 4 at `61263`, and `select 1` answered. The probe cluster was wiped afterwards. Both reasons hold | PASS |
| R03 | B07 (non-blocking) | `a3bc3474c` deletes the `# 4.` history block from scripts/check-coupled-lists.sh. `bash scripts/check-coupled-lists.sh` prints `the coupled lists agree`, exit 0 | PASS |
| R04 | B10 (non-blocking) | `a3bc3474c` docs/knowledge/pnpm-dev-serves-a-schema-it-never-migrated.md:20 now reads `back-e2e setup, which drops the \`public\` schema and replays every \`.sql\` file` | PASS |
| R05 | B11 (non-blocking) | `a3bc3474c`. `await sql.unsafe('DROP SCHEMA IF EXISTS public CASCADE');` is at :32 in five harnesses and at apps/talos/test/setup-postgres.ts:26. Probe: on the last-loop-lepin test database I ran `DROP SCHEMA IF EXISTS public CASCADE`, which left the `public` count at `0`. `test:e2e api/src/runner/runner.service.test.ts` then passed with 7 tests, exit 0, and `public` existed again afterwards | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 7 `.ts` files changed since round 1 (the hook and the six `setup-postgres.ts`) | exit 0, no output | PASS |
| B02 | No abbreviations / 1-letter locals | read the hook in full | the new local is `toolInput`; no single-letter names | PASS |
| B03 | Magic numbers and strings named | read the diff | no new literal beyond the existing single-use SQL statements | PASS |
| B04 | No `any`; assertions only `as const` / `as unknown` | read the diff | none added | PASS |
| B05 | `noUncheckedIndexedAccess` | read the hook | `toolInput['prompt']`, `['subagent_type']` and `['isolation']` are record lookups. Each is narrowed (`typeof prompt !== 'string'`), passed through `String(…)` or compared to a literal | PASS |
| B06 | `useEffect` is a smell | `grep -nE '\buseEffect\('` on changed files | none | PASS |
| B07 | Standards checklist: comment documents what the code cannot say (01-naming.md) | read the diff of scripts/check-coupled-lists.sh | the deleted block was the only comment change. Sections 1 and 2 keep the same "used to be checked here" form, which predates this branch and which round 1 already read | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin exec vitest run --project core --changed 8a3b60ed32414229fc8cf08f2726e95d599a8b93 --coverage --reporter=verbose` | 0. It selected no file, because no core file changed since round 1. This is expected, not a gap | PASS |
| C02 | @borso-app/last-loop-lepin | `test:e2e --changed 8a3b60ed…` selected no file ("No test files found"), because `setup-postgres.ts` is reached only through `globalSetup`. So I ran `pnpm --filter @borso-app/last-loop-lepin run test:e2e api/src/runner/runner.service.test.ts --reporter=verbose` on a database with no `public` schema | 0; 1 file, 7 tests | PASS |
| C03 | @borso-app/talos | `pnpm --filter @borso-app/talos run test:e2e api/src/app.test.ts --reporter=verbose` (talos's harness has its own shape, with `export async function applyMigrations`) | 0; 1 file, 2 tests | PASS |
| C04 | root tooling | `pnpm exec vitest run scripts/hooks/checks/worktree-agent-starts-on-branch.core.test.ts --reporter=verbose` | 0; 7 tests | PASS |
| C05 | gated file | `scripts/mutate-changed.sh 8a3b60ed32414229fc8cf08f2726e95d599a8b93 scripts/hooks/checks/worktree-agent-starts-on-branch.core.ts` | 0; 100.00, 0 survived | PASS |
| C06 | `*.utils.ts` siblings | diff since round 1 | no `*.utils.ts` added or removed | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Row 36: the validator writes its report inside its worktree, and the skill copies it out | **structural:** the change is prose in .claude/skills/technical-validation/SKILL.md:60-64 and template.md:25, with no code path to assert. This run is the observed case: it got a relative `report_path` and wrote it inside `.claude/worktrees/agent-a50252314c9633d76` | PASS |
| D02 | R01 refactor keeps the hook's behaviour when `tool_input` is absent or the commit cannot be read | `it('leaves a call with no input, or a session whose commit cannot be read, without a reset')` in scripts/hooks/checks/worktree-agent-starts-on-branch.core.test.ts passes, and mutation kills all 60 mutants (C05) | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff since round 1 write to a database or keep state? | `git diff 8a3b60ed…..HEAD --stat` touches no `*.service.ts`, `*.repository.ts` or `*.controller.ts`. The only SQL change is `IF EXISTS` in the test harness's one-time `globalSetup` reset. The hook adds no module-level state, and `ISOLATED_AGENT_TYPES` is unchanged | PASS |

## Blocking findings

- none

## Non-blocking findings

- none

## Notes

- The commit message also answers two round-1 Notes, which were questions and not findings. They are the edge-dash slug rule and the `TRUNCATE_EVERY_PUBLIC_TABLE` copied into six apps. Both answers are product or structure calls, and neither one is a claim I can disprove.
- The `usage()` text at scripts/local-postgres.sh:44 still says the port is picked `in [50000, 65000)`, while `PORT_BASE=61000` and `PORT_RANGE=4000` at :69-70 give 61000 to 64999. Round 1 read this file, so the round-2 rules make it no finding. Should the line be fixed alongside row 33?
- .claude/agents/technical-validator.md:131 still says "The main session commits what it finds at that path". After row 36, the main session first copies the report out of the worktree (SKILL.md step 8). Should the agent's sentence name the copy, so a reader of the agent alone does not look in the main checkout?

## Verdict: PASS
