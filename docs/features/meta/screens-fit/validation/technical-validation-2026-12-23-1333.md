# Technical validation — Personal values of a failed request, and the two refusals of Pragma

- Spec: none, by the brief. The contract is [`docs/standards/04-backend-architecture.md`](../../../../standards/04-backend-architecture.md) (*One wide event per unit of work*), with the `INVARIANTS.md` of `apps/pragma/api/src/bars` and `apps/pragma/api/src/sessions`
- Plan: none, by the brief
- Branch: `claude/serene-ptolemy-trx06m`
- Base: a4751597a99781248c427dc5ffb70139b451c3fe
- Run at: 2026-12-23T14:13:18Z
- Round: 2
- Reviewed: c9af3b34ab381b9cd20cc383d0a4a6c04c36a6bf
- Touched workspaces: `@borso/shared`, `@borso-app/{archipel,banana-rush,borsouvertures,last-loop-lepin,pragma,skull-king,talos}`

Scope: `git diff b1211e6be..HEAD` under `packages/shared`, `apps/*/api`, `apps/pragma/scripts` and `docs/standards`. The sites are reviewed apart. The two refusals and the Better Auth failure recording are new scope, so categories A, D and E cover them.

The findings of [round 1](technical-validation-2026-12-23-1100.md) are all closed. Two new defects are blocking, both on Pragma's OAuth routes, the only ones that go through Better Auth's own router.

