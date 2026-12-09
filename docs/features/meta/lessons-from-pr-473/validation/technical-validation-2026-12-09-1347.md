# Technical validation — Fixes from the sweep of PR #473

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (a kaizen sweep passes `none` by design)
- Branch: claude/lessons-from-pr-473
- Base: 6ac8960e6ae1a49fcddbe1f1a1c74d271df491b3
- Run at: 2026-12-09T13:06:24Z
- Round: 2
- Reviewed: 98faed1b1b1dd3ca0c0332c5ed738fcbc8e797c5
- Touched workspaces: @borso-app/talos, root `eslint-rules/`, `docs/standards/`

Round 2 reads only `git diff dc913aa833bb222c1bbcfb481992410cef4d3e30..98faed1b1b1dd3ca0c0332c5ed738fcbc8e797c5` (commits 04ea6fa8 and 98faed1b). It re-checks the four round-1 blocking findings (C12, D13, D14, D15). No commit message after the round-1 SHA dismisses a finding. The fix commit also fixes the round-1 non-blocking E04 and two round-1 notes (the stale sentence in `docs/standards/04-backend-architecture.md:205` and the leaked `mkdtempSync` folder). The fix carries new code (`development-server.core.ts` and a changed `reinstateTodo`), so categories B and E are walked on those files. No merge commit sits above the round-1 SHA. HEAD moved to 49b72cab during the review. `git diff --name-only 98faed1b HEAD -- . ':!docs/features' ':!docs/kaizen'` printed nothing, so tests ran in the working tree.

Spec bullets are unchanged since round 1, so category A carries no new row. 2 use cases routed to /visual-validation; out of scope for this report.

## A. Correctness vs spec

