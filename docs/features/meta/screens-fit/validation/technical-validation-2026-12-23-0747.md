# Technical validation — One wide event per unit of work, and gates for the two product invariants

- Spec: [`docs/standards/04-backend-architecture.md`](../../../../standards/04-backend-architecture.md) (*One wide event per unit of work*), [`docs/standards/12-linting-and-gates.md`](../../../../standards/12-linting-and-gates.md), and the *Logging invariant* and *Product invariants* lines of `CLAUDE.md`
- Plan: none, by the brief
- Branch: `claude/serene-ptolemy-trx06m`
- Base: 95a0b8cc788213457d6e43ba4cf61ee678ee83bc
- Run at: 2026-12-23T08:30:00Z
- Round: 2
- Reviewed: 05c4f8df1620ff7bdda3ca8597c278b548485712
- Touched workspaces: `@borso-app/{archipel,banana-rush,borsouvertures,last-loop-lepin,pragma,skull-king,talos}`, `@borso/infra`, and the root tooling (`lint-rules/`, `scripts/`, `.husky/`)

This report reads `git diff 623cd3236b545bcb148af5a61c15ebd1d389852a..HEAD`, limited to `infra/`, `packages/`, `lint-rules/`, `scripts/`, `.husky/`, `docs/standards/`, `CLAUDE.md`, `apps/*/api` and `apps/*/domain`, plus the test helpers those tests import. `packages/` and `CLAUDE.md` did not change. The sites have reports of their own.

No commit message after `623cd3236` dismisses a round-1 finding.

The diff also carries new scope, the page titles of the talos API (`73bda887f`, `f1aca44ed`, `6fb578844`). Its contract is [the talos spec](../../../talos/screens-fit/spec/spec.md), and [the talos report of 06:45](../../../talos/screens-fit/validation/technical-validation-2026-12-23-0645.md) graded it up to `f1aca44ed` with a PASS. This report walks what came after that commit, and the write paths of the whole change under E.

0 use cases of this scope routed to `/visual-validation`. "Probe" means a temporary test or edit, run and then removed.

## Round-1 findings