0 use cases of this scope routed to `/visual-validation`. "Probe" means a temporary test or edit, run and then removed.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 04, "A failure Better Auth catches itself prints no line" | Better Auth's logger | packages/shared/account-handling/account-handling.core.ts:159 | `for (const logged of [message, ...details]) recordLogged(logged); if (level === 'warn') printWarning(message);`. The details never reach the console. A warning still prints its own words | PASS |
| A02 | Same sentence, and the brief's "personal value that still reaches stderr" | Better Auth's router | account-handling.core.ts:164 | `onError` returns nothing, so better-call goes on to its own line, `` console.error(`# SERVER_ERROR: `, error) `` (better-call 1.4.6, dist/router.mjs:94). **Failing case:** `POST /oauth/register` on pragma with `client_name: 'Assistant of Ada Lovelace'` while the insert into `auth_oauth_client` is refused by a check constraint. It answers 500, and `console.error` receives the `DrizzleQueryError` with `params: …,Assistant of Ada Lovelace,…` and the driver's `Failing row contains (…)`. Probed end to end. The wide event is clean and holds the failure. Sentry is clean too. Introduced: the library line predates the branch, the claim that no line is printed is this branch's; Fix size: one file | FAIL (blocking) |
| A03 | 04, `account_handling.*` "hold the same facts", and the brief's "failure that no longer leaves any trace" | A failure logged as texts | account-handling.core.ts:152 | `recordLogged` keeps only an `Error`. The OAuth plugin logs `logger.error("Introspection error:", error.message, error.stack)` in its revoke endpoint, then throws a 500 `APIError` that never reaches `onError`. **Failing case:** `POST /oauth/revoke` on pragma with a valid `client_id` while `auth_oauth_access_token` cannot be read. Better Auth answers 500, `revokeToken` ignores it, and the route answers 200. The event says `"outcome":"success"`, with no `account_handling.*` field and no `error.*`. The only sign is `"database.failures":1`. Nothing is printed. Same result with `auth_oauth_refresh_token`. With the new options removed, the same probe prints the failed statement on stderr. Introduced: this branch for the lost trace, pre-existing for the 200; Fix size: one file | FAIL (blocking) |
| A04 | 04, "never its message", "never a parameter" | The recorded fields | account-handling.core.ts:123 | Built from `describeThrownValue`: type, code, statement and frames | PASS |
| A05 | Brief, a failure recorded outside a wide event | `addWideEventFields` does nothing without an open event | the five callers that pass `recordFailure: addWideEventFields` | Every HTTP, socket and scheduled entry of these apps runs in `runInWideEvent`. Better Auth awaits its reset email (`runInBackgroundOrAwait`, no background handler set), so that failure lands before the event is written | PASS |
| A06 | Brief, no personal value in Sentry | `redactErrorEvent` | packages/shared/observability/failed-query.core.ts:61 | `const sent = dropConsoleBreadcrumbs(event);` runs before the test on the failed query, so it covers every error. Wired in the seven apps | PASS |
| A07 | bars/INVARIANTS.md | "A bar is never put in the charge of a member who does not exist" | apps/pragma/api/src/bars/bars.service.ts:90 and :110 | `if (isOwnerMissing) return { kind: 'assignee-not-found' };` in create and patch, answered 400, and refused by the assistant tool | PASS |
| A08 | sessions/INVARIANTS.md | "A practice never prepares a concert that does not exist" | apps/pragma/api/src/sessions/sessions.service.ts:109 and :134 | `if (isConcertMissing) return { kind: 'session-not-found' };`. No band member is notified of a refused write. In production, 0 practices and 0 bars point at a missing row (read with `scripts/db-read.sh`) | PASS |
| A09 | sessions/INVARIANTS.md | "Deleting a concert keeps the practices that prepare it" | sessions.repository.ts:143 | `.set({ preparedConcertId: null }).where(eq(sessionTable.preparedConcertId, id))` | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A05 | `c9af3b34a` failed-query.core.ts:51 drops console breadcrumbs, and account-handling.core.ts:159 stops the line of the sign-up | PASS |
| R02 | D08 | `c9af3b34a` apps/archipel/api/src/accounts/sign-up-failure.test.ts:92: `expect(record).not.toContain(secret)` for the email, the nickname and `params:`, over stdout, stderr, the console and Sentry | PASS |
| R03 | A09 | `c9af3b34a` runner.service.ts and media.service.ts no longer log the slug. Test: *keeps an edition slug that matched no edition out of the event of %s*, apps/last-loop-lepin/api/src/app.test.ts:198 | PASS |
| R04 | C06 | `c9af3b34a` `wide-event.core.ts` scores 100 in the seven apps | PASS |
| R05 | D10 | `c9af3b34a` *answers nothing for a code that is no text*, in the seven `wide-event.core.test.ts`: `expect(selectRefusalReason({ code: true }, undefined)).toBeUndefined()` | PASS |
| R06 | C07 | `c9af3b34a` uploads.adapter.test.ts:19 mocks the reporting module. Pragma's `error-reporting.adapter.ts` scores 100 on 49 mutants | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` over the 54 changed code files of the scope | exit 0, no output | PASS |
| B02 | No type assertion, no `any` | the lint above, a grep and `tsc --noEmit` | none in the changed code. `tsc` exits 0 in `packages/shared` and the seven apps | PASS |
| B03 | Standards checklist, `reviewer` bullets | the changed code read against them | no finding beyond A02 and A03 | PASS |

## C. Tests pass

