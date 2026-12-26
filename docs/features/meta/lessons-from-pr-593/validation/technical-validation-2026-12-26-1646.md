# Technical validation — Friction inventory of PR #593

- Spec: [`../inventory.md`](../inventory.md), a kaizen sweep
- Plan: none, by design for a sweep
- Branch: claude/lessons-from-pr-593
- Base: 10fb037841d401fb5e1eea81bb793f235a7fcb4d
- Run at: 2026-12-26T17:01:17Z
- Round: 1
- Reviewed: 8b4e7104fa312d2143cb8edc691a42b6db3ba342
- Touched workspaces: @borso-app/pragma, archipel, banana-rush, borso-fr (README), borsouvertures, last-loop-lepin, mois-des-darons, skull-king, talos, @borso/shared, root tooling

Category A holds the `fixed:`, `dantotsu:` and `knowledge:` decisions. The `no-op` rows, the operator question (18) and row 39 are skipped as pure deferrals. 0 use cases routed to /visual-validation: no site screen changed.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 01, 02 | A gate refuses a moment added to a living document, on commit and in CI | scripts/check-docs-state-no-moment.sh:13; .husky/pre-commit:393; .github/workflows/ci.yml:614 | `run_check docs-state-no-moment '^. (CLAUDE\.md$\|(docs\|apps\|\.claude)/.*\.md$)'`; `./scripts/check-docs-state-no-moment.sh "origin/${{ github.base_ref }}"`, in the job with `fetch-depth: 0`. Probed: "This has not run once since PR #495 merged it." is refused. On this branch against `origin/main` it exits 0 | PASS |
| A02 | 01 | Five living lines rewritten | apps/borso-fr/README.md:3; apps/last-loop-lepin/VOCABULARY.md:333; docs/knowledge/chess-sites-and-stockfish-from-a-session.md:26; fresh-prod-bootstrap-503.md:12; stryker-sandbox-and-plugin-resolution-under-pnpm.md:108 | `Plain HTML / CSS / JS, with no build tool.` The expression over living documents now finds only the exceptions the dantotsu lists, the decks, and the quoted lines of the entry in A03 | PASS |
| A03 | 03, 04 | The gate refuses "as today", and the entry tells a spec to quote the control or the sentence | docs/knowledge/a-spec-bullet-that-leans-on-what-the-code-already-does.md:115 | `Before a bullet names a control or a message, grep the site and its locale files for it`. Both quoted bullets are at lines 36 and 53 of the spec of PR #593 | PASS |
| A04 | 05 | Rows whose id comes from a column default get the same id in every local database, and the defaults are put back | packages/shared/persistence/database/local-schema.setup.ts:65-87 | `overlay(overlay(md5('${table}' \|\| nextval(…)) placing '4' from 13) placing '8' from 17)::uuid`. Two `dev:db` runs: every such id identical, 19 `gen_random_uuid` and 0 `stable_` left in the schema dump | PASS |
| A05 | 05 | "With the constants they differ on none (measured)" (dantotsu), "Five more ids came from `randomUUID()` in two seed files" (dantotsu), "gives each row the same id in every database" (commit 8b4e7104f) | apps/pragma/api/src/__test/test-seed-assistant-grant.service.ts:36-38,65; apps/pragma/api/src/auth/credentials.repository.ts:98 | `const consentId = randomUUID();` and `id: crypto.randomUUID(),`. Failing case: `pnpm --filter @borso-app/pragma run dev:db` twice, then compare ids. Eight rows still change: 4 `auth_account`, 1 `auth_oauth_client`, 1 `auth_oauth_refresh_token`, 1 `auth_oauth_access_token`, 1 `auth_oauth_consent` (1faacd62-… then 41d92fc0-…). The consent id is the `:grantId` of `DELETE /api/assistant-grants/:grantId` (oauth.controller.ts:141), and the client id is the `client_id` of the consent page. So a kept script that revokes Hugo's assistant names a row the next database does not hold, which is the defect the dantotsu says it removed | FAIL (blocking) |
| A06 | 05 | "Similar instances" names every seed with the defect | docs/dantotsus/the-seed-that-renamed-every-row-at-each-start.md:67 | The search is `defaultRandom()` only. It misses mois-des-darons, whose seed draws ids with `drawId: randomUUID` (apps/mois-des-darons/api/src/__test/test-seed.service.ts:34). Failing case: two `dev:db` runs there draw new ids (read in the code, not run), and the record does not say so | FAIL (non-blocking) |
| A07 | 06 | The validator creates rows through the API, and `psql` only for what no route writes | .claude/agents/visual-validator.md:86 | `create the rows through the app's own API, which refuses a value the app cannot read back, and use psql … only for what no route writes` | PASS |
| A08 | 07, 08 | `/open-pr` starts with the mutation run over the whole branch | .claude/skills/open-pr/SKILL.md:17 | `Run scripts/mutate-changed.sh origin/main in the background and kill each survivor.` The script's usage is `<base-ref> [<path>...]`. The only stale step number found is in a dated record, `pushed-without-reading-pr-review-comments.md`, which says step 7 subscribes | PASS |
| A09 | 09 | Entry gains the two loose-test shapes | docs/knowledge/writing-a-small-function-the-hundred-percent-gates-accept.md:165 | `toMatchObject([{ changes: {} }]) passes when changes is undefined` | PASS |
| A10 | 10 | The ADR template asks a library's rejection for a source line or a prototype run | docs/adr/template.md:100 | `cites the line of its source or the prototype run that shows it, never its documentation alone` | PASS |
| A11 | 11 to 15 | The TanStack DB entry holds each trap, with a trigger | docs/knowledge/tanstack-db-offline-traps.md:1-28 | Its pragma claims read true: `fail: () => run.markReady()` (failed-first-read.utils.ts:7), `WITH_ROWS_HELD_BEFORE = { includeInitialState: false }` (band-lists.core.ts:20), `getQueryDefaults(queryKey)` (band-read.hook.ts:32) | PASS |
| A12 | 16, 17, 25 | Already fixed before this branch | commits 6b87b19e3, a23f45b1c, e8c8a0584 | All three are ancestors of `origin/main`. `staleTime: STALE_ON_EVERY_VISIT_MS` in audience.queries.ts; `...(hasBody ? { 'content-type': 'application/json' } : {})` in apps/pragma/test/auth-utils.ts | PASS |
| A13 | 19 | The DSQL entry says AWS documents foreign keys, only in `CREATE TABLE` or `NOT VALID` | docs/knowledge/dsql-postgres-compat-gaps.md:57-75 | Both pages read in this review: "Aurora DSQL supports foreign keys", and constraints added by `ALTER TABLE ADD CONSTRAINT` "must use the NOT VALID option" | PASS |
| A14 | 22 | The local socket has a port of its own | docs/knowledge/agent-browser-cli-quirks.md:300 | `export PORT SOCKET_PORT=$((PORT + 1))` at scripts/dev-server.sh:56 | PASS |
| A15 | 24 | `stubBand` treats only a kept write as a change of the band | apps/pragma/site/src/lib/band/band-start.test-utils.ts:47 | `isOutdatedByAWrite \|\|= answer.ok && isKeptWrite(request.method, pathname);` | PASS |
| A16 | 29 | `--update` takes the next word | docs/knowledge/vitest-changed-skips-a-test-that-reads-files.md:62 | `vitest --help` prints `-u, --update [type]` with "all" among its values | PASS |
| A17 | 40 | The cost row | docs/features/meta/lessons-from-pr-593/cost.md:5 | `530,322 after the merge`, the figure of the inventory's first paragraph | PASS |
| A18 | 41 | The eight setups share one way to find migrations | packages/shared/persistence/database/local-schema.setup.ts:13; apps/*/test/setup-postgres.ts | `fileURLToPath(new URL(MIGRATIONS_FROM_SETUP_FILE, setupFileUrl))`. One e2e file ran green in each of the seven other apps (C04). `dev:db` on archipel ran twice, printing "applied" then "unchanged, so the local data is kept" | PASS |
| A19 | 41 | The unread age warning is gone | scripts/check-negative-claims-are-dated.sh:60-70 | `STALE_AFTER_DAYS` and its branch removed; the missing-date refusal stays, and the script exits 0 over the tree | PASS |
| A20 | 34, 37 | Merged into an existing record or PR #595 | docs/dantotsus/a-rewritten-brief-the-harness-would-not-send.md | The file exists; row 37 asks for no change here | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` over the 20 changed `.ts` files | exit 0, no output | PASS |
| B02 | No type assertion, no `any` | `grep -nwE 'any\|as [A-Za-z]+'` over the same files | Only SQL aliases and prose | PASS |
| B03 | Types | `typecheck` in pragma, archipel, banana-rush, last-loop-lepin and @borso/shared | exit 0 for each | PASS |
| B04 | Document gates | knowledge-triggers, named-paths-exist, coupled-lists, instructions-name-installed-tools, adr-criteria, negative-claims, dantotsu front matter, doc links | all exit 0 | PASS |
| B05 | 14: "a new check on the commit answers *Earning the run*" in writing | read in full | `run_check docs-state-no-moment …` at .husky/pre-commit:393 has no such figures there, in the dantotsu or in the commit. Measured here: its scope matches 82 of the last 100 commits, and one run takes 0.01 s. Introduced: this branch. Fix size: one line | FAIL (non-blocking) |
| B06 | 01: "a comment documents something the code cannot say", and is true | read in full | `runs/, docs/features/meta/) pass` at scripts/check-docs-state-no-moment.sh:6. Failing case: "The gate is off for now." staged in `docs/features/meta/x/spec/spec.md` is refused, because `:(glob)docs/features/**/spec/**` matches it. Introduced: this branch. Fix size: one line | FAIL (non-blocking) |
| B07 | The gate refuses only statements of a moment | probe in a scratch repository | `\bno (run\|session\|agent\|sweep) (has\|had\|have)\b` and `for the first time` at scripts/check-docs-state-no-moment.sh:13. Failing cases, each refused though timeless: "When no session has a setlist, the list is hidden." (a session is a pragma concept), "When a member opens pragma for the first time, the page asks for a name.", and any edit of the rule itself at CLAUDE.md:75, "never write that something has not run". Rewording or quoting passes. Introduced: this branch. Fix size: one line | FAIL (non-blocking) |

Every other `reviewer` bullet was read against the changed sources and `apps/last-loop-lepin/VOCABULARY.md`, with no finding.

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed 10fb037841d401fb5e1eea81bb793f235a7fcb4d --coverage --reporter=verbose` | 0 (52 files, 841 tests, `test-seed-gear.core.test.ts` among them, coverage 100 %) | PASS |
| C02 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:e2e --changed 10fb037841d401fb5e1eea81bb793f235a7fcb4d --reporter=verbose` | 0 (64 files, 770 tests, `test-seed.controller.test.ts` among them) | PASS |
| C03 | root tooling | `pnpm exec vitest run scripts/check-docs-state-no-moment.test.ts --reporter=verbose` | 0 (9 tests) | PASS |
| C04 | the seven other apps with a Postgres setup | `pnpm --filter <pkg> run test:e2e <one controller test> --reporter=verbose`, to exercise the changed global setup | 0 for each (25, 46, 2, 7, 3, 26 and 6 tests) | PASS |
| C05 | @borso/shared | `pnpm --filter @borso/shared exec vitest run --changed 10fb037841d401fb5e1eea81bb793f235a7fcb4d --reporter=verbose` | 0, "No test files found": no test covers `local-schema.setup.ts`. C02 and C04 run its `recreateLocalSchema`. The missing test is D05 | PASS |
| C06 | pragma, @borso/shared | Each `*.utils.ts` has a sibling test | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | A moment added to a runbook, an ADR, a spec or CLAUDE.md is refused | `it.each(…)('refuses a moment added to %s')` at scripts/check-docs-state-no-moment.test.ts:63: `expect(judgeStaged(path, line)).toContain(`${path}: ${line}`)` | PASS |
| D02 | Quoted text and dated records pass | `it.each(…)('accepts, in %s, %s')` at the same file:72: `expect(judgeStaged(path, line)).toBe('')` | PASS |
| D03 | Only added lines are read | Same test, whose repository already holds `The script has not run once.` in the runbook, and still expects `''` | PASS |
| D04 | CI reads what a branch adds over its base | `it('reads what a branch adds over the base it is given')` at the same file:76: `expect(runGate(directory, 'main')).toContain('docs/standards/a.md')` | PASS |
| D05 | Two local seeds give the same ids, and the defaults come back | (none found). Failing case: replace the body of `seedWithStableIds` by `return await seed()`, and every suite stays green. Typed non-blocking because it is local tooling in a `.setup.ts`, outside the coverage gate. A test that seeds twice would have caught A05 | FAIL (non-blocking) |
| D06 | Re-seeding with constant ids replaces rather than collides | `is idempotent — re-seeding replaces rather than appends` at apps/pragma/api/src/__test/test-seed.controller.test.ts:191, two `await postSeed()` then `expect((await listSongsNewestFirst()).length).toBe(6)`. A key left behind would make the second seed fail on the constant ids | PASS |
| D07 | A signed upload does not leave every list pending in a component test | (none found). Failing case: dropping `&& isKeptWrite(…)` from band-start.test-utils.ts:47 leaves the 19 test files that use `stubBand` green (151 tests, measured). Test helper only | FAIL (non-blocking) |
| D08 | An entry that says a tool does not work with no date is still refused | **structural:** the refusal at scripts/check-negative-claims-are-dated.sh:63 is unchanged, `if ! grep -qE "$MARKER_PATTERN" "$doc"; then` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `seedFormerMemberInspiration` → `createInspiration`, `seedConcertGear` → `createGearItem` (apps/pragma/api/src/__test/) | Check-then-write | Existing paths, given constant ids. No rule is computed from rows read earlier; the primary key holds each id. The route is mounted only with `ALLOW_TEST_SEED` | PASS |
| E02 | `seedWithStableIds` (local-schema.setup.ts:65) | Concurrent or interrupted runs | Local only, one database per checkout. A seed that throws leaves counting defaults, and the next start runs `DROP SCHEMA IF EXISTS public CASCADE` first (local-schema.setup.ts:37) | PASS |
| E03 | Module-level state | Per-process state | The changed files under `api/src` add no module-level `let`, `Map` or `Set`, only constants | PASS |

## Blocking findings

- A05 — Eight rows of the pragma seed still get a new id in each database, the assistant grant's address among them, while the dantotsu says "they differ on none (measured)" and the commit says each row keeps its id. Make those ids constant or pass them through the same mechanism, or correct both the claim and its scope.

## Non-blocking findings

- A06 — The "Similar instances" search misses mois-des-darons, whose seed draws its ids with `randomUUID`.
- B05 — The new commit check carries no *Earning the run* figures (82 of 100 commits, 0.01 s).
- B06 — The gate's comment says `docs/features/meta/` passes, and a spec or plan there is refused.
- B07 — The gate refuses timeless sentences such as "When no session has a setlist", and any edit of the CLAUDE.md rule it enforces.
- D05 — No test holds the stable ids.
- D07 — No test fails when the `isKeptWrite` condition of `stubBand` is removed.

## Notes

- The dantotsu says the first draft of the expression matched 16 of 12,188 lines added since 10 December. The shipped expression over the same document list, from the last `main` commit before 10 December to `origin/main`, matches about 40 of 16,896, most of them "as today" in specs. The draft is not in the repository, so the two cannot be compared. Should the record carry the figure of the expression that shipped?
- The expression lets "was never used", "is not used yet" and "as it does today" through (probed), and does not read `docs/architecture/`. Is that gap accepted?
- `docs/standards/12-linting-and-gates.md` tables the commit's checks and `docs/standards/14-tool-runtime-budgets.md` says every unlisted check reads the whole tree. The new gate is in neither table, and it reads added lines only. Should they say so?

## Verdict: FAIL
