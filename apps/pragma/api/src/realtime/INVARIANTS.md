# Invariants of pragma, in `api/src/realtime`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/pragma/`.

## Realtime connection

- After a write, every open tab is told what changed, except the tab that
  made the write.

Held by: `api/src/realtime/realtime.controller.test.ts` › posts the root the write touched to every tab but the writer’s own

- A read, or a write the app refused, tells no tab anything.

Held by: `api/src/realtime/realtime.controller.test.ts` › posts nothing for a read or for a write the API refused

- A write still answers when telling the tabs fails or runs late.

Held by: `api/src/realtime/realtime.controller.test.ts` › reports a send that fails and still answers the write
Held by: `api/src/realtime/realtime.controller.test.ts` › reports a send that outlives its budget and answers the write without waiting for it

- A connection opens only with a valid ticket. A missing, expired or forged
  one is refused.

Held by: `api/src/realtime/realtime.controller.test.ts` › refuses a connection carrying no ticket
Held by: `api/src/realtime/realtime.controller.test.ts` › refuses a forged ticket
Held by: `api/src/realtime/realtime.controller.test.ts` › refuses an expired ticket

- A tab only listens. Anything it sends changes nothing.

Held by: `api/src/realtime/realtime.controller.test.ts` › forgets a connection on disconnect and touches nothing on any other route

- A connection is forgotten when the tab closes it or when it is gone.

Held by: `api/src/realtime/realtime.controller.test.ts` › forgets a connection on disconnect and touches nothing on any other route
Held by: `api/src/realtime/realtime.controller.test.ts` › forgets a connection API Gateway reports gone

- A preview's copy of production and the read-only reader never see a
  connection.

Held by: `cdk/test/stack.test.ts` › keeps the reader off every table holding a credential, a key, a secret address, a ballot token or a fan email
Held by: `cdk/test/stack.test.ts` › clones prod into a preview with its passwords and its takes, but no passkey, no avatar key, no concert registration, and no push subscription or key pair

## Realtime ticket

- A ticket lives sixty seconds.

Held by: `api/src/realtime/realtime-ticket.utils.test.ts` › lives sixty seconds and not one millisecond more

- A ticket and a sign-in cookie never pass for each other, though one key
  signs both.

Held by: `api/src/realtime/realtime-ticket.utils.test.ts` › never lets a session cookie open a socket
Held by: `api/src/realtime/realtime-ticket.utils.test.ts` › never lets a ticket pass as a session cookie
