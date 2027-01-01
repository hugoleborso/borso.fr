# 04. Back end architecture

## Rule

Every back end is a set of vertical slices, with one folder per bounded context
and the same five or six file names inside each folder. There is no horizontal
`controllers/`, `services/`, or `domain/` folder.

```
api/src/
  auth/
    auth.controller.ts     HTTP only
    auth.service.ts        orchestration, input and output
    auth.repository.ts     Drizzle queries only
    auth.schema.ts         Drizzle tables and Zod input schemas
    auth.core.ts           pure rules, optional
    auth.adapter.ts        the only file that leaves the process, optional
    auth.types.ts          types shared inside the slice, optional
    auth.*.test.ts         one sibling test per file
  helpers/
    geo/  gpx/  sun/       cross-cutting, and still layered
```

An outbound call — a `fetch`, a vendor SDK client — lives in
`<domain>.adapter.ts`, never in the service or the repository. A repository is
database access and a service is orchestration; neither also means "and
sometimes the network". `borso/no-outbound-call-outside-adapter` enforces it,
and [ADR-2026-08-15T0234](../adr/2026-08-15T0234-outbound-calls-live-in-adapter-files.md) records why.

## Reason

A feature changes across all four layers at once. When the layers are folders,
one change touches four directories, and the reviewer holds four files open.
When the layers are file names inside one folder, the whole change is one
directory listing.

The slice also draws the ownership line. Only `punch.repository.ts` may query
the punch tables, and while the rule holds, you can answer "what writes to
this table" by opening one file.

## The controller dispatches

A handler does three things, which are validating the input, calling one
service method, and shaping the response.

```ts
punchController.post('/punches', zValidator('json', createPunchSchema), async (context) => {
  const punch = await punchService.recordPunch(context.req.valid('json'));
  return context.json(punch, 201);
});
```

A controller may not call `map`, `filter`, `reduce`, or `find` over domain
data, and it may not hold a business condition or assemble a response object
inline. It may not make a second service call that exists only because the
first one did not do enough, and the orchestration moves into the service
instead.

A controller with logic in it is a service that nobody has extracted yet.

## The service orchestrates

The service owns the workflow, so it calls repositories, calls `.core.ts`
functions to decide, calls other services, and manages transactions.

The service is the one layer that is allowed to be impure and interesting at
the same time, which is why every decision inside it delegates to a pure
function.

```ts
export async function registerPunch(input: RegisterPunchInput, now: Date): Promise<LoopPunch> {
  const edition = await getEdition(input.editionSlug);

  const validation = validatePunchTiming(edition, now);
  if (!validation.ok) throw new PunchRejectedError(validation.reason);

  return await recordPunchUnlessLoopTaken(buildPunch(input, validation.loopIndex, now));
}
```

`validatePunchTiming` is pure, it lives in `punch.core.ts`, and it holds every
branch, so the service reads as a sentence.

## A rule about rows another request can write is held by a key

A decision computed from rows the service read is already stale when the
service writes. Two requests for the same thing arrive together, both read the
same rows, both pass the same pure check, and both write. That is how
`last-loop-lepin` recorded two punches for one loop from a double tap, and how
`banana-rush` seated five players at a three seat table. See
[the dantotsu](../dantotsus/five-monkeys-at-a-three-seat-table.md).

So "at most one of these", "no more than N of these" and "nobody else has this
one" are never decided from a read. The write claims them: a row whose primary
key is exactly the thing that must be unique, inserted with
`onConflictDoNothing` in the same transaction as the real write, and losing the
claim is the refusal. Voiding or releasing the thing deletes the claim in the
same transaction. The pure check may still run first, to answer the ordinary
case with a named reason, but the key is what holds the rule.

```ts
const isRecorded = await runInOneTransaction(async (executor) => {
  if (!(await didClaimLoop(executor, punch))) return false;
  await insertPunch(executor, punch);
  return true;
});
if (!isRecorded) throw await buildConflictError(punch);
```

A unique index holds a rule over every row of a table, once the deploy that adds
it has ended ([11. Database](./11-database.md)). Aurora DSQL refuses a partial
one outright, so a rule over some rows takes the claim table. The
blueprints are `repository-write-refused-by-the-primary-key`,
`repository-owned-transaction-losing-a-race-quietly` and
`schema-dsql-constraints`.