`<reviewed-sha>` is b1211e6be3b062c6fcc93ee507cd383bb762d0ea. Every Vitest run had `--reporter=verbose --maxWorkers=1`.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | `@borso/shared` | `pnpm --filter @borso/shared exec vitest run --coverage` | 0: 217 tests | PASS |
| C02 | the seven apps | `pnpm --filter @borso-app/<app> run test:core --changed <reviewed-sha> --coverage` | 0 for all: archipel 1144, banana-rush 78, borsouvertures 70, last-loop-lepin 196, pragma 978, skull-king 89, talos 100 | PASS |
| C03 | the seven apps | `pnpm --filter @borso-app/<app> run test:e2e --changed <reviewed-sha>` | 0 for all: 152, 61, 39, 413, 634, 82 and 291 in the same order | PASS |
| C04 | the 22 graded files this diff changes, or whose test it changes | `pnpm exec stryker run --concurrency 1 --mutate <file>`, one file at a time | 0 for all, 100 each, no survivor | PASS |
| C05 | `*.utils.ts` siblings | touched workspaces | the diff adds no `*.utils.ts` | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | A failure Better Auth logs is recorded with no value | *records a failure logged %s by its statement, code and frames, with no value*, packages/shared/account-handling/account-handling.core.test.ts: `not.toContain('ada@example.test')` | PASS |
| D02 | A warning prints its words and no detail | *prints the words of a warning and none of its details*, account-handling.adapter.test.ts: `toStrictEqual([['Invalid password']])` | PASS |
| D03 | A failure thrown through Better Auth's router prints no value | (none found). *records what its router threw, for %s* calls `onError` by hand, so it never meets the line of better-call | FAIL (blocking), same defect as A02 |
| D04 | A failure Better Auth logs as texts leaves a trace | (none found). *records nothing for the detail %j, which is no failure* asserts that a text records nothing | FAIL (blocking), same defect as A03 |
| D05 | Sentry loses the console breadcrumbs and keeps the others | *drops what the console printed before %s, and keeps the other breadcrumbs*, failed-query.core.test.ts: `toStrictEqual([navigation])` | PASS |
| D06 | A bar is refused for an unknown member, on create, on change and by the assistant | *refuses to put in charge a member who does not exist*, bars.controller.test.ts:158: `toEqual({ error: 'assignee-not-found' })`, then the list is unchanged. The tool: bars-tools.controller.test.ts, `refusal('assignee-not-found')` twice | PASS |
| D07 | A practice is refused for an unknown concert, on create, on change and by the assistant | sessions.controller.test.ts:242 and :255, `toEqual({ error: 'session-not-found' })`. The tool: *refuses a concert that does not exist when %s a practice, and tells nobody* | PASS |
| D08 | Deleting a concert detaches its practices only | *keeps a practice and drops the concert it prepares when that concert is deleted*, sessions.controller.test.ts: `toBeNull()`, and the other practice keeps its own | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `patchBar` → `updateBarWithin` (bars.service.ts:104) | Check-then-write against a member deletion | Held by a write on the member's row in the same transaction, `didClaimMemberWithin` (members.repository.ts:106), which conflicts with the deletion. Test: *never leaves in charge a member deleted while the bar was written*, bars.controller.test.ts:193. With the claim turned into a plain read, it goes red | PASS |
| E02 | `createBar` → `insertBarWithin` (bars.service.ts:86) | Same | Same claim, taken before the insert. The concurrent test covers the change path only | PASS |
| E03 | `patchSession` → `updateSessionWithin` (sessions.service.ts:120) | Check-then-write against a concert deletion | Held by `didClaimConcertWithin` (sessions.repository.ts:123). Test: *never leaves a practice preparing a concert deleted while the link was written*, sessions.controller.test.ts:289. Red with a plain read | PASS |
| E04 | `createSession` → `insertSessionWithin` (sessions.service.ts:99) | Same | Same claim, taken before the insert. The notification leaves after the commit | PASS |
| E05 | `deleteSessionWithCascade` (sessions.repository.ts:135) | Lock order | It takes the concert, then its practices, the same order as E03, so the two do not deadlock | PASS |
| E06 | `createRunner` (last-loop-lepin) | Check-then-write | Only the log line went. Held by the primary key, `onConflictDoNothing`, runner.repository.ts:23 | PASS |
| E07 | Module state | Per-process state | The diff adds none | PASS |

## Blocking findings

- A02, D03 — a failure thrown through Better Auth's router is still printed on stderr with its parameters. Reached by Pragma's OAuth routes.
- A03, D04 — a failed OAuth revocation on Pragma leaves an event that says `success`, and the stderr line that told it is gone.

## Non-blocking findings

- None.

## Notes

- A02 and A03 share a place. Only pragma calls `accountHandling.handler` (oauth-request.adapter.ts:54 and :67). The other apps call `accountHandling.api.*`, whose errors reach the app's own handler.
- For A02, better-call skips its line when `onError` returns a `Response` or throws (router.mjs:85 to :92, read, not tried).
- For A03, recording the logged texts as they are would put the parameters in the event, because `error.message` of a failed query carries them.
- Pragma's failed registration sends no exception to Sentry, since Better Auth answers the 500 itself. I did not check whether it ever did. Is the wide event meant to be enough there?
- No concurrent test covers the create path of a bar or a practice (E02, E04). They pass because the claim is the one the change path proves.

## Verdict: FAIL
