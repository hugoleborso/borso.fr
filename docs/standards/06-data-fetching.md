# 06. Data fetching

## Rule

Every call from a front end to its own back end goes through TanStack Query,
and every request and response type comes from the Hono client. A front end
never calls `fetch` against its own API, and it never declares a response type
by hand.

## Reason

A hand-written fetch helper re-declares the response shape, so the front end
and the back end hold two copies of the same contract and the copies drift. The
drift compiles, and it fails at runtime.

The Hono client removes the second copy. You export the router type from the
API entry point, the front end reads it, and a renamed field on the back end
becomes a TypeScript error in the component that reads it.

That type describes the API of the same commit and is erased at run time. A page
left open through a deploy, a copy kept by a service worker and a site deployed
before its API all read the answer of another version. So the build writes the
shape of every answer into the bundle, and the client refuses an answer that has
another one ([ADR-2026-12-31T2107](../adr/2026-12-31T2107-the-site-checks-every-answer-against-the-shape-its-build-read.md)).

TanStack Query removes the second problem, which is that hand-rolled fetching
in React means writing loading state, error state, caching, deduplication, and
refetching over and over, and getting one of the five wrong each time.

## Wiring the Hono client

The API exports the type of its router:

```ts
// api/src/app.ts
const apiRouter = app
  .route('/api/runners', runnerController)
  .route('/api/punches', punchController);

export type AppRouter = typeof apiRouter;
```

The front end builds one client from the type:

```ts
// site/src/lib/api.ts
import { createApiClient } from '@borso/shared/http/api-client';
import { offerReload } from '@borso/shared/http/reload-offer';
import i18next from 'i18next';
import type { AppRouter } from '../../../api/src/app';

export const api = createApiClient<AppRouter>(API_BASE === '' ? '/' : API_BASE, {
  init: { credentials: 'include' },
  tellNewVersion: offerReload(() => i18next.t('common.new-version')),
});
```

Then every call is typed on both ends:

```ts
const response = await api.api.runners[':runnerId'].$get({
  param: { runnerId },
});
```

`vite.config.ts` lists `readAnswerShapes(import.meta.dirname)` of
`@borso/shared/build/answer-shapes` in its plugins. It reads the router type through
the TypeScript compiler at each build. A production site built without it refuses to
start. `vite dev` and the tests check nothing, because their site and API are of one
commit.

A read answered in another shape is asked once more past the HTTP cache. If it is
still foreign, `response.json()` throws `AnswerOfAnotherVersionError`, which reaches
Sentry and the failure state the query already has. A write is never sent twice. A
field the site does not know is accepted. A value the site does not know is refused
wherever the API declares a closed list, such as `'lead' | 'booked'`, so a page left
open loses that read until it reloads. `tellNewVersion` offers that reload, because
asking again compares with the same old shapes. `offerReload` draws a strip at the top
once no field is being typed in, and takes its height out of every `svh`, `dvh` and
top inset of the page. A layout that then lacks room tightens with the `with-offer:`
variant of `@borso/shared/styles/pinned`.

The API base URL matters, because the front end and the API sit on different
origins in preview and in production. A relative `/api/...` string reaches the
static site distribution, which has no `/api` behaviour, so the request falls
through to the single page application and returns the 404 page. Always build
URLs through the client.

## Query modules

Query keys and hooks live in one module per domain, under
`site/src/lib/queries/<domain>.ts`, so that no caller invents a key.

```ts
export const runnerQueryKeys = {
  all: ['runners'] as const,
  detail: (runnerId: string) => ['runners', runnerId] as const,
};

export function useRunner(runnerId: string) {
  return useQuery({
    queryKey: runnerQueryKeys.detail(runnerId),
    queryFn: async () => {
      const response = await api.api.runners[':runnerId'].$get({
        param: { runnerId },
      });
      return response.json();
    },
  });
}
```

