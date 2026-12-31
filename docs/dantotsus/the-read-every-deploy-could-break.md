---
date: 2026-12-31
introduced-at: conception
detected-at: production
severity: medium
related-pr: '#261'
fix-commits: [self]
eradication-kind: check
eradication-paths: [packages/shared/persistence/database/conflict-abort.core.ts, packages/shared/persistence/database/closed-connection.adapter.ts, packages/shared/persistence/database/database-reader.client.ts, packages/shared/account-handling/signing-secret.repository.ts, .oxlintrc.json, scripts/gates/one-client-of-dsql.gate.ts]
time-to-detect: days
tags: [dsql, pragma, last-loop-lepin, deploy, concurrency, sentry]
zone: packages/shared/persistence/database/conflict-abort.core.ts
recurs: [a-merge-raced-its-own-preview-teardown]
---

# Pragma and Last Loop: a page that only reads answers 500 after a schema change instead of 200

## User impact

The page of a musician shows an error when a preview has just created or deleted
its schema on the database production shares.

| Moment | Seen | Expected |
| --- | --- | --- |
| 3 and 4 November, Pragma | 15 answers 500 (BORSOFR-1, 2, 6, 8, counted in Sentry on 4 November) | 200 |
| 14 November, 21:21:23, Pragma (BORSOFR-N) | `GET /api/sessions` and `GET /api/realtime/ticket` answer 500 after three refusals in 61 ms. The next request of the site, 1.24 s later, gets 200 | 200 at once |
| 16 December, Last Loop (BORSOFR-16) | The sweep of the registrations fails after five refusals in 1.54 s | It settles the seats |
| 24 to 31 December, both | 42 requests, socket messages and sweeps refused at least once, none failed. A refused sweep takes 192 ms at the median, 91 ms without a refusal (`scripts/database/refused-statements.sh`) | The time of a sweep without a refusal |

The state has no duration. It lasts until each old connection has run its next
statement. The sweep runs each minute, and none of the 23 refused ones was
refused again a minute later (measured, 24 to 31 December).

## Causal chain

- `GET /api/sessions` answers 500 after three refusals, instead of 200.
  - because each attempt leaves through the pool, which hands it to the
    connection idle for the longest time. This is the line of defect:

    ```ts
    return (...statement: Parameters<Client['unsafe']>) =>
      retryingStatement(() => target.unsafe(...statement));
    ```

    and because each of the ten connections of that pool holds the old schema,
    and refuses its next statement once. That is how Aurora DSQL works.

    - because `retryingConflictAbortsOf` gives `OC001` the retry of `OC000`,
      which receives the statement and never the connection:

      ```ts
      const CONFLICT_ABORT_CODES = new Set(['OC000', 'OC001', '40001']);
      ```

      - because its author believed that `OC001` is the refusal of `OC000`: a
        statement that lost to another transaction, and wins once it runs again.

**Trigger.** Ten connections are open, a preview finishes its schema, the page
reads. `apps/pragma/api/src/database/client.test.ts` replays it.

## Root cause of occurrence

*Thought `OC001` says « this statement lost to another transaction », so running
it again anywhere is enough. Actually `OC001` says « this connection holds the
old schema », so running it again is only sure on a connection that has read the
new one.* (Man)

