# ADR-2026-12-25T1157: Pragma is offline first through TanStack DB and its offline transactions

- **Status:** accepted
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

**Move the band's data to TanStack DB collections, filled by TanStack Query and kept by the persister already installed, and send every change through `@tanstack/offline-transactions`. Remove the hand-written outbox.** The operator chose it on 2026-12-25, after he asked that a library carry the whole of offline first. One table places every read route in a collection or in a list of exceptions with a reason, and a test reads the routes the API mounts. The `Idempotency-Key` gate of the API stays, because the library sends one stable key per change and expects the server to apply it once.

The first draft recommended option A from the documentation alone. The source and a prototype proved it wrong on two points. The number of tries before a change is set aside is ours to set (`shouldRetry`), and a refused change can be written elsewhere before the library drops it.

## What the prototype showed

Run on 2026-12-25 in Node, versions 1.0.0-rc.1.10, 1.5.5 and 1.2.1, with a stub server and one process per opening.

| Case | Result |
| --- | --- |
| Two edits, one creation and one edit of the created row with no network, then the app closes and opens still offline | The four show, and the outbox holds four |
| The network returns | Each left once, in order, under its own key |
| Another member changed another field of the edited row meanwhile | Both changes hold, when only the changed fields are sent |
| Another member deleted the row edited offline | The server refuses, the typed text is kept aside, the others leave |
| The server answers 500 to one change | Set aside after three tries, as configured, and the next one leaves |

Not tried: Safari on an iPhone, two tabs, and the size of the bundle. The prototype awaited a refetch inside the function that sends a change, and never fired the `online` event. The plan found that such a refetch never ends for a change restored after a restart (measured, [trap T1](../features/pragma/the-whole-band-without-network/plan/plan.md)). So that function writes the answer of the server into the collection, and a read starts only once the change is complete.

## Consequences

- `+` The storage of changes, their order, the replay after a restart, the retry and the changes shown while they wait come from a library.
- `+` The hand-written outbox goes, about 1,600 lines without its tests (measured).
- `+` Links between rows are read from the collections, so a refused change leaves when the row it depends on is gone.
- `-` Every query module of the site is rewritten, 193 query keys and functions (counted by `grep`).
- `-` `@tanstack/react-db` is a release candidate. Its API may still change before 1.0.
- `-` All changes leave in one line. A change the server answers 500 holds the others until it is set aside.
- `-` A tab that is not the leader sends its changes without writing them to disk. One made there with no network is lost when that tab closes. The operator accepted it on 2026-12-25.
- `-` The changes waiting in the old outbox when the new version arrives must still leave, so a one-time hand-over reads them.
- `~` The rows are kept through the TanStack Query persister and IndexedDB. The SQLite persistence of TanStack DB is not used, because it needs OPFS and documents neither Safari nor a fallback.
- `~` A list is read whole when it changed. Whether an entity tag can spare the transfer inside `/api/read-batch` is unknown, and the plan checks it first.

## Alternatives considered

### Option A: TanStack Query for the reads, and our outbox for the writes (rejected)

- **Raised by:** author
- **Summary:** load every read of the band into the cache that exists, and keep the outbox.
- **Strengths:** the [persister](https://tanstack.com/query/latest/docs/framework/react/plugins/persistQueryClient) is installed and already holds the reads. [Hono](https://hono.dev/docs/middleware/builtin/etag) ships the entity tag.
- **Costs:** the outbox and the rules on links stay ours.
- **Rejection rationale:** loses on the criterion the operator weighs most. The writes stay hand-written.

### Option B: TanStack DB with its offline transactions (chosen)

- **Raised by:** author
- **Summary:** as in *Decision*, with live queries over typed collections and an [outbox](https://tanstack.com/db/latest/docs/guides/offline-transactions) in IndexedDB.
- **Strengths:** one library for reads and writes, from the authors of the one installed. It asks nothing of the server but what the API already does.
- **Costs:** as in *Consequences*.
- **Rationale:** the only option that carries both halves on DSQL, Lambda and Hono with no new server and no licence fee.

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
| Provided by a library | reads yes, writes no | ✓ both, proved | ✓ client, ✗ server | ✓ client, ✗ server | ✓ reads | ✓ | ✓ |
| No case of its own | ✓ by a test | ✓ by a test | ✓ | one route pair each | ✓ | varies | ✗ one default each |
| Runs on what pragma has | ✓ | ✓, iPhone to verify | ✓ | ✗ price | ✗ | ✗ Dexie Cloud, others ✓ | ✓ |
| Merged behaviours hold | ✓ | all but the second tab, and one line instead of one per root | ✗ 8 | ✗ rows, not intentions | ✗ writes | unknown | ✗ 1, 3, 5, 8 |
| Refusal leaves with its thing | ✓ links on the phone | ✓ | ✓ | ✓ | ✓ | ✓ | ✗ |

## Implementation pointers

- Spec: `docs/features/pragma/the-whole-band-without-network/spec/spec.md`
- Files: `apps/pragma/site/src/lib/queries/`, `apps/pragma/site/src/lib/outbox*`, `apps/pragma/api/src/idempotent-writes/`
- Related ADRs: ADR-2026-11-01T1313, builds on. ADR-2026-12-23T0102, replaces its outbox on the phone and keeps its idempotency gate