Reads use `useQuery`, and writes use `useMutation`. The data of the band in
pragma follows the next section instead.

## pragma holds the band on the phone

A read of the band goes through a TanStack DB collection, and a change of it
leaves through `@tanstack/offline-transactions`
([ADR-2026-12-25T1157](../adr/2026-12-25T1157-pragma-is-offline-first-through-tanstack-db.md)).
The library stores the changes, orders them, sends them again and draws them over
the rows. So no code of ours keeps a queue of writes, rolls one back or holds a
read behind one.

- A read follows `query-band-read`, over `useBandRead`. `domain/read-group.core.ts`
  places each read route in a collection or names it an exception with its reason.
- A change follows `query-band-change`. `changeBand` names the request, and the
  request table sends only the fields that changed, under the key of the library.
- A kept write that carries no key throws in `fetchWatchingSessionEnd`. A write that
  must not be kept is named in `domain/kept-write.core.ts` with its reason.
- `useQuery` and `useMutation` stay for those exceptions and for the public pages.
- A control of such an exception takes `needsNetwork` on `Button` or `IconButton`, which
  greys it with the offline icon while there is no network. A panel shows
  `OfflineStandIn` instead of its data. Its read is disabled over `useIsOnline`, so
  no failure notice repeats what the icon says.

A mutation is one of three shapes, and it says which by carrying the marker of
the blueprint it follows. Ask whether the client can name the row the server
will return.

| It can | Optimistic | `onMutate` writes the predicted state and `onError` restores the snapshot. Nothing refetches. `query-optimistic-mutation`. |
| Everything but the identifier | Optimistic insert | `onMutate` writes the row under an identifier the client generates and keeps it in the context, and `onSuccess` swaps that row for the one the response carries. Nothing refetches. `query-optimistic-insert`. |
| It cannot | Pessimistic | No `onMutate`. `onSuccess` writes what the response holds, then invalidates the affected key, and the header says why the optimistic path is refused. `query-pessimistic-mutation`. |
| No cached query holds the result | Uncached | A `mutationFn` and nothing else, with the header naming whatever does surface the write. `query-uncached-mutation`. |

`onError` puts back the list as it was before its own write, so alone it would
also take off the screen what the person changed since. Each `QueryClient` whose
app writes optimistically therefore passes `keepLaterChanges` of
`@borso/shared/query-cache/later-changes` to its `MutationCache`. When a later
change stands, it keeps the screen as it is and reads the list again once every
write has settled. Pragma wraps it in `limitRollback`.

Reach for pessimistic only when the server computes something, e.g., a parsed
file, a derived timestamp, a generated identifier. A status change, a delete
and a reorder are all fully determined by the request, so they are optimistic
and a spinner on one of them is a defect rather than a style.

A refusal can arrive after the panel that would show it has left the screen.
React Query drops the callbacks given to `mutate` once that panel unmounts, so
such a refusal is reported from the options of `useMutation`, as
`useDeleteEdition` does.

## A mutation that wrote the cache never refetches it

A mutation carrying `onMutate` has already written the state it predicted, so
refetching from that same mutation adds no data, and it can revert the user
interface: an immediate `GET` after a write may be served by a different Lambda
on a different DSQL connection that still sees the state from before the commit.
DSQL read after write consistency holds per connection and not across
connections.

An insert is not the exception it looks like. The one thing its client cannot
predict is the identifier, and the response carries it, so the insert settles
from its own answer through `query-optimistic-insert` rather than from a `GET`
that could take the new row straight back out of the list.

A *sibling* key is a different matter, and needs no exception: the rule below
expands both keys through the key factory, so refetching `editionKeys.current()`
beside an optimistic write of `editionKeys.list()` passes on its own.
`reportUnusedDisableDirectives` is on, so writing a disable there now fails for
the opposite reason.