A rule about the current state of one row, such as "still in the lobby" or "no
rematch announced yet", is held the same way by the write's own `WHERE`. The
update names the state it expects, `UPDATE game SET … WHERE id = $1 AND
rematch_join_code IS NULL RETURNING id`, and no row back is the refusal. A
write that only depends on that state, such as seating a player in a lobby,
claims it by updating the row to the value it already holds. Local Postgres
makes the second writer wait and then match no row. Aurora DSQL has no row
locks and aborts the second commit with `OC000` or `40001` instead, so the
whole read and write runs again under `retryOnConflictAbort` from
`@borso/shared/persistence/database/conflict-abort`, and the retry reads the
winner's write.

The row of a key a caller sends, such as an idempotency key, reserves the key
before it holds an answer. It is inserted before the work and updated with the
answer after. The database client refuses the other order with
`KeyTakenLastError`, on the first send and before the insert leaves
(`packages/shared/persistence/database/key-order.core.ts`). It reads the
statements of a request, whatever the code that sent them: a row looked for
under a unique key and not found is inserted before another table is written and
before `measureOutboundCall` runs. An `insert ... on conflict do nothing
returning` is work like any other write. Only the key of a table named in
`requestKeyTables`, as `memory_change_batch` is in `apps/talos/api/src/database/client.ts`,
covers the whole request: once it is taken, the other rows may be inserted late.

No lint rule holds the rest of this section. A read followed by an insert in
one function also matches every service that reads inside a transaction it has
already claimed, and a scan in November 2026 of every `apps/*/api/src` function
that awaits a `find`, `list` or `get` and then an `insert` or `create` found 22
such false alarms among its 29 matches (measured). The claim primitives above,
this section and the **Scale** category of `/technical-validation` hold it
instead.

The same question applies to anything a process keeps for itself, such as a
counter or a cache in a module variable: two Lambda instances each hold their
own copy, so a rule held there holds per instance and not for the application.

## The repository reads and writes

A repository holds Drizzle queries and transactions and nothing else, with no
business condition, no derived field, and no formatting. It is the only file in
the slice that imports the database client.

```ts
export function listForRunner(runnerId: string): Promise<Punch[]> {
  return database
    .select()
    .from(punchesTable)
    .where(eq(punchesTable.runnerId, runnerId))
    .orderBy(asc(punchesTable.recordedAt));
}
```

A repository method returns rows, arrays of rows, or a count. When it would
return a shape the database does not have, the mapping moves into a `.core.ts`
function that the service calls.

## The schema defines the data once

Drizzle table definitions and the Zod schemas for HTTP input live in the same
file, because they describe the same nouns. Types come from both and are never
hand-written. See [03. Typing](./03-typing.md).

## The core file holds the rules

The core file is pure, fully covered, and mutation tested. See
[02. Purity and core files](./02-purity-and-core-files.md).

## Rules across slices

A controller may import only its own service, its own schema, and framework
packages, and it may never import another slice's service or any repository.

A service may import another slice's service, and it may never import another
slice's repository, because reaching into a foreign repository takes ownership
of a table that belongs to someone else.

A repository imports nothing from another slice, and a `.core.ts` file imports
only types and other pure functions.

When two slices need the same rule, the rule moves to
`helpers/<topic>/<topic>.core.ts` rather than into one of the two slices.

## Errors

A rule on what the request alone carries goes in the slice's `.schema.ts`. A Zod
object checks each field alone, so a rule between two fields is a
`.refine(rule, { path })`, and `zValidator` answers 400 with the field. The service
takes the output type of that schema, marked with `.brand()`, so a caller that did not
parse the request does not compile.

`scripts/quality/check-schema-bounds.ts` loads every `.schema.ts` and sends each object
its two bounds the wrong way round, and each pair of objects joined by `.and` as well. Two
bounds are two fields whose names are opposites, whatever their format, such as
`startWeek` and `endWeek`, or `rounds` and `maxRounds`. They are also two dates, two times,
two values of a tuple, or two numbers whose names differ by one word, such as
`shortestLoopKm` and `longestLoopKm`. The values it sends come from the limits each field
declares. Three answers are possible:

- The schema accepts the wrong order. Add the `.refine`.
- It has no values to try on the two fields, such as a week written `2026-S30`. Add the
  `.refine`, and give each field two values it accepts, the lower first:
  `.meta({ examples: ['2026-S30', '2026-S45'] })`.
- Either order is right. Say why on the object, and name the fields together:
  `.meta({ inAnyOrder: { 'a draft can be written down after it was sent': ['createdOn', 'sentOn'] } })`.
  A field added later is in no reason, so it is asked for.

A route or a tool reads its request with a schema imported from a `.schema.ts`, so none
escapes that check.

