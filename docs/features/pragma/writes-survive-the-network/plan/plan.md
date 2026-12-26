# Plan: what a member enters in pragma survives the network

Walks [the spec](../spec/spec.md). The decision is [ADR-2026-12-23T0102](../../../../adr/2026-12-23T0102-pragma-writes-leave-through-a-durable-outbox.md).

## Contract between the site and the API

- Header `Idempotency-Key: <uuid>`, declared in `apps/pragma/domain/request-headers.core.ts`.
- `apps/pragma/domain/kept-write.core.ts` exports `isKeptWrite(method: string, path: string): boolean` and the typed list of exceptions, each with a reason. Both sides import it. The API slice owns the file. The site slice may hold a stand-in until the merge.
- Every create accepts an optional `id` (UUID) that becomes the identifier of the row.
- A change that needs two requests today becomes one. Known case: `useRestoreSetlistEntry` posts an entry then reorders, so the POST takes the `index`.

## API slice

Owns `apps/pragma/api`, `apps/pragma/domain`, `apps/pragma/cdk` and the migrations. Behaviours 4, 5, 6, 9 and 10 on the server side.

| Where | What | Risk and its detection |
| --- | --- | --- |
| Middleware in front of the slices | Claims the key before the handler, stores the answer after | Two simultaneous sends both apply. An end-to-end test sends both at once. DSQL shows the race as a 40001: `packages/shared/persistence/database/conflict-abort.ts`, and `didClaimChangeBatch` in talos |
| Same | Serves a stored answer to the same member, or the same visitor on a public route, for the same fingerprint | A key bypasses the session gate. A test replays it signed out and as another member |
| Same | A claim without an answer, left by a Lambda that died | A change is lost or applied twice. A test leaves such a claim, and the residual case is written in the folder's `INVARIANTS.md` |
| Same | A 429 or a 5xx is not an answer | A transient failure is replayed for ever. A test fails once then sends again |
| Same | This slice does not change a request without the header | MCP and tabs opened before the deploy break. The existing suites hold it |
| Create routes | Insert with the given `id`, and answer the existing row on conflict | A private row of another member is revealed. A test tries it |
| `kept-write.core.ts` | Exceptions: a body that holds a secret, or a request that needs the network at that moment | A route in neither group. A test walks the mounted routes, as `stale-scope-coverage.test.ts` does |
| Realtime announcements | A replay announces nothing | A test counts the announcements |
| Migration and daily job | `idempotent_write`, one DDL per statement, no foreign key, cleaned after 30 days | `migrations.audit.test.ts` |

The added cost is measured as a count of statements per write.

## Site slice

Owns `apps/pragma/site`. Behaviours 1 to 4, 6 to 9, 11 and 12.

| Where | What | Risk and its detection |
| --- | --- | --- |
| `fetchWatchingSessionEnd` in `api.client.ts` | The one door to the outbox | A call goes around it. Search for them |
| Outbox, shaped like `take-queue.{store,core,adapter,setup}.ts` | Stores, sends, resends, one lane per API root | Takes change behaviour. Their tests hold it |
| Mutation defaults in `query-client.setup.ts` | A mutation runs at once, offline and scoped alike | It waits in memory and never reaches the disk. `canStart` in query-core's `retryer.ts` and `canRun` in `mutationCache.ts` decide it. A test closes the app with three writes of one scope waiting |
| Callers that await `mutateAsync` | Usable with no network, no form stuck, no lost navigation | `grep -rn "mutateAsync(" site/src` lists them, each is read |
| Reads while changes wait | No old server value painted over a waiting change, after a restart included | `live-invalidation.setup.ts` already holds invalidations during a write: reuse it |
| Session end | Changes wait for the same member | `onSessionEnded` clears band data. A test signs out, signs in as another, then as the first |
| No IndexedDB, or full | The write leaves without being stored first, and Sentry hears it | A test with a storage that refuses |
| Several tabs | No change out of order | Web Locks where they exist, and the key makes a double send harmless |
| `OfflineBanner` and the existing notice | Count of waiting changes, refusals | Texts of 80 characters at most, no new scroll area, 375 px |
| `read-batch.adapter.ts` | A dropped read starts again when the network returns | The screen stays on an error |
| `error-reporting.adapter.ts` | Behaviour 12 | A body or an identifier leaks. A test reads the report |

`borso/optimistic-mutation-declares-scope` stays satisfied. If it stands against the right design, the report names the exact edit of the rule.

## Gates

- pragma typecheck, `oxlint --type-aware`, the affected core tests, the affected back-end tests.
- The three cases of the spec's *Evidence*, run again with the real hooks.
- Behaviour 3 in a real browser: offline, edit, reload, online.
- `/technical-validation` and `/visual-validation`, run by the main session.

## What the reviews of 2026-12-23-1856 change

Each line names a cause and the direction that removes it. The reports hold the failing cases.

1. `noteFailureSaid` marks a failure as said for good and erases the kept refusal. A claim holds only while its sentence is mounted, and never deletes the change. A failure that keeps nothing, such as a wrong password, is not said again once its form said it, and shows no secret. A read whose sentence leaves while it is still in error is said by the notice. The two tests that expect silence for good are rewritten to the spec.
2. A refused change in the notice carries its reason when the code of the server is known, so the song page needs no sentence of its own for an edit whose form is closed.
3. `typed-texts.core.ts` is a list kept by hand, and it drifted. It is replaced by a rule that cannot: every text of the body except the identifiers, closed choices and secrets, or the fields of the shared request schemas, with a test that fails when a schema gains a text that is neither shown nor hidden with a reason.
4. `outbox-rows.core.ts` knows a `PUT` by its path and field names. One rule reads what identifies the row in the body too, tested over every route that names its row there. The body is read only when the path names no row, so a corrected choice still counts as the same change.
5. Leaving a field and closing the sheet send the same value twice. One edit is one change.
6. The focus leaves the sheet after a refused save. The shared component keeps it.
7. A result computed from a read that failed is not shown as whole. `one-missing-read.test.tsx` catches a page that drops a warning the whole page gives.
8. `01-naming.md` and `06-data-fetching.md` agree on `findRow`.
9. A sentence said inside a sheet is on the screen when it appears, never under the visible part.
10. Every form whose refusal is a sentence of its own, such as improvement, lane rename and deleted inspiration, keeps the refused change and its words like any other. No form has a path of its own.
11. A song removed by another member does not close the sheet over a note that was not saved, and the note is not lost.
12. A save forgets only the text it sent. What is typed while it is on its way stays, the sheet does not close under the member, and the text comes back at the next opening like any draft.
13. A row whose creation was refused is not said to "no longer exist". It never did.