A pick over rows the server holds, such as which edition of `last-loop-lepin`
is the current one, is never made in the browser. Another organiser may have
added or moved a row since the list was read, so a pick over that list is wrong
as soon as the list is old. The server picks, every write of an edition answers
with `currentEdition`, and the page shows that answer. No second cache entry is
derived from it, and nothing refetches it.

The three accounts are
[`docs/dantotsus/optimistic-reorder-reverted-by-stale-dsql-read.md`](../dantotsus/optimistic-reorder-reverted-by-stale-dsql-read.md),
[`docs/dantotsus/the-blueprint-that-mandated-the-refetch-that-undid-it.md`](../dantotsus/the-blueprint-that-mandated-the-refetch-that-undid-it.md)
and
[`docs/dantotsus/the-current-edition-the-browser-picked-from-an-old-list.md`](../dantotsus/the-current-edition-the-browser-picked-from-an-old-list.md).

## The one allowed direct fetch

Uploading a file to a presigned S3 URL uses `fetch` directly, because the
request goes to Amazon and not to our API, and the Hono client knows nothing
about it. The presign call itself still goes through the client and through
`useMutation`.

## A connection is held by the read it updates

A WebSocket stays open only while a mounted component reads the query its
messages update. `connectWhileRead` of `@borso/shared/realtime/connect-while-read`
is the one way to open one, and it takes no other condition.

```ts
// Don't, from main.tsx, a store or a component of App.tsx
if (isSignedIn && document.visibilityState === 'visible') new WebSocket(address);

// Do, from anywhere
connectWhileRead({ queryClient, updates: gameKeys.detail(code) }, (connect) => {
  const socket = connect(address);
  return () => socket.close();
});
```

The tabs of a browser share one session, so a public page looks signed in, and
Firefox for Android calls a page it never displayed visible. Ask for the ticket
of the connection inside the callback too, so that a page that needs no
connection asks for none.

`updates` names the data the messages change. A query every page reads, such as
the account the navigation bar shows, would hold the connection on every page,
so `pnpm screens` opens each screen and refuses a connection, or a read asked again
and again, on one its walk does not mark `isLive`. See [10](./10-testing.md), *Every screen fits*.

## A background exchange no component renders

borsouvertures pushes and pulls its review events in
`site/src/review/sync.adapter.ts`, over the same Hono client and outside
TanStack Query. No component renders that exchange, so no query key or cache
would hold it. The session read and the sign-in that start it still go through
TanStack Query, in `account.queries.ts`.

## Forms

A form uses `useForm` from `@borso/shared/form/form`, which wraps
`@tanstack/react-form`, so that field state, validation, dirty tracking,
submission, and arrays of fields all go through one
`useForm({ defaultValues, validators, onSubmit })` call. The site and the API
each keep their schema, and both read every limit from one constant in the
app's `domain/`. A test of the number would only write it a second time.

Six `useState` calls for six fields, with a hand-written submit handler, is
banned.

A button stays pressable whatever is typed, and pressing it names the first
refused field. The browser says which field to correct only when a form is
submitted, which a disabled button forbids. The library's `useForm` turns
`canSubmit` false on a refused value, so a button copied from its guide went
grey and said nothing. The shared one keeps `canSubmit` true, gives the
browser the reason from the validator, and ignores a second press while the
first is being sent. Disable the button only while the form is being sent, and
put any other condition in the form's validators.

The shared `useForm` finds the refused field by `form.Field`, or by the control
the person typed in when the form calls `form.setFieldValue`. When the field is
not on the screen, the pressed button says it. Mark a field that must hold a
value `required`. The browser accepts one space there, and the shared form
refuses it.

A button may stay disabled when its reason already stands on the screen, as
last-loop-lepin's `FormGapsNote` writes it. It then points at that line with
`aria-describedby`.

## Tables

A table, a grid, or a matrix uses `@tanstack/react-table` in its headless form,
so that sorting, filtering, and virtualisation come from the library. A
hand-rolled `<table>` with manual sort and filter state is banned.

