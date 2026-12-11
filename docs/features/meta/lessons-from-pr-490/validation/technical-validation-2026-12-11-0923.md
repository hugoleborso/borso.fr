# Technical validation — Friction inventory of PR #490

- Spec: [`../inventory.md`](../inventory.md) (kaizen sweep; its `fixed:` and `dantotsu:` decisions are the claims)
- Plan: none (kaizen sweep, by design)
- Branch: claude/lessons-from-pr-490
- Base: d8c1c64f1ff0da866d36ec9ef94102906b0d2be7
- Run at: 2026-12-11T09:23:26Z
- Round: 1
- Reviewed: 8a3b60ed32414229fc8cf08f2726e95d599a8b93
- Touched workspaces: @borso-app/last-loop-lepin, @borso-app/banana-rush, @borso-app/borsouvertures, @borso-app/pragma, @borso-app/skull-king, @borso-app/talos, root tooling (`scripts/`, `.claude/`)

The checked claims are the eight inventory rows decided `fixed:` (02, 12, 16, 22, 23, 33) or `dantotsu:` (17, 20). Rows decided `no-op` or `merge into` claim no code change and get no row. No merge commit sits above the base (`git rev-list --merges` printed nothing). 0 use cases routed to /visual-validation; out of scope for this report. This review ran under `.claude/worktrees/agent-ac3696d4d42b2817e`. That is the observed proof the row-20 dantotsu's "Not proven here" paragraph asked for. Its Write tool also refused the absolute `report_path` in the shared checkout, so this report sits at the same relative path inside that worktree (see Notes).

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Row 02 | "every worktree brief now carries the guard's rule, appended by `worktree-agent-starts-on-branch`" | scripts/hooks/checks/worktree-agent-starts-on-branch.core.ts:6-7, 26-29 | `export const GUARD_RULE = "\nClaude Code's worktree guard reads the text of each Bash call…"`; `prompt.includes(GUARD_RULE) ? '' : GUARD_RULE,`; `prompt: \`${prompt}${additions}\`` | PASS |
| A02 | Row 12 | "`validateRunnerDraft` and its tests deleted. The bib is held by the claim table" | apps/last-loop-lepin/api/src/runner/runner.core.ts (whole file, 25 lines); runner/INVARIANTS.md:9-11 | the function, the `RunnerValidation` types and the `Runner` import are gone; `grep -rn validateRunnerDraft apps` prints nothing. INVARIANTS: "Two runners of one edition never share a bib … Held by: `runner.service.test.ts` › createRunner answers RunnerBibTakenError to the second of two simultaneous creates of one bib" | PASS |
| A03 | Row 16 | "the standard names the ADR and its 2026-10-25 revision" | docs/standards/11-database.md:146-149 | `The one exception is a unique index an ADR grants, as [ADR-2026-10-24T0932](../adr/2026-10-24T0932-one-catalogue-song-per-deezer-track-by-unique-index.md) does for pragma … (its 2026-10-25 revision)`. The ADR exists and holds `### Revision 2026-10-25 — the migration runner waits for the build` at line 71 | PASS |
| A04 | Row 22 | "the validator writes `report_path` once, as its last step" | .claude/agents/technical-validator.md:131 | `4. **Write the report** to \`report_path\` once, complete, as your last step.` No `scratchpad` draft instruction is left in the agent or the skill (`grep -rn scratchpad` prints nothing) | PASS |
| A05 | Row 23 | "the agent waits for an element" | .claude/agents/visual-validator.md:34, 67; docs/knowledge/visual-validation-skill-vs-agent-browser-direct.md:47 | `agent-browser wait '<selector>'                # Wait for an element the screen renders`; `agent-browser wait '<selector>'` on an element the screen renders (a Vite dev server keeps a socket open, so `--load networkidle` never settles)` | PASS |
| A06 | Row 33 | "ports now come from 61000 to 64999" | scripts/local-postgres.sh:69-72 | `PORT_BASE=61000` / `PORT_RANGE=4000` / `PG_PORT=$(( PORT_BASE + (HASH % PORT_RANGE) ))`, so 61000 to 64999. Measured: the last-loop-lepin cluster this review started listens on 62680 (`postmaster.pid` line 4) | PASS |
| A07 | Row 33 | "a cluster on its old port restarts" | scripts/local-postgres.sh:129-132 | `if is_running && [ "$(sed -n 4p "${PG_HOME}/postmaster.pid")" != "${PG_PORT}" ]; then` / `run_as_postgres "${PG_BIN}/pg_ctl -D '${PG_HOME}' -m fast stop"`. Line 4 of `postmaster.pid` is the port | PASS |
| A08 | Row 17 (dantotsu) | All six harnesses drop and recreate `public` before replaying migrations | apps/{banana-rush,borsouvertures,last-loop-lepin,pragma,skull-king}/test/setup-postgres.ts:32-33; apps/talos/test/setup-postgres.ts:26-27 | `await sql.unsafe('DROP SCHEMA public CASCADE');` / `await sql.unsafe('CREATE SCHEMA public');` in each | PASS |
| A09 | Row 17 (dantotsu) | `test/database-utils.ts` truncates every table `pg_tables` lists in `public` | apps/*/test/database-utils.ts (banana-rush:6, borsouvertures:3, last-loop-lepin:11, pragma:9, skull-king:8, talos:8) | `DO $$ BEGIN EXECUTE (SELECT 'TRUNCATE ' \|\| string_agg(format('%I', tablename), ', ') \|\| ' CASCADE' FROM pg_tables WHERE schemaname = 'public'); END $$`. I compared each app's migrated tables against its old truncate list this session. Every table was already listed. Pragma's `study` was missing, but `0029_drop_study.sql` drops it. So no table that used to keep its rows between cases is now emptied | PASS |
| A10 | Row 17 (dantotsu) | "Section 4 of `scripts/check-coupled-lists.sh` is deleted" | scripts/check-coupled-lists.sh:42-47 | the `for migrations_dir in apps/*/api/src/database/migrations` loop is gone; `bash scripts/check-coupled-lists.sh` prints `the coupled lists agree`, exit 0 | PASS |
| A11 | Row 20 (dantotsu) | Every `technical-validator` dispatch is rewritten to `isolation: "worktree"` | scripts/hooks/checks/worktree-agent-starts-on-branch.core.ts:4, 18, 33 | `const ISOLATED_AGENT_TYPES = new Set(['technical-validator']);`; `const isForced = ISOLATED_AGENT_TYPES.has(String(input.tool_input?.['subagent_type']));`; `updatedInput: { ...input.tool_input, isolation: 'worktree', prompt: … }`. Registered at scripts/hooks/hook-events.ts:37 | PASS |
| A12 | Row 20 (dantotsu) | The sentence against rewriting a tracked file and the `git worktree add <scratchpad>/probe` detour are deleted; `report_path` is built absolute "so the report still lands in the main checkout" | .claude/agents/technical-validator.md:128; .claude/skills/technical-validation/SKILL.md:46, 57-60 | `1. **Record the SHA.** You run in your own worktree, reset onto the SHA you review…`; `<absolute path of this checkout>/docs/features/<app>/<slug>/validation/…`. The prose changes are in place. Whether the report lands in the main checkout is UNVERIFIABLE here: this agent's Write to that absolute path was refused (see Notes) | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 16 changed `.ts` files | exit 0, no output | PASS |
| B02 | No abbreviations / 1-letter locals | read changed files in full | none found (`isForced`, `requiresBase`, `additions`, `TRUNCATE_EVERY_PUBLIC_TABLE`) | PASS |
| B03 | Magic numbers and strings named | read changed files | the SQL lives in `TRUNCATE_EVERY_PUBLIC_TABLE`; `PORT_BASE` and `PORT_RANGE` are named. Each `'DROP SCHEMA public CASCADE'` literal is a single-use statement, as were the `DROP TABLE` literals it replaces | PASS |
| B04 | No `any`; assertions only `as const` / `as unknown` | `grep -nP '\bany\b\|\bas (?!const\|unknown)\w'` | only `type LockHold as DatabaseLockHold` (an import alias, apps/pragma/test/database-utils.ts:4) and the word "any" inside `GUARD_RULE`'s text | PASS |
| B05 | `noUncheckedIndexedAccess` | read changed code | no array index access added | PASS |
| B06 | `useEffect` is a smell | `grep -nE '\buseEffect\('` | none in changed files | PASS |
| B07 | Standards checklist: "`reviewer` checks that a comment documents something the code cannot say, and is not a restatement, a history note…" (01-naming.md:347) | read in full | `# 4. The tables a migration creates used to be checked here, against the table list each back-e2e harness kept…` at scripts/check-coupled-lists.sh:42-47 is a history note about a check that no longer exists; Introduced: this branch; Fix size: one file (delete the block; the dantotsu keeps the history) | FAIL (non-blocking) |
| B08 | Standards checklist: 02-purity "the choice between `.core.ts` and `.utils.ts`" | read runner.core.ts in full | `slugifyDisplayName` and `elapsedSinceRaceStartMs` remain. Both use race terms, and this diff does not change them | PASS |
| B09 | Standards checklist: 01-naming "a rule in an `INVARIANTS.md` is still true" | read runner/INVARIANTS.md | no rule cites `validateRunnerDraft`; the bib rule still cites the service test, which passes (C02) | PASS |
| B10 | Prose against code (01-naming.md:336, applied to a knowledge entry) | `grep -rn "tracked tables"` | `back-e2e setup, which drops the tracked tables and replays every .sql file` at docs/knowledge/pnpm-dev-serves-a-schema-it-never-migrated.md:20 now describes a harness that drops the whole `public` schema; Introduced: this branch (made stale); Fix size: one line | FAIL (non-blocking) |
| B11 | Harness robustness (no bullet covers it; it has a concrete failing case) | read setup-postgres.ts | `await sql.unsafe('DROP SCHEMA public CASCADE');` at apps/last-loop-lepin/test/setup-postgres.ts:32 and the five others. Say a run is killed after this statement and before `CREATE SCHEMA public`. The test database is left with no `public`, and every later run fails at the same line with "schema \"public\" does not exist" until someone recreates it by hand. `DROP SCHEMA IF EXISTS public CASCADE` removes the case; Introduced: this branch; Fix size: 6 call sites | FAIL (non-blocking) |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin exec vitest run --project core --changed d8c1c64f1ff0da866d36ec9ef94102906b0d2be7 --coverage --reporter=verbose` | 0; ran `api/src/runner/runner.core.test.ts`, runner.core.ts 100/100/100/100 | PASS |
| C02 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:e2e --changed d8c1c64f1ff0da866d36ec9ef94102906b0d2be7 --reporter=verbose`, run twice in a row | 0 and 0; 19 files and 135 tests each time, including `api/src/runner/runner.service.test.ts` | PASS |
| C03 | @borso-app/banana-rush | `pnpm --filter @borso-app/banana-rush run test:e2e --changed d8c1c64f1ff0da866d36ec9ef94102906b0d2be7 --reporter=verbose` (the harness changed but no api/ file did) | 0; 1 file, 45 tests | PASS |
| C04 | @borso-app/borsouvertures | same command, borsouvertures | 0; 4 files, 26 tests | PASS |
| C05 | @borso-app/skull-king | same command, skull-king | 0; 2 files, 63 tests | PASS |
| C06 | @borso-app/talos | same command, talos | 0; 33 files, 288 tests | PASS |
| C07 | @borso-app/pragma | same command, pragma | 0; 51 files, 566 tests | PASS |
| C08 | root tooling | `pnpm exec vitest run scripts/hooks/checks/worktree-agent-starts-on-branch.core.test.ts --reporter=verbose` | 0; 7 tests | PASS |
| C09 | gated files | `scripts/mutate-changed.sh d8c1c64f1ff0da866d36ec9ef94102906b0d2be7 apps/last-loop-lepin/api/src/runner/runner.core.ts scripts/hooks/checks/worktree-agent-starts-on-branch.core.ts` | 1. runner.core.ts scores 100%. worktree-agent-starts-on-branch.core.ts scores 94.12% with 4 survivors. Two replace `input.tool_input?.['isolation']` with `input.tool_input['isolation']`, at :20:22 and :30:29. They survive because the `typeof prompt !== 'string'` return at :19 already exits when `tool_input` is absent. Two replace `commit !== ''` with `true` and with `"Stryker was here!"`, at :25:41 and :25:52. They survive because `prompt.includes('')` is always true, so `!prompt.includes(commit)` already refuses an empty commit. CI's mutation job fails the pull request on the same run. Fix: drop the redundant `?.` at :20 and :30 and the `commit !== '' &&` clause at :25 | FAIL (blocking) |
| C10 | `*.utils.ts` siblings | `*.utils.ts` in touched workspaces | the diff adds or removes no `*.utils.ts`, and the workspaces' existing ones are unchanged | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Row 02: a worktree brief gets the guard rule appended | `it("appends the session's commit and the guard rule to a worktree brief, keeping the other fields")` at scripts/hooks/checks/worktree-agent-starts-on-branch.core.test.ts:40; fails at `expect(verdict).toEqual({ … prompt: \`Restore the rules.${describeBase('claude/feature', COMMIT)}${GUARD_RULE}\` …})` :46 | PASS |
| D02 | Row 02: on `main` or detached, only the guard rule is added | `it('adds only the guard rule when the session is on main or on no branch')` :112; `expect(worktreeAgentStartsOnBranch.run(brief, onMain)).toEqual(guardOnly);` :122 | PASS |
| D03 | Row 02: a brief that already carries the rule is left alone | `it('leaves a brief alone without worktree isolation, or with the commit and the rule already in it')` :71; `).toBe(PASS);` :84 | PASS |
| D04 | Row 20: a `technical-validator` call with no isolation is moved into a worktree | `it('moves a technical validator into its own worktree even when the brief asked for none')` :57; `updatedInput: { prompt: brief, subagent_type: 'technical-validator', isolation: 'worktree' }` in the `toEqual` at :64 | PASS |
| D05 | Row 20: another agent type without isolation is not moved | the same `it` at :71; `agentCall({ prompt: 'Read.', subagent_type: 'visual-validator' })` → `toBe(PASS)` :78 | PASS |
| D06 | Row 12: the bib rule holds without `validateRunnerDraft` | `it('createRunner answers RunnerBibTakenError to the second of two simultaneous creates of one bib')` at apps/last-loop-lepin/api/src/runner/runner.service.test.ts:80; `expect(await listRunners('lepin-2026')).toHaveLength(1)` :98 | PASS |
| D07 | Row 17: a new table cannot fail the second back-e2e run | **structural:** `DROP SCHEMA public CASCADE` at apps/last-loop-lepin/test/setup-postgres.ts:32 drops every table without naming one. Probed this session with a migration `0099_validator_probe.sql` holding a plain `CREATE TABLE "validator_probe"`. It passed two runs in a row on HEAD. Under the base harness it failed with `relation "validator_probe" already exists`. The probe file is deleted and the harness restored | PASS |
| D08 | Row 17: a new table is emptied between cases | **structural:** `FROM pg_tables WHERE schemaname = 'public'` at apps/last-loop-lepin/test/database-utils.ts:11 selects every table in the schema the harness builds | PASS |
| D09 | Rows 16, 22, 23: prose decisions in a standard, an agent and a knowledge entry | **structural:** the text is the change (A03 to A05); no code path to assert | PASS |
| D10 | Row 33: ports fall in 61000 to 64999 | **structural:** `PORT_BASE + (HASH % PORT_RANGE)` with 61000 and 4000 at scripts/local-postgres.sh:69-72 | PASS |
| D11 | Row 33: a cluster still on its old port is restarted | (none found). `grep -rl local-postgres.sh --include='*.test.ts'` prints nothing, so deleting the `sed -n 4p … != "${PG_PORT}"` branch at scripts/local-postgres.sh:130 turns no test red. The dantotsu cites one manual back-to-back run | FAIL (non-blocking) |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep state? | `git diff d8c1c64f1ff0da866d36ec9ef94102906b0d2be7...HEAD -- '*.service.ts' '*.repository.ts' '*.controller.ts'` prints nothing. The only SQL the diff adds is the test harness's schema reset and truncate (apps/*/test/). The reset runs once per suite in `globalSetup`, and the truncate runs between cases on one test database. `runner.core.ts` only loses a function nothing called. No module-level `Map`, `Set` or `let` is added (`ISOLATED_AGENT_TYPES` is a constant set in a hook process) | PASS |

