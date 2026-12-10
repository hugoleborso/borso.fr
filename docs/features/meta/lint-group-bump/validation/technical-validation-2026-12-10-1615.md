# Technical validation — Lint group bump: eslint, oxlint, oxfmt, oxc-parser, oxlint-tsgolint

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1 change, no plan by design)
- Branch: claude/relaxed-archimedes-x3169b
- Base: c3da6aae1a5ee21a5ff4c09f53c72ea931f3793d
- Run at: 2026-12-10T16:25:24Z
- Round: 1
- Reviewed: 40bc629fd91f5fa49e506db17c4555a9cf9236f6
- Touched workspaces: root (devDependencies, `pnpm-lock.yaml`), @borso-app/pragma, @borso-app/borsouvertures, @borso-app/last-loop-lepin

The spec is in the short form (*Behaviour*, *Out of scope*). Category A and D rows are built from its *Behaviour* bullets, the files from the diff. *Out of scope* bullets are deferrals and get no row beyond A06. 0 use cases routed to /visual-validation; out of scope for this report.

HEAD moved to `afa2948f01f90eb35d468bb43593d13503daf81a` during the review with two commits (`d010049f`, `afa2948f`). `git diff --name-only 40bc629f HEAD -- . ':!docs/features' ':!docs/kaizen'` printed nothing, so the tests run in the working tree grade the reviewed SHA. No merge commit sits above the base (`git rev-list --merges` printed nothing).

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 1 | `package.json` pins eslint 10.16.0, oxc-parser 0.160.0, oxfmt 0.80.0, oxlint 1.95.0, oxlint-tsgolint 7.0.2009 | package.json:35,42-45 | `"eslint": "10.16.0",` `"oxc-parser": "0.160.0",` `"oxfmt": "0.80.0",` `"oxlint": "1.95.0",` `"oxlint-tsgolint": "7.0.2009",` | PASS |
| A02 | Behaviour 1 | `pnpm-lock.yaml` regenerated against them | pnpm-lock.yaml importers `.` (hunks at 212, 241, 259) | `specifier: 1.95.0` / `version: 1.95.0(oxlint-tsgolint@7.0.2009)`; changed package keys are only eslint, its plugins re-peered on eslint 10.16.0, `@eslint/config-array@0.23.7`, `@oxc-project/types@0.160.0`, oxc-parser, oxfmt, oxlint, oxlint-tsgolint and their platform bindings. No app importer moved. Installed `node_modules/oxlint` and `node_modules/eslint` report 1.95.0 and 10.16.0 | PASS |
| A03 | Behaviour 2 | Eight `throw new Error(...)` after a type check become `throw new TypeError(...)` with the same message | parseOpenings.utils.ts:5,42,47; member-session.middleware.ts:47; BoardView.test.tsx:56; runner-avatar-map-parity.test.tsx:35,58-59; SetlistBreakRow.test.tsx:13 | `if (!Array.isArray(value)) throw new TypeError('openings.json: root is not an array');` / `if (typeof memberId !== 'string') throw new TypeError('member session was not resolved');` Eight `-`/`+` pairs in the diff, each message byte-identical | PASS |
| A04 | Behaviour 2 | Every `catch` keeps matching, since `TypeError` extends `Error` | apps/borsouvertures/site/src/openings/loadOpenings.ts (unchanged), apps/pragma/api/src/helpers/observability/wide-event.core.ts (unchanged) | `const error = bundledError instanceof Error ? bundledError : new Error(String(bundledError));` and `if (thrown instanceof Error) {`. `grep -rnE "instanceof TypeError|\.name === '(Type)?Error'|constructor === Error"` over pragma api and borsouvertures site source found none | PASS |
| A05 | Behaviour 3 | `pnpm lint` is clean on the bumped tree | scripts/lint-repository.sh | `pnpm lint` exit 0, `[lint] clean: the repository` | PASS |
| A06 | Out of scope 1 | No lint rule turned off or downgraded | .oxlintrc.json (not in diff) | `git diff --name-status` lists no `.oxlintrc.json`, no `eslint-rules/` file, and no new `eslint-disable` in the five changed source files | PASS |
| A07 | Behaviour 4 | borsouvertures still loads and lists its openings | apps/borsouvertures/site/src/openings/parseOpenings.utils.ts:4-7 | `return value.map(parseOpening);` unchanged; only the thrown class on malformed input moved | PASS |
| A08 | Behaviour 5 | pragma's authenticated routes still answer; `readMemberId` only throws when the middleware did not run | apps/pragma/api/src/auth/member-session.middleware.ts:35,45-48 | `rememberMemberId(context, verdict.memberId);` precedes `await next();`; `readMemberId` returns `memberId` when it is a string | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the five changed `.ts`/`.tsx` files | exit 0, no output | PASS |
| B02 | Rule actually fires (probe) | base version of member-session.middleware.ts copied to a probe file, linted, probe deleted | `zz-probe.ts:47:47: error unicorn(prefer-type-error): Prefer throwing a TypeError over a generic Error after a type checking if-statement` | PASS |
| B03 | No abbreviations / 1-letter locals | read the diff | no identifier added or renamed | PASS |
| B04 | Magic numbers and strings are named constants | read the diff | messages unchanged; no new literal | PASS |
| B05 | No type assertion beyond `as const`/`as unknown`, no `any` | `grep -nP '\bany\b\|\bas (?!const\|unknown)'` on the two changed source files | one hit, prose in the JSDoc at member-session.middleware.ts:15 (`Typed as \`MiddlewareHandler\``), no assertion | PASS |
| B06 | `noUncheckedIndexedAccess` | read the diff | no array access added | PASS |
| B07 | `useEffect` smell | `grep -nE '\buseEffect\('` on changed app files | none found | PASS |
| B08 | Standards checklist, every `reviewer` bullet of `docs/standards/[0-9]*.md` | parseOpenings.utils.ts and member-session.middleware.ts read in full; no VOCABULARY.md or INVARIANTS.md changed | The diff only swaps an error class. The naming bullets (`get…` throws, `find…` returns `null`) still hold: `readMemberId` and `parseOpenings` throw on bad input as before. No bullet on layers, data fetching, styling, i18n, database or pre-commit applies to the lines changed | PASS |
| B09 | Every `*.utils.ts` in touched workspaces has a sibling test | `git ls-files` over the three apps' `*.utils.ts`, test sibling check | 114 files, none missing | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma exec vitest run --project core --changed c3da6aae1a5ee21a5ff4c09f53c72ea931f3793d --coverage --reporter=verbose` | 0 (4 files, 18 tests, incl. `site/src/components/organisms/SetlistBreakRow.test.tsx`) | PASS |
| C02 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:e2e --changed c3da6aae1a5ee21a5ff4c09f53c72ea931f3793d --reporter=verbose` | 0 (54 files, 551 tests, incl. `api/src/songs/songs.controller.test.ts`, `api/src/auth/auth.controller.test.ts`) | PASS |
| C03 | @borso-app/borsouvertures | `pnpm --filter @borso-app/borsouvertures exec vitest run --project core --changed c3da6aae1a5ee21a5ff4c09f53c72ea931f3793d --coverage --reporter=verbose` | 0 (23 files, 456 tests, incl. `site/src/openings/parseOpenings.utils.test.ts`, `site/src/components/atoms/BoardView.test.tsx`) | PASS |
| C04 | @borso-app/borsouvertures | e2e | not run: no api/ or domain/ file changed | PASS |
| C05 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin exec vitest run --project core --changed c3da6aae1a5ee21a5ff4c09f53c72ea931f3793d --coverage --reporter=verbose` | 0 (1 file, 4 tests, `site/src/components/organisms/runner-avatar-map-parity.test.tsx`) | PASS |
| C06 | @borso-app/last-loop-lepin | e2e | not run: no api/ or domain/ file changed | PASS |
| C07 | @borso-app/borsouvertures (gated `parseOpenings.utils.ts`) | `scripts/mutate-changed.sh c3da6aae1a5ee21a5ff4c09f53c72ea931f3793d apps/borsouvertures` | 0, 61 killed, 0 survived, score 100.00 | PASS |
| C08 | root lockfile | full `vitest run --project core` per full-stack app whose resolved dependencies moved | not run: the lockfile diff touches only the root importer `.` and lint-only packages; no app importer or app-resolved snapshot moved | PASS |
| C09 | root | `pnpm lint` | 0, `[lint] clean: the repository` | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Versions pinned and lockfile regenerated (Behaviour 1) | **structural:** package.json:35,42-45 pin exact versions; `.github/workflows/ci.yml:49` runs `pnpm install --frozen-lockfile`, which fails on a lockfile that disagrees with them | PASS |
| D02 | Throws become `TypeError` with the same message, and `toThrow(message)` assertions keep matching (Behaviour 2, parseOpenings) | `it('rejects a non-array root', …)` at apps/borsouvertures/site/src/openings/parseOpenings.utils.test.ts:51, assertion `expect(() => parseOpenings({})).toThrow(/root is not an array/);` (:52); `expect(() => parseOpenings([broken])).toThrow(/opening\.id is not a string/);` (:61), `…toThrow(/opening\.ecoCodes is not an array/);` (:66). Mutation run kills all 61 mutants of the file | PASS |
| D03 | Every `catch` keeps matching (Behaviour 2) | **structural:** `TypeError` extends `Error`; the only catches on these paths test `instanceof Error` (loadOpenings.ts `bundledError instanceof Error`, wide-event.core.ts `thrown instanceof Error`) | PASS |
| D04 | `pnpm lint` is clean (Behaviour 3) | **structural:** the lint gate itself; C09 exit 0 | PASS |
| D05 | borsouvertures loads and lists its openings (Behaviour 4) | `it('parses a well-formed payload', …)` at parseOpenings.utils.test.ts:45, assertion `expect(openings).toHaveLength(1);` (:47); `describe('the committed openings dataset', …)` at :170 parses the shipped `openings.json`, assertion `expect(collisions).toEqual([]);` (:184) | PASS |
| D06 | pragma's authenticated routes still answer (Behaviour 5) | `it('creates, reads, updates and deletes a song', …)` at apps/pragma/api/src/songs/songs.controller.test.ts:86 drives routes that call `readMemberId(context)` (songs.controller.ts:59,78), assertion `expect(create.status).toBe(201);` (:100) | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep state? | `git diff c3da6aae…40bc629f -- 'apps/**' \| grep -cE 'insert\(\|update\(\|delete\(\|onConflict\|transaction\(\|new (Map\|Set)\|^\+let '` printed `0`. The diff changes only thrown error classes | PASS |

## Blocking findings

- none

## Non-blocking findings

- none

## Notes

- parseOpenings.utils.ts now throws two classes for the same kind of malformed input. `parseOpenings(['nope'])` throws `Error('openings.json: opening entry is not an object')` (lines 10, 19, 27 kept `new Error` after `isPlainRecord`, and `pnpm lint` passes on them, measured), while `parseOpenings([{ id: 1 }])` throws `TypeError`. No caller distinguishes the two, so nothing breaks. Should the three `isPlainRecord` throws become `TypeError` too, for one class per file?
- The spec says oxlint 1.95.0 "enables" `unicorn/prefer-type-error`. The base `.oxlintrc.json:167` already set `"unicorn/prefer-type-error": "error"`, so the bump widened what the rule detects rather than turning it on. The claim's effect (eight new findings, measured) is unchanged.
- pragma's wide events record a thrown value's class as its type (wide-event.core.ts `describeThrownValue`), so a `readMemberId` failure now logs `TypeError` where it logged `Error`. No CDK alarm or metric filter in `apps/*/cdk` or `infra` matches on `'Error'` (grep found none). Is any dashboard or saved query filtering on the old type?

## Verdict: PASS