## Reporting goes through one adapter

A reporting client, e.g. Sentry, is imported in exactly one module per
application, under `site/src/observability/`. A module that meets a failure
tells it, and imports nothing of the reporting. Start-up hands each told failure
to the adapter, in one call whose fields are all required, so a report left out
does not compile.

```ts
// apps/pragma/site/src/components/organisms/entry-note-save.hook.ts — do
tellEntryNoteUnsaved(setlistId);

// apps/pragma/site/src/observability/error-reporting.setup.ts — do
reportToldFailures({ entryNoteUnsaved: reportEntryNoteSaveFailed, /* every other field */ });

// a component — don't
import { reportEntryNoteSaveFailed } from '../../observability/error-reporting.adapter';
```

An import of the adapter ties each test that reaches the module to it: one line
of Pragma's adapter started 121 test files. See
[the dantotsu](../dantotsus/the-line-that-every-screen-test-imports.md).

The vocabulary is the reason. A breadcrumb carries a category, a level and a
message, and when each call site picks its own, two screens report the same
thing under two spellings and the dashboard cannot group them. The adapter
fixes those in one place and takes the event name as a closed union, so a name
that does not exist is a type error rather than an event nobody finds.

That module is named `<vendor>.adapter.ts`, so the folder and
[ADR-2026-08-15T0234](../adr/2026-08-15T0234-outbound-calls-live-in-adapter-files.md) agree rather
than compete. They are answering different questions: the folder is a *scope*,
and it is the narrower rule, because a reporting SDK is the one outbound
dependency whose call sites are the whole application rather than one bounded
context; the suffix is a *layer*, and the architecture map reads it off the path
to know that the edge to the vendor leaves from here. A reporting module that
kept a plain name would sit in the right folder and still land on the map with
no layer at all.

`apps/last-loop-lepin/site/src/observability/sentry.ts` is the one module that
predates the suffix and has not been renamed.

## A screen reads the send of what it shows

One tab sends for several subjects at once, and the API takes them in parallel.
The library's `isPending`, `error` and `variables` speak of the last send alone,
whatever it was about.

- Every site imports `useMutation` from `@borso/shared/query-cache/row-mutation`,
  and the linter refuses the one of the library. When the variables name a row,
  by any text or number they require, the type has no `isPending`. The component
  of the row asks for its own wait with `useIsSending(sends, { slug })`, and it
  reads every send of that hook in flight.
- `useIsSending` is a hook, so `react/rules-of-hooks` refuses it in a `some`, a
  `filter`, a view computed before the markup or a tap handler. No list can gather
  the waits of its rows into one value. A row drawn inside a `.map` is a component
  of its own, or is wrapped in `<WaitOfRow sends={sends} row={{ slug: row.slug }}>`.
- The row takes every field that names it, so what several rows share does not
  compile alone: a punch asks for `editionSlug` and `runnerSlug`. A field that may
  be empty names no row, and is left out. A whole object names it by its `id` or
  its `slug`: `useIsSending(sends, { runner: { slug } })`. A field that says what is
  sent, and not whom, is listed in `content`, such as a password. An `id`, a `slug`,
  a `path`, a field that ends in `Id` or `Slug` and a whole object cannot be listed
  there. With nothing left to name a row, the library's result comes back whole.
- A component that shows the sends of another reads them by their `mutationKey`,
  through `selectSendsOf`, as `sendsOfPunches` does.
- A form that sends once waits for itself, with
  `useSelector(form.store, (state) => state.isSubmitting)`, and its `onSubmit` awaits
  the send. A slug typed in a field changes during the send, so a wait asked for
  that slug frees the button and creates the record twice.
  `borso/wait-names-a-given-row` refuses a row read from a field or from a state of
  the same component. A sheet opened on a row is a component that receives it.