[AWS, DDL and distributed transactions](https://docs.aws.amazon.com/aurora-dsql/latest/userguide/working-with-ddl.html), read on 31 December:

> a session that has been idle might still be operating with a stale catalog
> version. On retry, the session refreshes its catalog cache and the transaction
> typically succeeds.

The two refusals carry the same SQLSTATE, `40001`. The retry was written on 24
October for two writes to one setlist (`d117a320b`), and `06abedfd9` wrapped the
whole client in it on 5 November, adding `OC001` to the list. The entry of 4
November wrote why: « The refused attempt committed nothing, so running it again
is safe ». True of `OC000`, and silent on the connection.

Replayed on ten outdated connections: the two reads of 14 November met six
refusals on six connections, and both answered 500.

## Detection failure causes

- **Test of the retry:** its stand-in refused one statement in all, whichever
  connection sent it. A second attempt passed anywhere, so the test held the
  belief of the code.
- **Local Postgres and CI:** Postgres never answers `OC001`.
- **Plan of 14 November:** it read the 1.24 s as the length of the outage and
  added waits. 1 s of it was the wait of the site before it asks again.
- **Monitoring:** a refusal the retry absorbs ends as `success`.

## Options

Median of ten runs, every connection outdated, on a local Postgres standing for
Aurora DSQL.

| Option | Seen at | Result |
| --- | --- | --- |
| Leave it: five attempts with waits, pool of four | ours, live since 22 December | 0 of 10 refused, 1,516 ms. 45 of 45 refused when the schema changes every 175 ms. A transaction whose connection closes ends the process |
| Hold the refused connection with `reserve()` | [AWS, Concurrency control](https://docs.aws.amazon.com/aurora-dsql/latest/userguide/working-with-concurrency-control.html), « when possible, start the new transaction on the same connection » | 0 of 10, 17 to 24 ms. `reserve()` of postgres.js 3.4.9 never answers on a pool with nothing open, and the process ends when the held connection closes |
| postgres.js 4 | [its releases](https://github.com/porsager/postgres/releases) | Both faults of `reserve()` are gone in 4.4.0. The server decides how each date is written, in eight applications |
| The connector of AWS for postgres.js | `@aws/aurora-dsql-postgresjs-connector` 0.4.0, read | It runs `begin` again through the pool after a wait, and never a lone read |
| Remove the waits only | ours | 0 of 10, 41 ms. 32 of 45 refused when the schema changes every 175 ms |
| A connection opened for the statement refused twice (chosen) | ours | 0 of 10, 27 ms. 0 of 45, 21 ms |

## Countermeasure

A statement refused for a schema change runs again at once. After a second
refusal it runs on a connection opened for it, which has read the new schema,
and that connection is closed after the answer. A transaction runs again whole.
`OC000` keeps its waits. The pool goes back from four connections to ten.

When the database closes the connection during the second run, that request
fails and the next ones answer, for a read, a transaction and a nested one. The
code live until then ended the process on a transaction.

ADR-2026-12-31T1148 holds the choice. In Pragma behind the stand-in, 39 requests
followed one schema change, Aurora DSQL's stand-in refused ten statements, and
no request failed.

## Eradication

A retry an application writes neither sends a refused statement back through the
pool nor hides the refusal, for four reasons.

- It cannot open a client. `buildDatabaseReader` is the one way to the database,
  and `one-client-of-dsql` refuses a file that loads the driver.
- The client it receives holds four members: `unsafe` and `begin`, whose retry
  gives `OC001` a connection that has read the schema, `options` and `end`, which
  send no statement. Drizzle sends everything through the first two. The other
  members of postgres.js are gone from the type and from the object, so `tsc`
  refuses them, and a cast that silences `tsc` meets an error before a statement
  leaves.
- What it does with the error decides nothing. The client notes each failure as
  the database answers it, and judges the transaction on the first refusal,
  before the commit.
- It has no other way to learn the refusal. A statement of a transaction holds
  `then`, `values` and `cancel`, in its type and in the object, and `values`
  answers something that can only be awaited.

A first version of this repair handed out every member of postgres.js, and
covered two. Ten calls each, every connection outdated, on a local Postgres
standing for Aurora DSQL:

| Call | First version | Now |
| --- | --- | --- |
| `db.execute`, `db.transaction`, `$client.unsafe`, `$client.begin` | 10 of 10 answered | 10 of 10 answered |
| `` $client`select …` ``, `$client.file`, `$client.reserve` | 10 of 10 refused by the database | refused by `tsc`, and nothing is sent |
| Five attempts of the author around the template or `file` | 10 of 10 refused by the database | refused by `tsc`, and nothing is sent |
| A transaction kept after its commit, then `savepoint` | no answer after 2 s | « this transaction has ended, so it sends nothing » |

Three repairs in a row each closed one more way to write the retry, because all
three rested on one premise: the error the work of a transaction ends with is the
error the database gave. The code of the application sits between the two. A retry
around one statement of a transaction met `25P02`, « current transaction is
aborted », which took the place of `OC001`. postgres.js puts the first error back
in that case, but only when it reads a `PostgresError`, and Drizzle wraps it. The
client now notes the refusal on the promise of the statement, before the
application reads it. Ten calls each in Skull King and in Last Loop, same results in both:

| What the work does with the refusal | Before | Now |
| --- | --- | --- |
| Nothing, or a retry around the whole transaction | 10 of 10 answered | 10 of 10 answered |
| `retryOnConflictAbort` or a loop around the statement | 10 of 10 fail on `25P02` | 10 of 10 answered |
| Throws an error of its own | 10 of 10 fail on that error | 10 of 10 answered |
| Swallows it around a nested transaction that writes | answered, 10 rows kept of 20 | answered, 20 of 20 |
| Never awaits the statement | answered, no row kept of 10 | 10 of 10 fail, saying so |

That fourth repair still handed out the whole statement of postgres.js, and three
of its members keep the refusal away from that promise. `cursor` replaces the
`reject` of the statement (`src/query.js`, lines 94 to 101). `readable` and
`writable` settle the promise with a stream, and the refusal then goes to the
stream (`src/connection.js`, lines 390 to 394 and 857 to 882). Ten calls each on
a local Postgres, every connection outdated, one row written before, the error
caught by the author:

| Member of `transaction.unsafe(…)` | Before | Now |
| --- | --- | --- |
| `await`, `values()` | 10 rows kept of 10 | 10 of 10 |
| `cursor(100)` page by page, also after `values()` or `raw()` | answered, no row kept of 10 | refused by `tsc`, and not in the object |
| `readable()` on a `copy … to stdout` | the process ends at the first refusal | refused by `tsc`, and not in the object |
| `writable()` on a `copy … from stdin` | no answer after 60 s | refused by `tsc`, and not in the object |
| `cursor` with a callback, `forEach`, `describe`, `raw`, `simple`, `execute`, `catch` | 10 rows kept of 10 | refused by `tsc`, and not in the object |
| `cancel()` | carries no refusal | kept: Talos stops a statement after 10 s with it |
| A statement created inside and first awaited after the commit | sent outside its transaction, 10 of 10 refused | « this transaction has ended, so it sends nothing » |

Whether Aurora DSQL accepts `copy` was not tried. A read page by page has no
replacement in the shared client, and no file of the repository calls `.cursor(`.

A statement is no longer a `Promise` for the lint, so `no-floating-promises` now
reads every thenable (`checkThenables`). It still refuses a statement nobody
awaits, and found no other one in the repository.

A write never runs twice where its first run may be committed. The refusal is
thrown before the commit is sent, so postgres.js rolls back first. A refusal
noted after that point fails the transaction with an error no retry accepts, and
so does a connection the database closes during the commit: replayed, one run
reached the commit. What the work does outside its transaction has no such
guarantee. A loop with no limit that retries any error still never ends.

Removing `retryOnConflictAbort` was tried and dropped. A loop written by hand
fails the same way without it, and Skull King answers 500 instead of 200 to a
write that seven other phones make lose, because the client stops at five
attempts.

`retryingConflictAborts` is gone too. It ran a statement again without knowing
its connection. Its one caller, the claim of the signing secret, reads and writes
through the client that already runs each statement again.

The stand-in of the tests refuses once per connection, as Aurora DSQL does, and
no test may write another. The narrower rule of `app-registration.gate.ts` on
`drizzle(` is gone.

**Reference:** the commit rewriting this file.

```diff
-  await wait(conflictRetryDelayAfter(attempt));
-  return await retryingConflictAborts(write, wait, attempt + 1);
+  const connection = again.openConnection();
+  return await runUntilAnswered(run, { ...next, client: connection.client }, again);

+      throwFirstRefusal(state.failures);

-          return statement;
+          return handingOnlyItsAnswer(statement, refuseOnceEnded);

-      return Reflect.get(target, property, receiver);
+      return MEMBERS_THAT_SEND_NO_STATEMENT.has(property)
+        ? Reflect.get(target, property, receiver)
+        : undefined;
```

`git grep -nE "from 'postgres'|dsql-signer'|drizzle-orm/postgres-js'"` finds three
other clients outside the tests. The migration runner and the reader of agents each open one
connection for one run, and `local-schema.setup.ts` never meets Aurora DSQL.

| Way | Run | Result |
| --- | --- | --- |
| answers a read, its date as the text Drizzle reads on every connection | `apps/pragma/api/src/database/client.test.ts` | refused |
| commits a transaction, run again whole | `apps/pragma/api/src/database/client.test.ts` | refused |
| commits a transaction whose author sends the refused statement again | `apps/pragma/api/src/database/client.test.ts` | refused |
| rolls back with the first refusal when it %s, and never commits | `packages/shared/persistence/database/closed-connection.adapter.test.ts` | refused |
| fails a transaction whose refused statement nobody awaited, with an error no retry runs again | `packages/shared/persistence/database/closed-connection.adapter.test.ts` | refused |
| hands a statement of a transaction with no reading the client would not hear refused | `apps/pragma/api/src/database/client.test.ts` | refused |
| hands a statement that is awaited, read as values or cancelled, and nothing else postgres.js offers | `packages/shared/persistence/database/closed-connection.adapter.test.ts` | refused |
| sends no statement of a transaction first awaited after its commit | `apps/pragma/api/src/database/client.test.ts` | refused |
| fails only the request whose connection the database closes, and answers the next ones | `apps/pragma/api/src/database/client.test.ts` | refused |
| holds no other way postgres.js offers to send a statement | `packages/shared/persistence/database/database-reader.client.test.ts` | refused |
| refuses the ways round its retry, in the types and when the types are silenced | `packages/shared/persistence/database/database-reader.client.test.ts` | refused |
| refuses a statement and a nested part of a transaction kept after its commit | `packages/shared/persistence/database/closed-connection.adapter.test.ts` | refused |
| a refusal that one retry on any connection clears | `scripts/gates/planted-defects.test.ts` | refused |
| a client opened from the driver | `scripts/gates/planted-defects.test.ts` | refused |
| a client Drizzle opens from an address | `scripts/gates/planted-defects.test.ts` | refused |
| a client loaded later | `scripts/gates/planted-defects.test.ts` | refused |
| a client loaded by require | `scripts/gates/planted-defects.test.ts` | refused |
| a driver handed on by another file | `scripts/gates/planted-defects.test.ts` | refused |
| a second client beside the shared one | `scripts/gates/planted-defects.test.ts` | refused |
