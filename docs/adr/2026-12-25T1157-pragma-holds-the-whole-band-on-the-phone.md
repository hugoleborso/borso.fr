# ADR-2026-12-25T1157: Pragma holds the whole band in the TanStack Query cache and reads again only the lists that changed

- **Status:** proposed
- **Date:** 2026-12-25
- **Deciders:** Hugo
- **Tags:** pragma, offline, data

## Context

The phone keeps the next session and the pages already opened, so each new kind of data needs its own line in `offline-reading.queries.ts`. A setlist was missing on stage because of it ([dantotsu](../dantotsus/the-setlist-missing-on-stage.md)). The band's data is small: 139 songs, 18 sessions, 17 setlists and 308 setlist entries, 530,000 characters over the thirteen main tables, 444,000 of them songs (measured in production on 2026-12-25). Pragma runs on Aurora DSQL, Lambda, Hono and React, as an installed web app on iPhone, for five members. DSQL fixes its isolation at repeatable read, and its change stream goes only to Kinesis, so an engine that follows Postgres through logical replication has nothing to connect to. The outbox of [ADR-2026-12-23T0102](./2026-12-23T0102-pragma-writes-leave-through-a-durable-outbox.md) already carries the writes, and its [spec](../features/pragma/writes-survive-the-network/spec/spec.md) lists the behaviours that must hold.

## Criteria

| Criterion | Raised by | Weight | Why it matters | How it is measured |
|---|---|---|---|---|
| How much of it does a library provide | operator | high | He asked for standard things reused and little hand-written code | Pieces a library covers, read in its documentation |
| Is every kind of data covered without its own case | operator | high | The missing setlist was one more case nobody had written | A new read route fails a test until it is on the phone or listed as an exception |
| Does it run on what pragma has | operator | high | DSQL, Lambda, Hono, React, iPhone, and the cost | The requirements each library documents |
| Do the behaviours of the merged spec hold | operator | high | A loss is his decision | The spec's behaviours, checked against each documentation |
| Does a refused change leave when its thing is deleted | operator | medium | The known limit to settle here | The three examples: a clip, a setlist entry, a commented take |

## Decision

**Keep TanStack Query and its persister, load every read of the band into it, and send a list again only when it changed. Keep the outbox.** One table places every read route in one of two groups, on the phone or an exception with its reason, and a test reads the routes the API mounts, as `kept-write-coverage.test.ts` does for writes. The unit of change is the list, marked by an entity tag the phone sends back. The links between rows are read from the lists on the phone, so a refused change leaves when the row it depends on is gone.

This is the author's recommendation. The operator has not ratified it.

## Consequences

- `+` No new dependency, no migration of the 26 query modules, no new table.
- `+` A new kind of data is covered by a test, and no longer by somebody remembering it.
- `-` One song changed sends the whole song list again, 444,000 characters before compression.
- `-` The outbox stays code of our own, about 1,600 lines without its tests (measured).
- `~` An entity tag saves the transfer. The server still reads the database to compute it.
- `~` Whether the entity tag middleware of Hono works inside `/api/read-batch`, which answers ten reads in one POST, is unknown. The plan checks it first.

## Alternatives considered

### Option A: TanStack Query, everything loaded, one tag per list (chosen)