Every finding was fixed in `05c4f8df1`.

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A07, refusal reasons of last-loop-lepin | apps/last-loop-lepin/api/src/punch/punch.controller.ts:63,74 answer `{ error: 'punch-not-found' }`. The reason must match `/^[a-z]+(?:[-_][a-z]+)*$/u` (wide-event.core.ts:145), and a Zod refusal reads `invalid-input` (:144). Probe of `selectRefusalReason`: `c0ffee00-…` and `10ffee00-…` give no reason, the `{ issues }` body gives `invalid-input`. Test at apps/last-loop-lepin/api/src/app.test.ts:172: `expect.objectContaining({ outcome: 'refused', 'refusal.reason': reason })` | PASS |
| R02 | A08, migrations applied to a clone | infra/cdk/src/internal/migration-runner/index.ts:231 `return [...namesAppliedBeforeCopy, ...namesAppliedAfterCopy];` | PASS |
| R03 | A09, B03, infra error messages | infra/cdk/src/internal/wide-event/wide-event.utils.ts keeps `error.type`, `error.code` and the frames matching `framePattern` (:22). Probe with `invalid input syntax for type integer: "ada@example.test"`: the address is in no field | PASS |
| R04 | A10, statement parameters shaped like a frame | wide-event.core.ts:76 of each app cuts the header at the end of the message, then keeps whole frames only. Probe with the round-1 text and with `at ada (/home/ada@example.test:1:1)`: neither is in a field. The seven copies are the same code apart from the service name and the parent request id of pragma (`diff`) | PASS |
| R05 | A11, client strings | apps/pragma/api/src/oauth/oauth.service.ts:157 `nameGrantType(params.form.grant_type)`; apps/last-loop-lepin/api/src/registration/waiver.service.ts:35 logs `waiver.version` after the version is found. Tests: oauth.controller.test.ts:658 and registration.controller.test.ts:281 `expect(written).not.toContain('camille@example.test')` | PASS |
| R06 | A12, names repeated by a replay | registration-facts.service.ts:218 adds `registration.changed` after the transaction. Probe: adding it back inside turns registration-facts.service.test.ts:37 red | PASS |
| R07 | A13, recovery points not measured | backup-vault.client.ts:48 sends each page through `measureOutboundCall('backup_vault', …)`. Test at backup-vault.client.test.ts:17: `'backup_vault.calls': 2` | PASS |
| R08 | A17, archipel catalogues | scripts/pr/check-copy-length.ts:11 `':(glob)apps/*/site/src/i18n/**/*.json'`, and `(.+/)?` in the pattern of .husky/pre-commit. Tests at check-copy-length.test.ts:65,77 run the script on a staged and on a committed nested catalogue: `expect(check.status).toBe(1)` | PASS |
| R09 | A18, scroll rule | lint-rules/no-vertical-scroll-container.js. Probe: `overflow-y-[auto]`, `[overflow-y:auto]`, `!overflow-y-auto`, `overflow-y-auto!` and `style={{ overflowY: 'auto' }}` are all reported | PASS |
| R10 | A19, silent slices | lint-rules/wide-event-coverage.js:154 `doesWork`. Probe: the arrow constant and the export list are reported. The router constant is an invalid case of api-slice-adds-wide-event-fields.test.js | PASS |
| R11 | A20, entry points | lint-rules/wide-event-coverage.js:183 `isRecordedOnEveryPath`. Probe: the half-covered handler, the export list and the late mount after `.get` are reported. What is left is B03 | PASS |
| R12 | C07, intermittent test | Two races fixed: former-place.service.ts:35 replays the claim when the held place was deleted, and registration.service.ts:74 reads again when the place moved. shotgun-claim.service.test.ts:650 passed 30 runs of 30 alone, and the whole file passed 5 of 5, where round 1 saw 1 failure in 12 and 1 in 3. Two new tests force each race (:680, :721), and each turns red without its fix (probe) | PASS |
| R13 | D09, event of the sweep | apps/last-loop-lepin/api/src/main.test.ts:29: `'scheduled.job': 'registration-sweep', outcome: 'success'` | PASS |
| R14 | D11, test of a cloned schema | infra/cdk/test/unit/migration-runner-clone.test.ts:122: `'migration.applied': ['0001_init.sql', '0002_family.sql', '0003_branch.sql']` | PASS |
| R15 | E02, two last bids at once | apps/banana-rush/api/src/games/games.controller.test.ts:134: `expect(others).toEqual([])` and `nextRoundOpenedAt` equal to `resolvedAt`. Probe: removing `if (claimed.length === 0) return false;` turns it red | PASS |

## A. Correctness vs spec