- `borso/row-waits-for-itself` refuses one value for the whole list: on a row, in a
  view of the rows, on the `fieldset` around them, or in a handler that returns
  before it sends. The fields of one form that leaves whole say so on the line.
- `borso/no-hand-kept-wait` refuses a state filled when a send leaves and emptied
  by its answer, whether the answer is awaited in the tap handler or received in the
  `onSettled` of the mutation. It holds one send, as `isPending` does. A sheet that
  the tap opens and the answer closes stays allowed, because its tap sends nothing.
- In Last Loop Lepin a send leaves through `sendAbout`, which asks for the name
  of the subject and writes the refusal under it
  (`scripts/blueprint.sh show utils-named-send`).
- An answer that carries a whole list changes its own subject in the cached
  one, as `useToggleFollow` does. Two answers can arrive in the other order.
- A failure is matched on the object that was sent, never on its text. The
  cache keeps a send for minutes after its form has closed, so a match on the
  text shows the refusal of an earlier form.
- A panel opened on one subject after another is keyed by that subject, as
  `TeamPanel` keys its sheet, and reads its mutation directly.
- A form shows a failure while its fields still hold what was sent, as
  `isProposalTyped` tells.
- A list that loses the row just pressed moves another one under the finger.
  `PunchPanel` keeps the row at its place, held, until another filter is chosen.
- `keepPreviousData` shows the answer to the question before, so a list of
  results goes without it.

## Optimistic writes run one at a time

A mutation that writes the cache in `onMutate` declares a `scope: { id }`,
shared by every mutation in its file. TanStack Query still runs `onMutate` at
once, so the screen moves on the tap, and holds the request until the previous
answer is in (measured in `@tanstack/query-core` 5.102.8, `mutation.ts`, where
`onMutate` runs before `retryer.start()` and only the retryer waits on
`canRun`).

The reason is that the client never refetches what it wrote, so it cannot see
the server keep an older write. Two requests in flight at once can commit in
either order. On 2026-10-31 two setlist reorders sent 577 ms apart reached prod
together, and the first sent answered last, 1.65 s against 394 ms. Each carried
the whole order, so whichever committed last won, and the screen kept showing
the other one until the next visit refetched. On PR #234 the same race hit the
study log and undo, which both answered the member's flames.

## A write keeps another member's staleness

In pragma, a write to the cache of a plain query goes through
`writeKeepingStaleness` in `lib/queries/cache-write.queries.ts`, never through
`setQueryData` or `setQueriesData` directly. Its rollback goes through
`rollBackWrite`, which puts nothing back once the session ended.

The reason is that `setQueryData` records a successful fetch. It clears the
invalidation a live-invalidation stale message set, and it stamps the entry as
just loaded. The persisted cache keeps that freshness across a reload. So when
Marc changes a song and Hugo then edits a setlist, Hugo's own write can hide
Marc's change. The helper writes the data, then marks the entry stale again when
it already was, without refetching it.

A write to a key no stale message can have reached yet is allowed with an inline
disable that names why the key is new, such as seeding the detail of a row the
same request just created.

## A default never stands for data nobody read

`list.data?.bars ?? []` turns a read that failed into an empty list, and the
screen then says that there is nothing. Show the list inside `ReadStatus` of
pragma or `WhenRead` of last-loop-lepin, or pass `undefined` on, so that the component that writes "none" or a count has to
handle the missing read. A failed read or write is said by `FailureNotice`. A
screen with a more precise sentence renders it with `FailureSentence` and the
error, and the notice then leaves that failure alone.

A lookup by id has three answers, not two. `songsById[id]` gives `undefined`
both for a song that is gone and for songs nobody read, and the screen then says
"song not found" about a song that is there. `findRow(indexRows(list), id)`
answers the row, `'unread'` or `'gone'`, so the type refuses `.title` until the
screen has told them apart. `findKnown` is for the places where an unknown name
draws nothing. A raw id or a "?" never stands for a name.
`one-missing-read.*.test.tsx` fails each read of each pragma page in turn, and
fails when the page states something that is false. The reads it fails are listed
in `apps/pragma/test/__snapshots__/one-missing-read.txt`. A new page or read
updates that file with `-u`, and a line that leaves it is a check lost.