- **Raised by:** author
- **Summary:** as in *Decision*.
- **Strengths:** the [persister](https://tanstack.com/query/latest/docs/framework/react/plugins/persistQueryClient) is installed and already holds the reads. [Hono](https://hono.dev/docs/middleware/builtin/etag) ships the entity tag.
- **Costs:** the outbox and the rules on links stay ours.
- **Rationale:** the least new code that covers every kind of data and loses no behaviour.

### Option B: TanStack DB with its offline transactions (rejected)

- **Raised by:** author
- **Summary:** typed collections filled by TanStack Query, live queries with joins, and an [outbox](https://tanstack.com/db/latest/docs/guides/offline-transactions) in IndexedDB.
- **Strengths:** the closest library to the need. It gives the outbox, one stable key per change, the replay after a restart and the links between rows.
- **Costs:** every query module and every optimistic write is rewritten. `@tanstack/react-db` is at 1.0.0-rc.1.10 (npm, 2026-12-25).
- **Rejection rationale:** four behaviours of the spec are lost. A second tab writes no outbox entry (behaviour 1). All changes leave in one line, so one that waits holds the others (behaviours 2 and 4). A refusal rolls the change back (behaviour 8). Its [SQLite storage](https://tanstack.com/db/latest/docs/guides/sqlite-persistence) needs OPFS and documents neither Safari nor a fallback. It is the option to take if the operator accepts those losses.

### Option C: Replicache (rejected)

- **Raised by:** author
- **Summary:** a client store that sends mutations and pulls a patch, over [two endpoints](https://doc.replicache.dev/strategies/overview) we write.
- **Strengths:** built for offline writes, on any backend. It sends row by row what changed.
- **Costs:** every write becomes a named mutator on both sides, and every table gets a version and a deletion mark ([global version](https://doc.replicache.dev/strategies/global-version)).
- **Rejection rationale:** [in maintenance mode](https://replicache.dev/), its authors point to Zero. The server must [mark a refused change as processed](https://doc.replicache.dev/reference/server-push) and the protocol has no field to say why, so behaviour 8 would be ours to build.

### Option D: RxDB (rejected)

- **Raised by:** author
- **Summary:** a database in the browser that replicates over [HTTP](https://rxdb.info/replication-http.html) with a checkpoint and a conflict handler.
- **Strengths:** row by row, tested offline, any backend.
- **Costs:** a pull and a push route for each collection, a deletion mark on each table. The free version opens [13 collections](https://rxdb.info/premium/) at once, and pragma has more kinds of data. The next plan costs 99 dollars a month.
- **Rejection rationale:** loses on cost and on the amount of server code. It pushes the state of a row, while pragma's API takes intentions such as "move this entry".

### Option E: Zero, Electric or PowerSync (rejected)

- **Raised by:** author
- **Summary:** a server that follows Postgres and streams rows to the phone.
- **Strengths:** the least code for reads.
- **Costs:** a server that is always on, next to Lambda.
- **Rejection rationale:** all three need logical replication ([Zero](https://zero.rocicorp.dev/docs/connecting-to-postgres), [Electric](https://electric.ax/docs/guides/deployment), [PowerSync](https://docs.powersync.com/installation/database-setup)), and DSQL offers none that we found. Zero also [refuses offline writes](https://zero.rocicorp.dev/docs/offline).

### Option F: Dexie Cloud, Legend-State or TinyBase (rejected)

- **Raised by:** author
- **Summary:** a local store with its own way to sync.
- **Strengths:** [Legend-State](https://legendapp.com/open-source/state/v3/sync/crud/) reads only what changed since the last sync and keeps pending changes, against any API.
- **Costs:** Dexie Cloud keeps the data on [its own server](https://dexie.org/pricing), so DSQL would no longer be the source. Legend-State labels version 3 a beta and replaces TanStack Query. The [TinyBase guide](https://tinybase.org/guides/synchronization/) describes sync between its own stores and names no way to use an existing database.
- **Rejection rationale:** each replaces a working layer, and none documents what the member sees of a refused change.

### Option G: TanStack Query's own paused mutations (rejected)

- **Raised by:** operator
- **Summary:** drop the outbox and let the installed library [persist the mutations](https://tanstack.com/query/latest/docs/framework/react/guides/mutations).
- **Strengths:** already installed, and it can run a group of mutations one at a time.
- **Costs:** a default function for each mutation, because functions are not stored.
- **Rejection rationale:** only paused mutations are stored, so one cut in flight is lost when the app closes (behaviours 1 and 3). It has no key (behaviour 5) and no refusal shown later (behaviour 8).

## Scores

|             | A | B | C | D | E | F | G |
|---|---|---|---|---|---|---|---|
| Provided by a library | reads yes, writes no | ✓ both | ✓ client, ✗ server | ✓ client, ✗ server | ✓ reads | ✓ | ✓ |
| No case of its own | ✓ by a test | ✓ by a test | ✓ | one route pair each | ✓ | varies | ✗ one default each |
| Runs on what pragma has | ✓ | Safari unknown | ✓ | ✗ price | ✗ | ✗ Dexie Cloud, others ✓ | ✓ |
| Merged behaviours hold | ✓ | ✗ 1, 2, 4, 8 | ✗ 8 | ✗ rows, not intentions | ✗ writes | unknown | ✗ 1, 3, 5, 8 |
| Refusal leaves with its thing | ✓ links on the phone | ✓ | ✓ | ✓ | ✓ | ✓ | ✗ |

## Implementation pointers

- Spec: `docs/features/pragma/the-whole-band-without-network/spec/spec.md`
- Files: `apps/pragma/site/src/lib/queries/offline-reading.queries.ts`, `apps/pragma/site/src/lib/outbox-rows.core.ts`, `apps/pragma/api/src/read-batch/`
- Related ADRs: ADR-2026-11-01T1313 and ADR-2026-12-23T0102, builds on
