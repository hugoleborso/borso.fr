# ADR-2026-12-31T1148: a statement two outdated connections refused runs on a connection opened for it

- **Status:** proposed
- **Date:** 2026-12-31
- **Deciders:** hugoleborso
- **Tags:** dsql, data, api

## Context

Aurora DSQL refuses one statement on each connection opened before a schema
change (`OC001`). The shared client sent the refused statement back through the
pool of postgres.js 3.4.9, where each attempt could meet another outdated
connection. AWS asks to start again « when possible » on the same connection.
postgres.js 3.4.9 lends one connection through `reserve()` or `begin()`, and
both break here: `reserve()` never answers when it has to open a connection
under `fetch_types: false`, and a transaction whose connection closes ends the
process with `Cannot read properties of null (reading 'write')`.
See docs/dantotsus/the-read-every-deploy-could-break.md.

## Criteria

| Criterion | Raised by | Weight | Why it matters | How it is measured |
|---|---|---|---|---|
| Does it change the app for its users | author | high | A refused read is a failed or late screen | Refused reads out of 10, every connection outdated, and their median time |
| A closed connection fails one request at most | author | high | A dead process fails every request it was serving | The database closes the connection during the second run, then four requests follow |
| Dates and numbers keep their form | author | high | Eight applications store dates through this client | What the upgrade notes of the library change |
| Little code of ours | author | medium | Transactions are what a library is for | Whether `begin`, `commit` and `rollback` are written here |

## Decision

**A statement refused twice for a schema change runs on a one-connection client
opened for it, and `sendingNothingOnClosedConnections` keeps postgres.js from
writing on a closed connection.** The new connection reads the schema when it
opens, and every later attempt returns to it by construction. The transaction
stays the library's. The client an application receives holds `unsafe`, `begin`,
`options` and `end` alone, because every other way postgres.js sends a statement
leaves through the pool without that retry. A transaction is judged on the first
refusal the database gave it, before its commit, and never on what the work of
the application makes of that refusal. A statement of a transaction is awaited,
read with `values` or stopped with `cancel`, because `cursor`, `readable` and
`writable` hand a refusal to the application without the client hearing it.

## Consequences

- `+` The number of connections and the time since the change no longer matter.
- `+` The ceiling of four connections of 2026-12-22 goes away.
- `+` Every transaction gains the protection, refused or not.
- `-` A statement refused twice pays the opening of a connection, about 400 ms
  on Aurora DSQL (inferred from the 716 ms of a first connection, less the
  313 ms of the array types the client no longer asks for).
- `-` The guard repairs a defect of the library. It goes away with postgres.js 4.
- `-` An application writes no tagged template of postgres.js. It writes its SQL
  through Drizzle's `sql`, or `unsafe`.
- `-` An application reads no result page by page, and streams none. The one that
  needs it first adds to the shared client a `cursor` that notes its refusal.
- `-` The work of a refused transaction runs again even when it handled the error,
  so what it does outside the transaction happens twice.
- `~` A write that lost to another write (`OC000`) keeps its waits and the pool.

## Alternatives considered

### Option A: a new connection after the second refusal (chosen)

- **Raised by:** author
- **Summary:** two attempts on the pool with no wait, the next ones on a client
  with `max: 1`, closed after the answer.
- **Strengths:**
  - 0 read refused out of 10, 27 ms at the median on a local Postgres.
  - `begin`, `commit` and `rollback` stay in postgres.js.
- **Costs:**
  - About 400 ms on the statements refused twice, 2 of 23 refused sweeps from
    2026-12-24 to 2026-12-31.
- **Rationale:** the only option on the installed version that survives a closed
  connection and never hangs.

### Option B: hold the refused connection with `reserve()` (rejected)

- **Raised by:** author
- **Summary:** what AWS asks for, written over postgres.js 3.4.9.
- **Strengths:** 0 refused out of 10, 17 to 24 ms.
- **Costs:** `begin`, `commit`, `rollback` and savepoints written by us.
- **Rejection rationale:** the process ends when the held connection closes, and
  `reserve()` on a pool with nothing open had not answered after 5 s, both
  replayed on 3.4.9 and 3.4.12.

### Option C: postgres.js 4 (rejected)

- **Raised by:** author
- **Summary:** 4.3.0, published on 2026-12-08, passes the version age. 4.4.0
  survives the four closed connections replayed, and its `reserve()` answers.
- **Strengths:** it removes the guard, and makes Option B safe.
- **Costs:** its notes say the server decides the type of each `Date`, and a
  `timestamp` column is read as UTC, in eight applications.
- **Rejection rationale:** it moves how dates are written to repair a refusal.
  When a session upgrades for its own reasons, it deletes
  `closed-connection.adapter.ts`.

### Option D: the connector AWS publishes for postgres.js (rejected)

- **Raised by:** author
- **Summary:** `@aws/aurora-dsql-postgresjs-connector` 0.4.0.
- **Strengths:** maintained by AWS, and signs the password.
- **Costs:** a new dependency in eight applications.
- **Rejection rationale:** `dist/index.mjs`, lines 244 and 355 to 370, runs
  `sql.begin` again through the pool for `OC000` and `OC001` alike, after a wait,
  and leaves a lone read refused.

### Option E: do nothing (rejected)

- **Raised by:** author
- **Summary:** five attempts with waits, on a pool of four connections.
- **Strengths:** no request answered 500 for it from 2026-12-24 to 2026-12-31.
- **Costs:** 1.5 s for a read that meets four outdated connections.
- **Rejection rationale:** a refused sweep takes 192 ms against 91 ms, and a
  closed transaction ends the process.

## Scores

|             | A | B | C | D | E |
|---|---|---|---|---|---|
| Refused reads and time | ✓ 0 of 10, 27 ms | ✓ 0 of 10, 17 to 24 ms | ✓ as B | ✗ a lone read is refused | ✗ 0 of 10, 1,516 ms |
| Closed connection | ✓ one request fails | ✗ the process ends | ✓ one request fails | ✗ the process ends (inferred, same library) | ✗ the process ends |
| Dates keep their form | ✓ | ✓ | ✗ typed by the server | ✓ | ✓ |
| Little code of ours | ✓ a guard | ✗ whole transactions | ✗ whole transactions | ✓ | ✓ |

## Implementation pointers

- Spec: docs/dantotsus/the-read-every-deploy-could-break.md
- Commit: the commit adding this file
- Files: `packages/shared/persistence/database/conflict-abort.core.ts`, `packages/shared/persistence/database/closed-connection.adapter.ts`, `packages/shared/persistence/database/database-reader.client.ts`
- Related ADRs: ADR-2026-11-29T1315 (one shared client)
