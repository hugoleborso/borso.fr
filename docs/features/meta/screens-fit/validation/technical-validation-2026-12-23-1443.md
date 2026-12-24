# Technical validation — The trace a failed assistant sign-in leaves

- Spec: none, by the brief. The contract is [`docs/standards/04-backend-architecture.md`](../../../../standards/04-backend-architecture.md) (*One wide event per unit of work*), with [`apps/pragma/api/src/oauth/INVARIANTS.md`](../../../../../apps/pragma/api/src/oauth/INVARIANTS.md)
- Plan: none, by the brief
- Branch: `claude/serene-ptolemy-trx06m`
- Base: c9af3b34ab381b9cd20cc383d0a4a6c04c36a6bf
- Run at: 2026-12-23T14:57:41Z
- Round: 1
- Reviewed: 19faca2b370ec02d29b5eb344150eeaa94c5ecc0
- Touched workspaces: `@borso/shared`, `@borso-app/pragma`. `@borso-app/{archipel,last-loop-lepin,skull-king,talos}` use the changed account handling

Scope: `git diff <base>...HEAD` under `packages/shared`, `apps/*/api` and `docs/standards`. The sites are reviewed apart.

A02, A03, D03 and D04 of the [previous report](technical-validation-2026-12-23-1333.md) are closed. No new defect was found.

0 use cases of this scope routed to `/visual-validation`.