## One request per item, and the read batch

A site reads a collection in one request. It never sends one request per item of
a list, and it never awaits a read inside a loop. When per-item keys have to be
warm, it seeds them from the list response with `setQueryData`.

The reason is the ceiling. A production API answers 10 requests at once, because
its reserved concurrency is also its limit (`DEFAULT_RESERVED_CONCURRENCY` in
`infra/cdk/src/constructs/lambda-api.ts`). On 2026-11-04 one member opening
pragma sent a request per song, and the API refused 193 requests in one minute
(measured, [the dantotsu](../dantotsus/forty-requests-at-a-ten-seat-function.md)).

pragma folds the reads issued in one tick into one `POST /api/read-batch`, with
at most 10 reads per batch and 2 read requests in flight per tab
([ADR-2026-11-05T0445](../adr/2026-11-05T0445-pragma-reads-leave-in-one-batch-per-tick.md)).
The batch does not make a fan-out free. A list longer than 10 becomes several
batches, and each item still costs its own database read in the Lambda. The other
full-stack apps have no batch, so there each item is a request of its own.

An awaited read in a loop waits for the one before it. N reads take N round trips,
and none of them shares a batch.

A literal array of a fixed number of calls, such as `Promise.all([a(), b()])`, is
bounded and allowed. A write in a loop is allowed, because the order of writes
matters. A fan-out that is bounded by the data model carries an inline disable
whose reason names the bound and where it was measured.

## Browser storage goes through one adapter, and is parsed entry by entry

Every site reaches storage through `@borso/shared/persistence/browser/browser-storage`.
It is the only file that names `localStorage` or `sessionStorage`. It exports
`deviceStorage`, and `tabStorage` for what a site keeps for one tab. A read
that the browser refuses answers `null`, and a write answers whether it
happened. Private browsing, a sandboxed frame and a full quota all throw, so no
other module needs a `try` around storage.

A stored value was written by an older build, so it is untrusted input. Parse
it with `@borso/shared/persistence/browser/stored-value`. `parseStoredList` and
`parseStoredMap` drop each entry that no longer matches and keep the others.
`parseStoredRecord` takes a zod schema whose fields carry a `.catch` default,
so one outdated field keeps the rest of the record. Parsing a list as one
block let one outdated regular empty Skull King's whole strip
([the dantotsu](../dantotsus/one-outdated-regular-emptied-the-whole-strip.md)).

Records go through `openRecordStore(settings)` of
`@borso/shared/persistence/browser/record-store`, the only file that names
`indexedDB`. It exports no database, connection or transaction, so no caller has an
abort to interpret, and `hasBrowserDatabase()` says whether the browser has one. A
test replaces the database with `vi.stubGlobal('indexedDB', ...)`. A phone that suspends the app aborts the transaction in
progress, and the page learns it once the storage runs again. That abort is one
transaction rolled back, never a broken database, so `openRecordStore` replays the
operation at once. The operations of one database keep their order in a tab, even
when two modules open it, so a replayed write never undoes a later removal. A
caller that stops waiting aborts the signal it gave, and its operation starts
nothing more.

These modules live in `packages/shared/persistence/browser/`, so one copy and
one test serve every site.

## Enforced by

- `oxlint:borso/no-browser-storage-outside-adapter` rejects `localStorage` or
  `sessionStorage`, bare or read off `window`, `globalThis` or `self`,
  anywhere under an app's `site/` other than its tests. In `site/`, `domain/` and
  `packages/shared/`, it rejects the name `indexedDB` however it is reached, even as a
  string, an import of an IndexedDB library, and `startOfflineExecutor` without a
  `storage`, because that library then opens IndexedDB itself.

