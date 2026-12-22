# Technical validation — Talos no longer serves its remote MCP connector

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1)
- Branch: claude/talos-remove-mcp-a8b8a8
- Base: a28304e8fb038f052306bb2c9e59400615250bd5
- Run at: 2026-12-22T01:19:59Z
- Round: 2
- Reviewed: 10cd0047c2338fdbfdd10a342ad3a02c3b59f15d
- Previous report: [`technical-validation-2026-12-22-0104.md`](technical-validation-2026-12-22-0104.md), reviewed at f419c9f0514837e88c23047637017d9432bc5dda
- Touched workspaces: @borso-app/talos, @borso/shared

0 use cases routed to /visual-validation; out of scope for this report. This round reads only `f419c9f05..10cd0047c`: three test files, two sentences of the spec, two reports and the kaizen log. No source file changed and the commit carries no new scope. No round-1 finding was dismissed; the commit says all five are fixed.

"Red probe" below means the validator broke the source in its own worktree, saw the named test fail, and restored the file.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | B7, amended | « Lancements » "still lists the 20 newest stored runs" | apps/talos/api/src/routine/routine.service.ts:6 | `const RECENT_ROUTINE_RUN_LIMIT = 20;` and line 41 `return await listNewestRoutineRuns(RECENT_ROUTINE_RUN_LIMIT);`. The branch diff leaves both lines unchanged, so the commit's "as it always did" holds against the base | PASS |
| A02 | B10, amended | pragma's code lives in `oauth/`, `auth/` and `helpers/crypto/` | apps/pragma/api/src/ | `auth/oauth-resource.repository.ts`, `helpers/crypto/token-hash.utils.ts` and the `oauth/` modules are present | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | C10 (blocking): three mutants survive in `account-handling.adapter.ts` | `10cd0047c` packages/shared/account-handling/account-handling.adapter.test.ts:111. The assertion is `expect(clientInsert?.params).toContain('["https://claude.ai/api/mcp/auth_callback"]')` at line 136. `scripts/mutate-changed.sh <base> packages/shared` exits 0: 11 of 11 mutants killed in that file, 64 of 64 in total | PASS |
| R02 | A14: B10 did not name `auth/` | `10cd0047c` spec.md, B10: "in the folders `oauth/`, `auth/` and `helpers/crypto/`" | PASS |
| R03 | D04: nothing held the absent `OAUTH_ISSUER` | `10cd0047c` apps/talos/cdk/test/stack.test.ts:78, `.not.toHaveProperty('OAUTH_ISSUER')`. Red probe: adding the variable to stack.ts fails this test alone | PASS |
| R04 | D15: only the first two settings headings were compared | `10cd0047c` apps/talos/site/src/App.test.tsx:293, `.toStrictEqual(['Scan', 'Passkeys', 'Notifications', 'Session'])`. Red probes: swapping the last two blocks fails it, and so does adding an « Assistants connectés » heading | PASS |
| R05 | D16: no test opened `/oauth/consent` | `10cd0047c` apps/talos/site/src/App.test.tsx:227 and :238, `expect(window.location.pathname).toBe(landing)`, for `/` signed in and `/login` signed out. Red probe: deleting the `path="*"` route fails both cases | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the three changed test files | exit 0, no output | PASS |
| B02 | Types | `typecheck` of @borso-app/talos and @borso/shared | both exit 0 | PASS |
| B03 | No `any`, no type assertion beyond `as const`, no `useEffect` | grep on the three files, and read of the diff | grep found none; the new fixture uses `as const satisfies BetterAuthPlugin` | PASS |
| B04 | Names carry intent, no unnamed magic value | read of the diff | `pluginWithListField`, `clientInsert`, `landing` | PASS |
| B05 | Standards checklist: a test asserts the rule it is named under, and its name states behaviour and condition | read of the diff | Each new title matches its assertion; R01 and R03 to R05 show each one can fail | PASS |

## C. Tests pass

`<base>` is a28304e8fb038f052306bb2c9e59400615250bd5 and `<reviewed-sha>` is f419c9f0514837e88c23047637017d9432bc5dda.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/talos | `pnpm --filter @borso-app/talos exec vitest run --project core --changed <reviewed-sha> --coverage --reporter=verbose` (`cdk/test/stack.test.ts` 15 tests, `site/src/App.test.tsx` 23 tests) | 0 | PASS |
| C02 | @borso/shared | `pnpm --filter @borso/shared exec vitest run --changed <reviewed-sha> --coverage --reporter=verbose` (`account-handling.adapter.test.ts`, 6 tests) | 0 | PASS |
| C03 | @borso/shared | `scripts/mutate-changed.sh <base> packages/shared` (score 100, break threshold 100) | 0 | PASS |
| C04 | @borso-app/talos e2e | not run: no api/ or domain/ file changed since round 1, where it passed | n/a | PASS |
| C05 | packages/shared admission | `pnpm exec tsx scripts/quality/check-shared-package-admission.ts` | 0 | PASS |

In C01 and C02 the coverage table is empty (0/0), because `--changed` finds no changed source file to measure. Round 1 measured 100% on the sources, which have not moved.

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | B2: the Lambda has no `OAUTH_ISSUER` | `gives the api no OAuth issuer, since it issues no token to an assistant` at apps/talos/cdk/test/stack.test.ts:77, assertion at :78 | PASS |
| D02 | B5: four blocks in order, never « Assistants connectés » | `lists the passkeys in the settings and signs out back to the sign-in screen` at apps/talos/site/src/App.test.tsx:265, assertion at :293 | PASS |
| D03 | B6: `/oauth/consent` goes to « Jour » signed in | `answers the former consent address with today to a signed-in owner` at App.test.tsx:227, assertion at :238 | PASS |
| D04 | B6: `/oauth/consent` goes to sign-in without a session | `answers the former consent address with the sign-in screen without a session` at App.test.tsx:227, assertion at :238 | PASS |

The other use cases keep their round-1 rows: neither their code nor their tests moved.

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None in this round | Does the fix write to a database or keep state? | `git diff <reviewed-sha>..HEAD --name-status` lists three test files and documents, no service, repository or controller. The seven round-1 rows stand | PASS |

## Blocking findings

None.

## Non-blocking findings

None.

## Notes

- The CloudFront change and the kept session can still only be seen on `https://talos.borso.fr` after the merge, as `docs/knowledge/talos-checks-only-production-can-run.md` says.

## Verdict: PASS