"The probe" is a temporary back-e2e file, run and then removed. It made each of eight `auth_*` tables unreadable in turn, under eight OAuth actions: register, authorize, consent, code exchange, refresh, and three forms of revoke. A second run refused the insert of a registration by a check constraint. Each case read stdout, stderr, the console and what a real Sentry client sent.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Previous A02; 04, "A failure Better Auth catches itself prints no line" | A failure thrown through Better Auth's router reaches the app and prints nothing | packages/shared/account-handling/account-handling.core.ts:164 | `onAPIError: { throw: true }`. Better Auth then runs `if (options.onAPIError?.throw) throw e;` (dist/api/index.mjs:200), and better-call rethrows before its `console.error`. The probe's refused registration answers 500, stderr is empty, and `Lovelace` is in neither stdout nor Sentry. The event holds `error.code: 23514` and the statement with `$1` placeholders | PASS |
| A02 | Previous A03; 04, "One it logs as texts leaves only the type `FailureLoggedAsText` and the frames of its log call" | An error logged as texts is recorded | account-handling.core.ts:148 | `return errors.length === 0 && level === 'error' ? [buildTextFailure()] : errors;` | PASS |
| A03 | Previous A03, the 200 of a failed revocation | `POST /oauth/revoke` answers Better Auth's 500 | apps/pragma/api/src/oauth/oauth.service.ts:181, oauth.controller.ts:105 | `if (response.status >= FIRST_FAILED_STATUS) return { kind: 'failed', response };` then `if (outcome.kind === 'failed') return outcome.response;`. In the probe, each revocation whose own query failed answers 500 with `outcome: failed` | PASS |
| A04 | 04, "never its message", "never a parameter" | None of the logged texts is recorded | account-handling.core.ts:140 | `const failure = new Error(TEXT_FAILURE_TYPE);`. The message is a constant, so only the frames carry anything | PASS |
| A05 | Brief, a personal value that still reaches Sentry, stdout or stderr | OAuth routes under a failing database | the probe | No name, username, session cookie, authorization code, access token, refresh token, or hex hash of the two tokens in stdout, stderr or Sentry. stderr is empty in every case. The member id is in the event of a consent, which the standard allows | PASS |
| A06 | Brief, a failure that leaves no trace | Same | the probe | Every case that answered 500 has `outcome: failed` with `error.*` or `account_handling.*`. Two authorize cases still redirect while the session or the user cannot be read, and their event holds `account_handling.failure_types` | PASS |
| A07 | Brief, an app where a thrown error answers something else than before | The apps other than pragma | packages/shared and `apps/*/api`, `grep "\.handler("` | Only `oauth-request.adapter.ts:54` and `:67` of pragma go through the router, the one reader of `onAPIError.throw`. The others call `auth.api.*`, whose errors are unchanged | PASS |
| A08 | Same | Pragma's own answers | apps/pragma/api/src/helpers/observability/unhandled-error.middleware.ts | A thrown failure still answers 500. Its body goes from empty to `Internal Server Error`, and Sentry now receives it. A refusal keeps its answer, because better-call turns a rethrown `APIError` into its response (router.mjs, `if (isAPIError(error)) return toResponse(error);`) | PASS |
| A09 | 04, "add ... before the first read that can refuse" | The grant type survives a thrown exchange | oauth.service.ts:153 | `addWideEventFields({ 'oauth.grant_type': nameGrantType(params.form.grant_type) });` now runs before the call | PASS |
| A10 | oauth/INVARIANTS.md | Races and retries of a code or a renewal hold with the new throw | oauth-request.adapter.ts:53 | `try { return await accountHandling.handler(request); } finally { … }` releases the claim when the handler throws. The tests the file names pass in C03 | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` over the six changed code files of the scope | exit 0, no output | PASS |
| B02 | No type assertion, no `any` | the lint above, a grep, and the typecheck of `@borso/shared` and pragma | none in the changed code, both typechecks exit 0 | PASS |
| B03 | Standards checklist, `reviewer` bullets | the changed files read against them | no finding | PASS |

## C. Tests pass

Every Vitest run had `--reporter=verbose --maxWorkers=1`. `<base>` is the full SHA above.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | `@borso/shared` | `pnpm --filter @borso/shared exec vitest run --coverage` | 0: 215 tests | PASS |
| C02 | the five apps that use account handling | `pnpm --filter @borso-app/<app> run test:core --changed <base> --coverage` | 0 for all: pragma 696, archipel 9, last-loop-lepin 14, skull-king 11, talos 3 | PASS |
| C03 | the same five | `pnpm --filter @borso-app/<app> run test:e2e --changed <base>` | 0 for all: pragma 617, archipel 141, last-loop-lepin 393, skull-king 70, talos 265. `oauth.controller.test.ts` ran | PASS |
| C04 | `account-handling.core.ts` | `pnpm exec stryker run --concurrency 1 --mutate <file>` | 0: 112 of 112 killed | PASS |
| C05 | `account-handling.adapter.ts`, whose test changed | same | 0: 13 of 13 killed | PASS |
| C06 | `*.utils.ts` siblings | touched workspaces | the diff adds no `*.utils.ts` | PASS |

banana-rush and borsouvertures do not import the account handling. Their runs selected no test file, so they prove nothing and are not counted.

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Previous D03: a failure thrown through the router prints no value, end to end | *fails a registration the database refuses, with its cause on the wide event and no value of it anywhere*, apps/pragma/api/src/oauth/oauth.controller.test.ts:1046: `expect(printed.readStderr()).toBe('')` and `expect(printed.readStdout()).not.toContain('Ada Lovelace')` | PASS |
| D02 | Same, in the shared package | *hands a refused query to the app and prints nothing of it*, packages/shared/account-handling/account-handling.adapter.test.ts:179: `.rejects.toHaveProperty('cause.code', '42P01')`, then `expect(printError).not.toHaveBeenCalled()`. It goes through the real router | PASS |
| D03 | A refusal the router throws keeps its answer | *still answers the refusal its router threw*, account-handling.adapter.test.ts:189: `expect(refused.status).toBe(400)` and the JSON body | PASS |
| D04 | Previous D04: a failed revocation leaves a trace and says it failed | *fails a revocation while %s cannot be read, and says so on the wide event without its token*, oauth.controller.test.ts:1075, for both token tables: `expect(response.status).toBe(500)`, `'account_handling.failure_types': ['FailureLoggedAsText']`, and no token, hash or `Failed query` in stdout | PASS |
| D05 | An error logged as texts records its place and none of its texts | *records where an error was logged as texts, beside the detail %j, and none of the texts*, account-handling.core.test.ts:309: `not.toMatch(/ada@example\|a word\|google/u)` | PASS |
| D06 | A warning logged as texts is no failure | *prints a warning logged as texts and records no failure*, account-handling.core.test.ts:337: `expect(recordFailure).not.toHaveBeenCalled()` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Write paths | Check-then-write | The diff adds and changes no `insert(`, `update(`, `delete(`, `onConflict` or `transaction(` in a service, repository or controller. `exchangeToken` and `revokeToken` only change what they do with Better Auth's answer | PASS |
| E02 | Module state | Per-process state | The diff adds only constants: `TEXT_FAILURE_TYPE` and `FIRST_FAILED_STATUS` | PASS |

## Blocking findings

- None.

## Non-blocking findings

- None.

## Notes

- A failed revocation says where it failed, not why. The event holds the frames of the log call and `database.failures: 1`, with no database code or statement, and Sentry receives no exception. The standard now says so. Better Auth gives only texts there, and those texts quote the parameters.
- Better Auth also logs some refusals as error texts, such as `Invalid origin: …` in its origin check. By reading, such a 403 would carry `FailureLoggedAsText` beside `outcome: refused`. Should a query on `account_handling.failure_types` also filter on `outcome: failed`?
- With `throw: true`, a 500 `APIError` thrown before an endpoint starts would answer 500 with no `account_handling.*` field, where the old hook recorded its type. I found no such throw on pragma's routes that Better Auth does not also log.
- `/oauth/revoke` still answers 200 when Better Auth refuses the client with a 4xx, as before this diff. By reading, not tried.

## Verdict: PASS
