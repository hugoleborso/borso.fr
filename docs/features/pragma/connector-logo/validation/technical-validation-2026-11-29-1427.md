# Technical validation — The pragma logo on the claude.ai connector

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: absent
- Branch: feat/pragma-connector-logo
- Base: e286f7aede14bebb7b5baa8dc9d98ecbf58e8bd3
- Run at: 2026-11-29T14:33:17Z
- Round: 2
- Reviewed: 09cb490e1944d6f436fb2b2fddd91b087f71c894
- Touched workspaces: @borso-app/pragma (api)

Round 2 reads only `git diff 859b8bd92a36f5f646f4bc4ca223462de9b23af6..HEAD`. It holds one commit, `09cb490e` "fix(pragma): build the connector's website address with no literal path", which changes one line of apps/pragma/api/src/mcp/server-identity.core.ts and adds the round-1 report. The commit message dismisses no finding. It fixes C03. Round 1 had no non-blocking finding. The fix carries no new scope, so no file round 1 never read is walked. HEAD stayed at the reviewed SHA for the whole review, so lint, tests and mutation ran in the working tree. No merge commit sits above the round-1 SHA.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Use cases, MCP 1 | "`websiteUrl` set to the site origin" still holds after the one-line change | apps/pragma/api/src/mcp/server-identity.core.ts:17 | `websiteUrl: new URL(siteOrigin).href,`. `node -e "console.log(new URL('https://site.pragma.test').href)"` prints `https://site.pragma.test/`, the same address `new URL('/', origin)` gave. The caller passes `readOAuthOrigins().consentOrigin` (mcp.controller.ts:79), which the stack sets from `siteOrigin.origin`, so no path reaches it | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | C03 (surviving `StringLiteral` mutant at server-identity.core.ts:17) | `09cb490e` apps/pragma/api/src/mcp/server-identity.core.ts:17, `new URL('/', siteOrigin).href` → `new URL(siteOrigin).href`. `scripts/mutate-changed.sh $(git rev-parse 859b8bd…) apps/pragma` exits 0: `server-identity.core.ts | 100.00 | 100.00 | 5 | 0 | 0 | 0 | 0`, "Final mutation score of 100.00 is greater than or equal to break threshold 100". No `Stryker disable` comment in the file | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware apps/pragma/api/src/mcp/server-identity.core.ts` | exit 0, no diagnostics | PASS |
| B02 | Names, magic values, assertions, `any`, indexed access, `useEffect` | read the changed line and its file in full | The change removes the `'/'` literal and adds no name, constant, assertion, `any`, index access or effect. Only `] as const;` at :9, unchanged | PASS |
| B03 | Standards checklist: blueprint claimed is copied | read against the `core-projection` blueprint | `// @FollowsBlueprint core-projection` at server-identity.core.ts:11 unchanged; still a pure function returning the payload | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma exec vitest run --project core --changed $(git rev-parse 859b8bd…) --coverage --reporter=verbose` | 0. 5 files, 25 tests. Coverage 100% on `server-identity.core.ts` (6/6 statements, 2/2 functions) | PASS |
| C02 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:e2e --changed $(git rev-parse 859b8bd…) --reporter=verbose` | 0. 54 files, 549 tests, including `api/src/mcp/mcp.controller.test.ts > mcp controller (back-e2e) > names itself pragma and advertises the logo served by the site origin on initialize` | PASS |
| C03 | @borso-app/pragma | `scripts/mutate-changed.sh $(git rev-parse 859b8bd…) apps/pragma` | 0. 1 file, 5 killed, 0 survived, score 100.00 | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | `serverInfo.websiteUrl` is the site origin | `it('points the website and both logo sizes at the site origin it is given')` at apps/pragma/api/src/mcp/server-identity.core.test.ts:6; assertion `websiteUrl: 'https://pragma-pr-7.preview.borso.fr/',` at :11 inside `toEqual` at :7. Also `it('names itself pragma and advertises the logo served by the site origin on initialize')` at mcp.controller.test.ts:176, passing in C02 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the round-2 diff write to a database or keep state? | `git diff 859b8bd…..HEAD -- . ':!docs'` changes only server-identity.core.ts:17, a pure expression. No `insert(`, `update(`, `delete(`, `onConflict`, `transaction(` and no module-level variable added | PASS |

## Blocking findings

- none

## Non-blocking findings

- none

## Notes

- Round 1's A00 (plan absent) still stands as UNVERIFIABLE and non-blocking. It is not repeated as a row here.
- Round 1's D01 (`Content-Type` of `/favicon.ico` on the deployed bucket) stays routed to /visual-validation.

## Verdict: PASS