No new row. Round 1 graded A01 to A16 PASS, and the round-2 diff changes no spec claim. The one A-relevant change is the refactor of `main.dev.ts`. It still prints the same lines, now through `describeDevelopmentServer` (apps/talos/api/src/main.dev.ts:23-24: `const databaseUrl = process.env.DATABASE_URL ?? '';` / `for (const line of describeDevelopmentServer({ port: info.port, databaseUrl, secrets }))`). This is re-checked under R02 to R04.

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | C12, surviving mutant `setAttribute('autofocus', "Stryker was here!")` | `98faed1b` apps/talos/site/src/lib/modal-dialog.adapter.test.ts:34 `expect(link.getAttribute('autofocus')).toBe('');`. `scripts/mutate-changed.sh dc913aa833bb222c1bbcfb481992410cef4d3e30 apps/talos` gives `modal-dialog.adapter.ts 100.00`, 8 killed, 0 survived | PASS |
| R02 | D13, no test holds the printed database URL | `98faed1b` apps/talos/api/src/development-server.core.test.ts:40-50, `it('prints the address, the bootstrap code, the notify secret and the database URL')` asserts `` `[dev:api] database: ${DATABASE_URL}` `` inside `toStrictEqual([...])`. Deleting the `database:` line from `describeDevelopmentServer` (development-server.core.ts:51) fails it. Mutation 100.00 on development-server.core.ts (18 killed). The wiring `process.env.DATABASE_URL` at main.dev.ts:23 stays a one-line untested entry point (see Notes) | PASS |
| R03 | D14, no test holds one printed token per name | `98faed1b` development-server.core.test.ts:52-58, `it('prints one Authorization header per agent token name, carrying that token')`, `for (const name of AGENT_TOKEN_NAMES) { … expect(lines).toContain(\`[dev:api] agent token ${name}: ${header}\`); }`. Deleting the `...AGENT_TOKEN_NAMES.map(…)` at development-server.core.ts:47-49 fails it | PASS |
| R04 | D15, dropping `'agent-token-build'` from the dev secrets stays green | `98faed1b`. Two holds. structural: `type PrintedSecretName = \`agent-token-${AgentTokenName}\` \| …` (development-server.core.ts:4) is required by `DevelopmentSecrets`, the return type of `buildDevelopmentSecrets` (:30), so a missing token is a type error. Test: `it('accepts each Authorization header the development server prints, as its own token')` at apps/talos/api/src/agent/agent-development-tokens.controller.test.ts:21 sends each printed header to `/api/agent/status` through the real app with `useSecretReader(readDevelopmentSecret(secrets))`, and asserts `toStrictEqual(AGENT_TOKEN_NAMES.map((name) => ({ name, status: 200, tokenName: name })))` at :39-41. It ran green in C02 | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 8 changed `.ts`/`.js` files | exit 0, no output | PASS |
| B02 | knip | `pnpm exec knip` | exit 0, no output | PASS |
| B03 | Typecheck | `pnpm --filter @borso-app/talos run typecheck` | exit 0 | PASS |
| B04 | No abbreviations or single-letter locals | read of development-server.core.ts, main.dev.ts, todos.service.ts diff | none found. New names: `PrintedSecretName`, `FIXED_DEVELOPMENT_SECRETS`, `describeDevelopmentServer`, `isIdFree`, `freeId` | PASS |
| B05 | Magic numbers and strings are named | read | `DEFAULT_BOOTSTRAP_CODE = 'talos-dev'`, `LINE_PREFIX = '[dev:api]'` (development-server.core.ts:16-17). The dev secret literals sit in the named `FIXED_DEVELOPMENT_SECRETS` table | PASS |
| B06 | Type assertions only `as const`/`as unknown`, no `any` | `grep -nP '\bany\b'` and `grep -nE ' as [A-Za-z{]'` on changed files | only `} as const;` (development-server.core.ts:28) and the pre-existing `'todo.add' as const` (todos.service.ts:117) | PASS |
| B07 | `noUncheckedIndexedAccess` honoured | read | `match[2] ?? ''` (agent-development-tokens.controller.test.ts:28). `secrets[name]` in `readDevelopmentSecret` returns `string \| undefined`, which `SecretReader` accepts | PASS |
| B08 | `useEffect` is a smell | `grep -nE '\buseEffect\('` on changed files | none found | PASS |
| B09 | Standards checklist (01): "an invariant promising behaviour carries a `Held by:` line" | apps/talos/api/src/todos/INVARIANTS.md read in full | the new bullet at :10 carries two `Held by: \`api/src/todos/todos.controller.test.ts\` › …` lines (:11-12), each naming a test that exists and ran green in C02 | PASS |
| B10 | Standards checklist (01): "a definition in a `VOCABULARY.md` and a rule in an `INVARIANTS.md` are still true" | todos/INVARIANTS.md:9 against todos.service.ts:155-157 | `Its id is sha1(text + "\|" + addedOn)` stays true. The new bullet matches `const isIdFree = stored === null && (await findMemoryTodo(restored.id)) === null;` | PASS |
| B11 | Standards checklist (12): "the reason on a disable comment is a claim about that line" | `git diff dc913aa8..98faed1b \| grep -E '^\+.*(eslint-disable\|oxlint-disable\|@ts-)'` | none added | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/talos | `pnpm --filter @borso-app/talos exec vitest run --project core --changed dc913aa833bb222c1bbcfb481992410cef4d3e30 --coverage --reporter=verbose` | 0 (2 files, 9 tests: development-server.core.test.ts and modal-dialog.adapter.test.ts) | PASS |
| C02 | @borso-app/talos | `pnpm --filter @borso-app/talos run test:e2e --changed dc913aa833bb222c1bbcfb481992410cef4d3e30 --reporter=verbose` | 0 (32 files, 270 tests, including `keeps one todo when the same line the memory never held is restored twice at once`, `restores a line as a new todo when an edited todo already holds its id, leaving that one as is` and `accepts each Authorization header the development server prints, as its own token`) | PASS |
| C03 | root eslint-rules | `pnpm exec vitest run eslint-rules/no-refetch-of-optimistically-written-query.test.js --reporter=verbose` | 0 (1 file, 21 tests) | PASS |
| C04 | talos mutation | `scripts/mutate-changed.sh dc913aa833bb222c1bbcfb481992410cef4d3e30 apps/talos` | 0. `development-server.core.ts 100.00` (18 killed), `modal-dialog.adapter.ts 100.00` (8 killed), 0 survived | PASS |
| C05 | `*.utils.ts` siblings | `git diff --name-only dc913aa8..98faed1b` | no `*.utils.ts` added or changed | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D13 | `dev-server.sh start talos` prints the database URL the API uses | `it('prints the address, the bootstrap code, the notify secret and the database URL')` at apps/talos/api/src/development-server.core.test.ts:40, `` `[dev:api] database: ${DATABASE_URL}` `` in the `toStrictEqual` at :41-49 | PASS |
| D14 | It prints one usable agent token for each of `lecture`, `build`, `mac` | `it('prints one Authorization header per agent token name, carrying that token')` at development-server.core.test.ts:52, `expect(lines).toContain(\`[dev:api] agent token ${name}: ${header}\`);` at :56 | PASS |
| D15 | `/api/agent/*` accepts those tokens on the dev server | `it('accepts each Authorization header the development server prints, as its own token')` at apps/talos/api/src/agent/agent-development-tokens.controller.test.ts:21, `expect(answers).toStrictEqual(AGENT_TOKEN_NAMES.map((name) => ({ name, status: 200, tokenName: name })));` at :39-41 | PASS |

