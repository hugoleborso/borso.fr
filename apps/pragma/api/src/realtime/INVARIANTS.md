# Invariants of pragma, in `api/src/realtime`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/pragma/`.

## Realtime connection

- After a write, every open tab is told what changed, except the tab that
  made the write.

Held by: `realtime.controller.test.ts` › posts the root the write touched to every tab but the writer’s own

- A read, or a write the app refused, tells no tab anything.

Held by: `realtime.controller.test.ts` › posts nothing for a read or for a write the API refused

- A write still answers when telling the tabs fails.

Held by: `realtime.controller.test.ts` › reports a send that fails and still answers the write

- A write answers without waiting when telling the tabs runs late.

Held by: `realtime.controller.test.ts` › reports a send that outlives its budget and answers the write without waiting for it

- A connection without a ticket is refused.

Held by: `realtime.controller.test.ts` › refuses a connection carrying no ticket

- A connection with a forged ticket is refused.

Held by: `realtime.controller.test.ts` › refuses a forged ticket

- A connection with an expired ticket is refused.

Held by: `realtime.controller.test.ts` › refuses an expired ticket

- A tab only listens. Anything it sends changes nothing.

Held by: `realtime.controller.test.ts` › forgets a connection on disconnect and touches nothing on any other route

- A connection is forgotten when the tab closes it.

Held by: `realtime.controller.test.ts` › forgets a connection on disconnect and touches nothing on any other route

- A connection is forgotten when it is gone.

Held by: `realtime.controller.test.ts` › forgets a connection API Gateway reports gone

- The read-only reader never sees a connection.

Held by: `cdk/test/stack.test.ts` › keeps the reader off every table holding a credential, a key, a secret address, a ballot token or a fan email

- A preview's copy of production holds no connection.

Held by: `cdk/test/stack.test.ts` › clones prod into a preview with its passwords and its takes, but no passkey, no avatar key, no concert registration, and no push subscription or key pair

## Realtime ticket

- A ticket lives sixty seconds.

Held by: `realtime-ticket.utils.test.ts` › lives sixty seconds and not one millisecond more

- A sign-in cookie never opens a connection, though one key signs it and a
  ticket.

Held by: `realtime-ticket.utils.test.ts` › never lets a session cookie open a socket

- A ticket never passes as a sign-in cookie.

Held by: `realtime-ticket.utils.test.ts` › never lets a ticket pass as a session cookie