- `oxlint:no-restricted-globals` rejects `WebSocket` and `EventSource`, bare or read
  off `window` or `globalThis`, anywhere under an app's `site/` or `packages/shared/`.
- `oxlint:borso/no-vendor-sdk-outside-adapter` rejects an import of a reporting
  SDK from anywhere under `site/` other than `observability/`.
- `oxlint:borso/no-direct-api-fetch-in-site` rejects a `fetch` call whose URL
  literal starts with `/api/`, and an import of `hc`, whose answers nobody checks.
- `oxlint:borso/no-api-anchor-in-site` rejects a JSX attribute whose literal
  value starts with `/api/`.
- `oxlint:borso/no-server-state-in-use-state` rejects a `useEffect` that calls
  `fetch` or an API client method and then sets state.
- `oxlint:borso/no-default-on-unread-data` rejects a `??` default on the `data`
  of a read that nothing else in the file asks about, in every site. An empty
  text passes, because it draws nothing.
- `oxlint:borso/no-bare-row-lookup` rejects a song, member, session, setlist,
  instrument or bar looked up by id without `findRow` or `findKnown`.
- `oxlint:borso/no-discarded-await-before-navigation` rejects a write whose
  promise is dropped on the way to a route change, where the failure would land
  on a screen nobody is looking at.
- `oxlint:borso/no-refetch-of-optimistically-written-query` rejects an
  `invalidateQueries` or `refetchQueries` call whose key covers one the same
  mutation wrote in `onMutate`, including one reached through a helper declared
  in the same file. It expands each key through its factory, so a sibling key
  passes and a prefix of a written key does not; a key it cannot expand, such as
  one from a factory declared in another file, counts as covering.
- `oxlint:borso/no-direct-query-cache-write` rejects a `setQueryData` or
  `setQueriesData` call under `apps/pragma/site/src` outside
  `lib/queries/cache-write.queries.ts` and the test files.
- `oxlint:borso/no-request-fan-out-in-site` rejects, under `apps/*/site`, an
  array iteration (`.map`, `.flatMap`, `.forEach`, `.reduce`, `.filter`, `.some`
  and the rest, or `Array.from`) whose callback sends a request, directly or
  through a function declared in the same file, and a `useQueries` or
  `useSuspenseQueries` over a mapping. In a loop body it rejects a request sent
  without `await`, and a read (`$get`, `query`, `fetchQuery`, `prefetchQuery`,
  `ensureQueryData`) awaited on its own or inside an awaited `Promise.all`. A
  literal array, an awaited write in a loop and a request inside an event
  handler pass.
- `oxlint:typescript/no-unsafe-assignment` fails on a response value that
  has lost its type.
- `oxlint:no-restricted-imports` rejects a database package imported from a
  site. The typed client is the only way across, and a bundler pulling `pg` into
  a browser build fails at run time rather than at build time.
- `reviewer` checks that a pessimistic mutation writes what the response holds,
  then invalidates the affected key, because the read that follows can fail.
- `oxlint:borso/optimistic-mutation-declares-scope` rejects a `useMutation`
  whose options carry `onMutate` and no `scope`.
- `reviewer` checks that a row, a card or a question whose subject can change
  while a write is in flight reads the send of that subject, never `isPending`
  or `error` of the mutation.
- `reviewer` checks that a form goes through `useForm` rather than a chain of
  `useState`, and that a grid goes through `useReactTable`.
- `oxlint:borso/submit-names-what-it-refuses` rejects the library's `useForm`
  in a site, a submit button disabled by anything but a send in flight, and any
  button disabled by a value typed in the same file.
- `gate:screens` types in each field of each screen, and rejects a button that a
  value disables with no line saying why, whatever file computes it, and a submit
  that sends nothing and says nothing.