D01 to D12 and D16 to D19 were PASS in round 1 and the round-2 diff touches none of their tests except the added `afterAll(() => rmSync(MODULE_FOLDER, …))` in the refetch rule test, which still runs 21 green cases (C03).

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `reinstateTodo` → `todo.add` with `id: restored.id` → `upsertTodo` (apps/talos/api/src/todos/todos.service.ts:155-158; memory-write.repository.ts:158-161) | Check-then-write: two restorations of one never-held line at once | Held by the primary key of `memory_todo`. Both requests carry the same id `restored.id`, and `upsertTodo` writes `.onConflictDoUpdate({ target: memoryTodoTable.id, set: changes })`, so the second writer lands on the first's row. On DSQL the later commit fails `40001` and `memory-changes.service.ts:188` retries it (`if (attempt >= MAXIMUM_CONFLICT_ATTEMPTS \|\| !isRetryableConflict(error)) throw error;`), reaching the same row. Concurrent test `keeps one todo when the same line the memory never held is restored twice at once` at todos.controller.test.ts:117, held with `runWithWritesToTableHeld('memory_todo', 2, …)`, asserts both `201` and `toHaveLength(1)` | PASS |
| E02 | `reinstateTodo` id-free read (todos.service.ts:155) | Check-then-write: the id is taken by another todo between the read and the write | Only another restoration of the same line computes the same `restored.id` in this path, and that case is E01. See Notes for an agent `todo.add` carrying an explicit `id` | PASS |
| E03 | Per-process state | `grep -nE '^(let\|const) [a-zA-Z]+ = new (Map\|Set)\|^let '` on changed api files | no hit. `secrets` in main.dev.ts:11 is a constant of the dev entry point | PASS |

## Blocking findings

- none

## Non-blocking findings

- none

## Notes

- `main.dev.ts:23` reads `process.env.DATABASE_URL` and hands it to the tested `describeDevelopmentServer`. Replacing it with `''` would leave every test green, while `dev-server.sh start talos` would print an empty database URL. The entry point boots a server, so testing it needs a spawned process. Is the one untested line of wiring acceptable, as for the other apps' `main.dev.ts`?
- `todo.add` accepts an explicit `id` (memory-changes.schema.ts:146), and `upsertTodo` overwrites on conflict. If an agent wrote a todo with id `restored.id` but other text between the restoration's `findMemoryTodo` read and its upsert, the restoration would overwrite it, against the new invariant "leaves that todo as is". Does any agent send a `todo.add` with an id equal to a line's `sha1(text|addedOn)` while carrying a different text?
- `buildDevelopmentSecrets` is marked `@FollowsBlueprint core-lookup-table`, a blueprint for a total mapping read through a function. It merges a fixed table with one argument. The type does require every agent token, which is the property the blueprint is for.

## Verdict: PASS