A service throws a named domain error, and the controllers translate errors to
status codes in one place, which is a Hono `onError` handler, rather than in a
`try` and `catch` block per route.

```ts
export class PunchRejectedError extends Error {
  constructor(readonly reason: PunchRejectionReason) {
    super(reason);
  }
}
```

The mapping from error to status code is a lookup table in a `.core.ts` file,
so it is a pure function of the error and it has tests.

## Who the client is

A limit that counts per client, such as a sign-in rate limit, keys on
`readClientAddress(context)` from `@borso/shared/http/client-address`, never on a request
header. `X-Forwarded-For` begins with whatever the client sent and CloudFront
only appends after it, so a key read from it is chosen by the attacker. The
helper trusts the viewer address that the CloudFront function writes only when
the request also carries the origin-verify secret, and otherwise uses the
address API Gateway accepted the connection from.

```ts
const clientAddress = readClientAddress(context);
```

A bucket that has to hold across Lambda instances lives in the database and
is bumped by one `INSERT ... ON CONFLICT DO UPDATE ... RETURNING` statement, so
two concurrent requests cannot both read the old count. See the
`repository-atomic-counter` blueprint and
[the dantotsu](../dantotsus/rate-limits-keyed-on-a-header-the-client-writes.md).

## Two changes to one thing

The operator set this rule on 2026-12-26 as his answer to every question about
two people changing one thing, and does not want to be asked again. It wins
over a spec that says otherwise.

1. **Both are kept where they touch different parts.** Two fields of one row,
   two rows of one list, an order and an addition: the write merges them, as
   git merges two branches. A write names what its author saw, so the server
   can tell what the author changed from what they never saw.
2. **Where they touch the same part, the later one is refused and its author is
   told**, with the name of the thing and what they had typed.
3. **A change never wins in silence.** A write that replaces a whole list or a
   whole row with what one phone held breaks this rule, however short the time
   between the two.

In Pragma, a deletion is the exception. It goes through over a change its author
never saw, without a message (operator, 2026-12-27).

A spec that meets two writers of one thing says which parts merge and which
conflict, and its tests play both orders of arrival.

## One wide event per unit of work

