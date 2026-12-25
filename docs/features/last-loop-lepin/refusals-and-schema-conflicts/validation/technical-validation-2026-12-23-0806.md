# Technical validation — A typo and a deploy no longer reach Sentry as crashes

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1, passed as `none`)
- Branch: claude/pensive-gates-gch1fz
- Base: fcf17e6a90e5a7fd7152f3f465e5642bff7a25d1
- Run at: 2026-12-23T08:20:00Z
- Round: 1
- Reviewed: cb1281bda03c73cdc4428373485a3a8d28f73524
- Touched workspaces: @borso-app/last-loop-lepin

The branch carries several features. This report covers the files under `apps/last-loop-lepin`, which come from `a16f9f048` (this feature), `2524bc084` (jsdom only where a test asks for it) and `6fd6f433e` (dependency bumps). The base is the `main` last merged in, so the diff carries nothing from that merge.

0 use cases routed to /visual-validation; out of scope for this report. No site source file changed, only site tests.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 1 | A read that meets `OC001` is tried again and answers | packages/shared/persistence/database/conflict-abort.core.ts:7, apps/last-loop-lepin/api/src/database/client.ts:12,55 | The retry was already on main (`0ef753e6d`, 2026-11-29), before the event of 2026-12-16. The branch adds `const FEWER_CONNECTIONS_THAN_ATTEMPTS = CONFLICTED_WRITE_MAX_ATTEMPTS - 1;` and `max: FEWER_CONNECTIONS_THAN_ATTEMPTS`, so 5 attempts cannot all meet a different stale session of a 4-connection pool. That stale sessions caused the event is the commit's inference, see Notes | PASS |
| A02 | Behaviour 2 | An inverted edition is refused as a client error by creation | apps/last-loop-lepin/api/src/edition/edition.service.ts:72, edition.controller.ts:63 | `throw new EditionScheduleInvertedError('startsAt must precede endsAt')`, answered with `reason: EDITION_ENDS_BEFORE_START_REASON }, 400`. On main since `d4e5fea9c`, 2026-12-15 18:49 UTC, after the event of 13:26 UTC | PASS |
| A03 | Behaviour 2 | The same by update | edition.service.ts:184, edition.controller.ts:90 | `if (error instanceof EditionScheduleInvertedError)` then `400`. Also in `d4e5fea9c` | PASS |
| A04 | Behaviour 2 | Sentry receives nothing | apps/last-loop-lepin/api/src/helpers/observability/unhandled-error.middleware.ts:16 | `reportFailure(error)` runs only in `onError`, and the controller returns before the error reaches it | PASS |
| A05 | Behaviour 3 | The admin form shows the refusal in each locale | site/src/components/organisms/admin-errors.core.ts:79, EditionEditForm.tsx:183, CreateEditionForm.tsx:136, site/src/i18n/en.json:280, fr.json:280 | `return buildMessage('admin.setup.ends-before-start')`; `t(failure?.key ?? 'common.error-detail', failure?.parameters)`; "The end must come after the start…" and "La fin doit venir après le départ…" | PASS |
| A06 | Behaviour 4 | No other plain `Error` is thrown by a service on bad input from a request | `grep -rn "throw new Error"` over `api/src` and `domain` | Five plain throws are left outside `client.ts`: `waiver.service.ts:17` (constant version), `auth.service.ts:125` and `:212` (session lost, sign-in race), `notifications.service.ts:79` (key pair), `edition.repository.ts:23` (stored status). None depends on a malformed request | PASS |
| A07 | Behaviour 4, extended by the branch | An unknown edition, a malformed punch id, a repeated did-not-finish and an oversized loop are refused with 4xx | punch.controller.ts:47,59,75,115; punch.service.ts:213; punch.schema.ts (`z.int32()`); passage.schema.ts:53 | `if (error instanceof EditionNotFoundError) { return context.json({ error: error.message }, 404);`; `throw new PunchRejectedError('already-out')` | PASS |
| A08 | Behaviour 4, extended by the branch | The self-punch route refuses an unknown edition the way the admin punch route now does | apps/last-loop-lepin/api/src/punch/self-punch.controller.ts:27-37 | Failing case, probed: an organiser sends `POST /api/admin/runners` with `editionSlug: 'no-such'`, answered 201, then `POST /api/self-punches` for that runner. Answer 500, where `POST /api/admin/punches` with the same body answers 404. The catch has no `EditionNotFoundError` branch. Non-blocking: the error is a named one, so it is outside the letter of behaviour 4, and it needs a runner created under an edition that does not exist | FAIL (non-blocking) |
| A09 | Behaviour 4, extended by the branch | A date the column cannot hold is refused as a client error | edition.schema.ts (`startsAt`), punch.schema.ts (`correctPunchInputSchema`) | Failing cases, probed: `POST /api/admin/editions` with `startsAt: '0000-05-15T05:00:00Z'` answers 500, and `PUT /api/admin/punches/<existing id>` with `finishedAt: '0000-09-19T06:33:00Z'` answers 500. `displayName: 'a\u0000b'` on an edition answers 500 too. Non-blocking: the database raises these, not a service, so they are outside the letter of behaviour 4 | FAIL (non-blocking) |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 26 changed `.ts` and `.tsx` files of the app | exit 0, no output | PASS |
| B02 | No `any`, no type assertion | `grep -nP '\bany\b'` and a read of the diff | Two matches, both prose (`punch.controller.ts:28`, `push-subscription.adapter.test.ts:98`). The diff adds no assertion | PASS |
| B03 | Standards checklist | `client.ts`, `passage.schema.ts`, `punch.controller.ts`, `punch.core.ts`, `punch.repository.ts`, `punch.schema.ts`, `punch.service.ts` and `punch/INVARIANTS.md` read in full | No finding. The new invariant is true and its test asserts it. `didInsertManualDidNotFinish` matches the blueprint it names | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:core --changed fcf17e6a90e5a7fd7152f3f465e5642bff7a25d1 --coverage --reporter=verbose` | 0. 16 files, 90 tests, among them `punch.schema.test.ts` and `passage.schema.test.ts`. Coverage 100% | PASS |
| C02 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:e2e --changed fcf17e6a90e5a7fd7152f3f465e5642bff7a25d1 --reporter=verbose` | 0. 32 files, 347 tests, among them `client.test.ts`, `punch.controller.test.ts`, `punch.service.test.ts` and `edition.controller.test.ts` | PASS |
| C03 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin exec vitest run --project core`, because the lockfile moved | 0. 138 files, 1693 tests | PASS |
| C04 | @borso-app/last-loop-lepin | `scripts/mutate-changed.sh fcf17e6a90e5a7fd7152f3f465e5642bff7a25d1 apps/last-loop-lepin` | 1. Score 99.25, one survivor of 133, seen again in a second run on that file alone. `site/src/components/organisms/end-following-start.hook.ts:14`, `if (anchor === null) setAnchor(current)` becomes `if (true) setAnchor(current)`. The hook did not change. Its test file did, by the `@vitest-environment jsdom` line of `2524bc084`, so the script grades it. Killing case, checked: in "never pushes an end typed by hand before the start", type the year `2028` in Start instead of the day `22`. The code keeps the end at `20/05/2027 00:00` and the mutant moves it to `20/05/4035 00:00` | FAIL (blocking) |
| C05 | @borso-app/last-loop-lepin | every `*.utils.ts` has a sibling test | none missing under `api/src`, `domain` and `site/src` | PASS |
| C06 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run typecheck` | no error printed | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 1: a read that meets `OC001` is tried again and answers | `it('answers on its second run instead of failing the request')` at api/src/database/client.test.ts, `expect(rows[0]).toEqual({ answer: 1 })` | PASS |
| D02 | 1: it answers even when every session of the pool is stale | `it('answers a read before its attempts run out')` at client.test.ts:132, `expect(await pool.unsafe(READ_STALE_SESSION_PROBE)).toEqual([{ answer: 1 }])`. With `max` set back to 10 this test and its transaction twin both fail with `OC001` | PASS |
| D03 | 2: refused by creation | `it('answers 400 ends-before-start, never 500, when an edition would end before it starts')` at api/src/edition/edition.controller.test.ts:133, `expect(created.status).toBe(400)` | PASS |
| D04 | 2: refused by update | same test, line 162, `expect(reasonEnvelopeSchema.parse(await replaced.json()).reason).toBe('ends-before-start')` | PASS |
| D05 | 2: a start equal to its end does not precede it | domain/edition-limits.core.test.ts:32, `expect(isEditionScheduleOrdered(start, start)).toBe(false)`. The route answered 400 to it in a probe | PASS |
| D06 | 2: Sentry receives nothing | **structural:** unhandled-error.middleware.ts:16 is the only report on the request path and a caught refusal never reaches it. The 400 asserted by D03 and D04 proves the catch, since a reported error answers 500 | PASS |
| D07 | 3: the form names the refusal | `it('names an edition that would end before it starts')` at site/src/components/organisms/admin-errors.core.test.ts:36, `.toBe('admin.setup.ends-before-start')` | PASS |
| D08 | 3: in each locale | `it('finds the shipped catalogues in parity')` at site/src/i18n/i18n-parity.core.test.ts:79, and line 106 `expect(listIdenticalValueKeys(english, french)).toEqual(KEYS_IDENTICAL_IN_BOTH_LANGUAGES)`, which fails on an untranslated copy | PASS |
| D09 | 4: an edition that does not exist | `it('answers 404, never 500, when a punch or a catch-up names an edition that does not exist')` at api/src/punch/punch.controller.test.ts:152, `expect([punched.status, caughtUp.status]).toEqual([404, 404])` | PASS |
| D10 | 4: a malformed punch id | punch.controller.test.ts:159, `expect([corrected.status, voided.status]).toEqual([400, 400])` | PASS |
| D11 | 4: a runner already out | punch.controller.test.ts:167, `expect(await again.json()).toEqual({ error: 'already-out' })` | PASS |
| D12 | 4: a loop the column cannot hold | `it('refuses a loop the integer column cannot hold')` at punch.schema.test.ts:133 and passage.schema.test.ts:35, `2_147_483_648` parsed to `success` false | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `recordManualDidNotFinish` → `didInsertManualDidNotFinish` (punch.service.ts:213) | Check-then-write | Held by the primary key of `manual_dnfs` on edition and runner, claimed by `.onConflictDoNothing().returning(…)`. Concurrent test at punch.service.test.ts:240, `expect(await listManualDidNotFinishes('lepin-2026')).toHaveLength(1)`. Two HTTP requests at once answered 201 and 400 `already-out` in a probe | PASS |
| E02 | `registerPunch`, `registerSelfPunch` and `catchupPunch` → `didClaimLoop` (punch.service.ts:87) | Check-then-write | Not changed by the branch. Held by the primary key of `loop_punch_claims`. Concurrent tests at punch.service.test.ts:127 and :146 | PASS |
| E03 | `correctPunch` (punch.service.ts:187) and `voidPunch` (:199) | Check-then-write | Only the id validation changed. The read decides the 404 alone, no rule about other rows depends on it. The void marks the punch and releases its claim in one transaction | PASS |
| E04 | `recordAdminPassage` → `didInsertPassage` | Check-then-write | Only the input bound changed. Held by the primary key of `station_passages`. Concurrent test at passage.controller.test.ts:126 | PASS |
| E05 | `cachedDatabase` and `cachedClient` (client.ts:29-30) | Per-process state | A connection pool per Lambda instance, which holds no rule of the application. The bound of 4 compares one instance's sessions with one instance's attempts, so per instance is the right scope | PASS |

## Blocking findings

- C04 — a mutant survives at `end-following-start.hook.ts:14`, so the mutation gate exits 1. A test that types a four-digit year in Start while End was typed by hand before it kills the mutant.

## Non-blocking findings

- A08 — `POST /api/self-punches` answers 500 for a runner created under an edition that does not exist, where the admin route answers 404.
- A09 — a year `0000` in `startsAt` or `finishedAt`, and a null character in an edition's name, still answer 500 and are reported.

## Notes

- Does `BORSOFR-16` come from stale sessions that each fail once? The local test simulates that with a function that refuses each session once. Nothing in the diff or the spec shows Aurora DSQL doing it, so the next deploy with a migration is the first real evidence.
- `6fd6f433e` moves the shared lockfile. This report ran the core suite of last-loop-lepin only, since the spec puts the other apps out of scope. Did the reports of the other features run theirs?
- The blueprint `test-node-adapter` (`api/src/media/media.adapter.test.ts:6`) still says "rather than the default browser-like environment". Since `2524bc084` the `core` project runs in Node by default. Should its text follow?
- The spec names only plain `Error`s thrown by services. The branch also refuses unknown editions, malformed ids, repeated did-not-finish entries and oversized loops, which the spec does not name.

## Verdict: FAIL