Only the claims the fix added or changed.

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 04, "A refusal that gives none reads `unexplained`" | Requests and socket messages both | wide-event.core.ts:177 of each app | `return isUnexplained ? { [REFUSAL_REASON_FIELD]: UNEXPLAINED_REFUSAL } : {};` | PASS |
| A02 | 04, "The error keeps its class, its code and its stack frames, never its message" | No field carries an error message | the seven API apps and `infra/cdk/src` | `grep` for `error.message` and `failure_message` in event fields finds none. The four pragma and last-loop-lepin fields that held one now hold `listKnownTexts(failure.code)` and `listKnownTexts(failure.stack)` | PASS |
| A03 | 04, "what was decided" | A failed migration names its file | infra/cdk/src/internal/migration-runner/index.ts:300 | `addWideEventFields({ 'migration.failed': readFailedMigration(error) });` | PASS |
| A04 | 04, "enumerated words" | The reader's refusals no longer quote the query | infra/cdk/src/internal/agent-reader/index.ts | `addWideEventFields({ outcome: 'refused', 'refusal.reason': refusal.code });` | PASS |
| A05 | Changed error texts of last-loop-lepin | No screen read the old ones | apps/last-loop-lepin/site/src/components/organisms/admin-errors.core.ts, self-punch.core.ts | The site matches on the status, on `reason` and on codes that did not change. `grep` for the old texts finds only test data | PASS |
| A06 | Logging invariant, talos | A failed title read leaves its cause | apps/talos/api/src/memory/page-titles.service.ts:30 | `await reportUnhandledError(error);` beside `'memory.is_titles_read_failed': true` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` over the 143 changed code files of this scope | exit 0, no output | PASS |
| B02 | No type assertion, no `any` | grep over the same files | the `any` hits shown are prose, `expect.any` and `'any-account'`; type-aware lint is clean. `tsc --noEmit` exits 0 in last-loop-lepin, pragma, talos, banana-rush and infra/cdk | PASS |
| B03 | 04, *Enforced by*: rejects an `app.ts` that mounts `recordWideEvents` after its first route, and a silent file "that exports a function" | probed | `const ROUTE_METHODS = new Set(['get', 'post', …, 'mount'])` at lint-rules/wide-event-coverage.js:29 leaves out `on`. Accepted: `new Hono().on('GET', '/api/x', h).use('*', recordWideEvents)`, whose route is silent, and `export const removeSong = make();` in a service, where `make` returns the function. No `app.ts` uses `.on` today. Introduced: this branch; Fix size: one line for `on` | FAIL (non-blocking) |
| B04 | 04, new sentence: "A text the client typed stays out until it matched a known value" | probed | `addWideEventFields({ 'edition.slug': editionSlug });` at apps/last-loop-lepin/api/src/registration/waiver.service.ts:29, before any edition is looked up. `POST /api/me/waiver` with `editionSlug: 'ada-lovelace'` answers 404 and its event carries `"edition.slug":"ada-lovelace"`. The schema admits lowercase letters, digits and dashes only, so an email cannot pass but a name can. runner.service.ts:63 also logs the slug of its input, before the insert (read, not run). Introduced: this branch; Fix size: one line each | FAIL (non-blocking) |
| B05 | Standards checklist: rules in an `INVARIANTS.md` are true, and the named test asserts them | read the three changed files | banana-rush *Round* is held by the test of R15. The talos rules on drafts, todos, failed title reads and launch order name tests that assert them (E02, E03, page-titles.service.test.ts:377 and :397). The todo rule now says it holds for the app's own writes, which was B03 of the talos report | PASS |
| B06 | Standards checklist, other `reviewer` bullets | changed API, infra and tooling files | No other finding | PASS |

## C. Tests pass

`<reviewed>` is 623cd3236b545bcb148af5a61c15ebd1d389852a. Every run had `--reporter=verbose --maxWorkers=2`, apart from the mutation run. No lockfile or catalog changed, and no merge commit sits in the range.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | archipel, banana-rush, borsouvertures, last-loop-lepin, pragma, skull-king, talos | `pnpm --filter @borso-app/<app> exec vitest run --project core --changed <reviewed> --coverage` | 0 for all seven: 500, 99, 303, 399, 1012, 108 and 888 tests | PASS |
| C02 | the same seven | `pnpm --filter @borso-app/<app> run test:e2e --changed <reviewed>` | 0 for all seven. last-loop-lepin: 366 of 366 | PASS |
| C03 | `@borso/infra` | `pnpm --filter @borso/infra exec vitest run --changed <reviewed>` | 0: 203 tests | PASS |
| C04 | root tooling | `pnpm exec vitest run --changed <reviewed>` | 0: 155 tests, the three lint rules and check-copy-length included | PASS |
| C05 | copy-length script, spawned by path | `pnpm exec vitest run scripts/pr/check-copy-length.test.ts` | 0: 8 tests | PASS |
| C06 | gated files | `scripts/mutate-changed.sh <reviewed> apps/<app>/api … apps/talos/domain infra/cdk scripts packages` | 0: `every mutation run passed (8 run(s))`, each at 100 | PASS |

## D. Test coverage of spec

The round-1 gaps are under R13 to R15.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | A refusal with no reason, a malformed body included | *calls a refusal whose answer gives no reason unexplained, a malformed body included*, wide-event.middleware.test.ts of each app: `'refusal.reason': 'unexplained'` | PASS |
| D02 | A reason that is an id or a sentence is not taken | *answers nothing for %s, an id or a sentence rather than an enumerated word*, wide-event.core.test.ts of each app: `.toBeUndefined()` over nine texts | PASS |
| D03 | An error message leaves no trace, in the apps | *keeps the frames of the code and nothing of %s*, apps/talos/api/src/helpers/observability/wide-event.core.test.ts:298: `stack: REPOSITORY_FRAMES` | PASS |
| D04 | The same, in infra | *keeps nothing of a message that quotes a value: %s*, infra/cdk/src/internal/wide-event/wide-event.utils.test.ts:45: `toMatchObject({ 'error.stack': frames })` | PASS |
| D05 | A failed migration names its file, statement or index build | *names the migration whose statement failed* and *names the migration whose index build failed*, infra/cdk/test/unit/migration-runner.test.ts:682,697: `'migration.failed': '0005_unique_track.sql'` | PASS |
| D06 | A reader refusal is one enumerated word | infra/cdk/test/unit/agent-reader-handler.test.ts: `'refusal.reason': 'query-starts-with-another-keyword'` and `not.toContain('lovelace')` | PASS |
| D07 | A refused realtime ticket says why | apps/pragma/api/src/realtime/realtime.controller.test.ts:194: `'refusal.reason': 'bad-signature'` | PASS |
| D08 | A failed title read is reported | *leaves %s %s answered without titles, and the event says so*, page-titles.service.test.ts:377: `expect(reportUnhandledError).toHaveBeenCalledWith(new Error('connection lost'))` | PASS |
| D09 | Ticking a todo claims nothing | *ticks one of two same todos, and takes no claim on the list for it*, todos.controller.test.ts:194: `not.toContain('todos.claimed_at.personal')` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `claimShotgunRequest` and `takeEndedPlaceWithin` (last-loop-lepin, shotgun-claim.service.ts, former-place.service.ts) | Check-then-write | Held by the conditional move of the participant claim: `refuseOnRace(await didMoveParticipantClaim(…))`. A place deleted between the two reads now throws `PlaceRaceError`, whose code `40001` replays the transaction. Concurrent tests at shotgun-claim.service.test.ts:650 and :680 | PASS |
| E02 | `addTodoOperation`, `updateTodoOperation` (talos, memory-record-operations.service.ts) | Check-then-write | Held by the primary key of `memory_state`: both writes upsert the row `todos.claimed_at.<list>` (:108) before they read the list. Concurrent tests at todos.controller.test.ts:149, :169 and :214: statuses `[201, 409]` or `[200, 409]`, one row stored | PASS |
| E03 | `changeDraftStatusOperation` (talos, memory-draft-operations.service.ts:65) | Check-then-write | `operation.expectedStatus !== before.status` is read under `findDraftForUpdate` on the row the same transaction writes. Concurrent test at drafts.controller.test.ts:65: `[200, 409]` and one event | PASS |
| E04 | `settleRequestInOneTransaction` (last-loop-lepin, registration-facts.service.ts) | Check-then-write | The write did not change. Only the field moved out of the transaction | PASS |
| E05 | `didCommitRound` (banana-rush) | Check-then-write | Held by the primary key of `round_result`; concurrent test under R15 | PASS |
| E06 | Module state added by the diff | Per-process state | `grep -E '^\+(let \|const x = new (Map\|Set))'` over the diff finds one, a constant of a test file | PASS |

## Blocking findings

- None.

## Non-blocking findings

- B03 — the two wide-event lint rules miss a route added with `.on` before the mount, and a function built by a factory.
- B04 — `edition.slug` is logged as the client typed it, against the sentence this fix added to standard 04.

## Notes

- The commit message of `05c4f8df1` says no message with personal data reaches the logs. The events hold to that. A scheduled run, a custom resource and the agent reader rethrow the error, though, and the Lambda runtime is known to log the message of an error a handler throws. A read of `SELECT 'ada@example.test'::int` would then put the address in the log group beside the clean event. This is inferred, because nothing here runs the Lambda runtime. Is that line meant to stay?
- The same message says a failed migration names its statement. The event carries the file and the code. The statement is only in the error the runner throws. Is that enough to read a failure from the event alone?
- `no-vertical-scroll-container` accepts a style object held in a constant, and its test lists that case as valid on purpose.

## Verdict: PASS