Every request, socket message, scheduled run and custom resource emits exactly
one JSON line, the wide event, as [loggingsucks.com](https://loggingsucks.com)
describes. That line alone tells what was asked, on which objects, what was
decided and what each outside call cost, so nobody joins several lines to
explain one failure.

The envelope is written for you. `recordWideEvents`, mounted on `*` in
`app.ts`, and `runInWideEvent`, around every other handler, add the route, the
status, the duration, the release, `outcome`, `refusal.reason` on a 4xx and the
error on a 5xx. The reason is the `reason` or `error` of the answer when that is
an enumerated word such as `song-not-found`. A refusal that gives none reads
`unexplained`. The error keeps its class, its code and its stack frames, never
its message. `error.failed_query` holds the statement of a failed query and the
driver's facts, never a parameter. A failure Better Auth catches itself prints no
line: `account_handling.failure_types`, `.failure_codes`, `.failed_queries` and
`.failure_stacks` hold the same facts. One it logs as texts leaves only the type
`FailureLoggedAsText` and the frames of its log call. `recordWideEvents` and `runInWideEvent` come from
the application's `helpers/observability/wide-event.setup.ts`, which gives the shared
module its name and its Sentry. These functions of
`@borso/shared/observability/wide-event` add the business context:

- `addWideEventFields` merges facts, and appends when both values are lists.
  It drops `null` and `undefined`.
- `countInWideEvent` adds to a number, for what happens several times.
- `measureOutboundCall('<dependency>', call)` wraps a call that leaves the
  process and adds `<dependency>.calls`, `.duration_ms` and `.failures`. The
  database client already does it for every query. A call that changes nothing
  outside, such as a page read from a vendor, goes through `measureOutboundRead`,
  which the order of the keys above does not count as work.

```ts
export async function removeSong(id: string): Promise<DeletionOutcome> {
  addWideEventFields({ 'song.id': id });
```

Name a field `<slice>.<fact>`, in the words of the app's `VOCABULARY.md`. Add,
in the service:

- the id of each object touched, before the first read that can refuse
- the figures of the action, such as the round, the bid or the seats left
- the decision taken, and the names of the changed fields, never their values
- on a read, the count of what it returned

Send ids, figures and enumerated words only. A name, an email, a phone number,
an address, free text, a password, a token, a session id, a code that grants
access and a URL with its query string stay out, and so does a slug built from
a name. A text the client typed stays out until it matched a known value. An
error message can quote any of them, so log the class and the code instead. A
handler that rethrows still has its message printed by the Lambda runtime, beside
the event, so a message thrown out of a scheduled run must hold no personal data. The
apps that carry no identity are listed in
[ADR-2026-11-11T1318](../adr/2026-11-11T1318-pragma-api-emits-one-wide-event-per-request.md).

A function that only runs inside another slice's event is an exception, and it
says on its line which file adds the field.

## A preview writes nothing outside itself

A preview writes to its own schema, its own buckets and its own logs. It sends
no mail, no notification and no message, and writes nothing to a vendor account
or to production. A preview can hold rows copied from production, so one test
on it would reach real people. The adapter that writes outside is where the stage
is checked, or the preview's stack withholds the secret the call needs.

## Enforced by

- `oxlint:borso/api-slice-adds-wide-event-fields` rejects a `*.service.ts`, or a
  controller whose slice has no service, that exports a function or a router and
  never calls `addWideEventFields` or `countInWideEvent`. It judges the file, not
  each function.
- `oxlint:borso/entrypoint-runs-in-wide-event` rejects an `app.ts` that does not
  mount `recordWideEvents` on `*` before its first route, and a Lambda `handler`
  with a branch that goes through neither `runInWideEvent` nor `handle(app)`.
- `oxlint:borso/outside-call-is-measured` rejects a `fetch` or a vendor
  `client.send(new ...)` that neither `measureOutboundCall` nor
  `measureOutboundRead` wraps.
- `reviewer` checks that no wide-event field can identify a person or open a
  door.
- `reviewer` checks that an adapter that writes outside the application cannot do
  it from a preview.

- `oxlint:borso/no-controller-imports-outside-service` keeps a controller to its
  own service, its own schema, and the framework.
- `oxlint:borso/no-cross-slice-repository-imports` stops a service reaching into
  another slice's repository.
- `oxlint:borso/no-database-client-outside-repository` allows the client import
  only in `*.repository.ts` and `database/client.ts`.
- `oxlint:borso/no-own-failure-on-caller-values` rejects a plain `Error` or an
  `assert` that checks only what the function was given.
- `oxlint:borso/request-schema-in-schema-file` rejects a `zValidator` or an
  `inputSchema` given anything but a schema imported from a `.schema.ts`, and a raw
  read of the body or of the query.
- `oxlint:borso/no-array-methods-in-controllers` rejects `map`, `filter`,
  `reduce`, `find`, `some`, and `every` in a `*.controller.ts` file.
- `oxlint:borso/no-outbound-call-outside-adapter` keeps a call that leaves the
  process inside an `*.adapter.ts` file.
- `oxlint:borso/no-horizontal-folders-in-api` rejects `domain/`, `controllers/`,
  `services/`, `repositories/` and `routes/` inside `api/src/`, where every rule
  has an owning bounded context. It does not touch `apps/<app>/domain/`, which
  sits beside `api/` rather than inside it and holds only what both sides read.
  See [ADR-2026-08-13T0026](../adr/2026-08-13T0026-pragma-domain-folder-for-cross-boundary-rules.md).
- `oxlint:borso/no-client-supplied-address-header` rejects `X-Forwarded-For`,
  `X-Real-IP`, `Forwarded` and the other client-written address headers as
  string literals in API source, and the trusted viewer address header outside
  the one file that checks it against the origin secret.
- `reviewer` checks that a rate-limit bucket meant to hold across instances is
  bumped in one statement rather than read and then written.
- `oxlint:borso/conditions-live-in-pure-functions` covers business branches
  everywhere else. See
  [02. Purity and core files](./02-purity-and-core-files.md).
- `oxlint:no-restricted-imports` keeps `apps/<app>/domain/` free of React, Hono,
  Drizzle, the AWS SDKs and either side's own modules. ADR-2026-08-13T0026 justifies that
  folder entirely on both sides reading it, and one framework import ends that.
- `reviewer` checks that a repository returns rows, arrays and counts rather
  than a shape it derived, because a repository that projects is a service.
- `reviewer` checks that a multi-table write is wrapped in one transaction owned
  by the service.
- `test:punch.service.test.ts` fires the same punch twice at once against the
  back-e2e Postgres and asserts that one is refused and one punch was written.
- `test:games.controller.test.ts` seats more players at once than the table
  holds, and two players on one monkey, and asserts the extra ones are refused.
- `reviewer` checks that a rule about rows another request can write, or state
  another process holds, is held by a key, a unique index or a single conditional write
  rather than by a check over rows read earlier. It is the scale pass of
  `/technical-validation`.