## Blocking findings

- C09: four mutants survive in `scripts/hooks/checks/worktree-agent-starts-on-branch.core.ts` (:20, :25 twice, :30), all from redundant guards. CI's mutation gate fails the pull request on them.

## Non-blocking findings

- B07: `scripts/check-coupled-lists.sh:42-47` keeps a history-note comment for a deleted check.
- B10: `docs/knowledge/pnpm-dev-serves-a-schema-it-never-migrated.md:20` still says the harness "drops the tracked tables".
- B11: in all six harnesses, `DROP SCHEMA public CASCADE` has no `IF EXISTS`. An interrupted run can leave a test database without `public`, and every later run then fails on it.
- D11: no test fails if the old-port restart branch of `scripts/local-postgres.sh` is removed.

## Notes

- The brief's `report_path` was `/home/user/borso.fr/docs/features/meta/lessons-from-pr-490/validation/technical-validation-2026-12-11-0923.md`. The Write tool refused it: "This agent is isolated in the worktree … Edit the worktree copy of this file instead of the shared-checkout path". So this report is at the same relative path under `/home/user/borso.fr/.claude/worktrees/agent-ac3696d4d42b2817e/`. The row-20 eradication says "`report_path` is built absolute, so the report still lands in the main checkout", and that does not hold under this harness. Should the skill copy the report out of the validator's worktree, or should the validator hand the report back in its message?
- `validateRunnerDraft` also refused a slug with a leading or trailing dash. It had no caller, so the API already accepted `-carla` through `runnerSlugSchema` (`/^[a-z0-9-]+$/`, domain/edition-limits.core.ts:1), and the deletion changes no behaviour. Should the schema enforce the edge-dash rule, or was it never a rule?
- The same `TRUNCATE_EVERY_PUBLIC_TABLE` string is now copied into six apps. Should it be one module in `packages/shared/`? Six apps would import it, so the admission gate would accept it.
- docs/standards/11-database.md now grants an exception for a unique index an ADR approves. `.claude/agents/technical-validator.md` category E step 2 still says a unique index never holds a rule on DSQL. Should the agent cite the exception, so a pragma review does not FAIL the granted index?

## Verdict: FAIL
