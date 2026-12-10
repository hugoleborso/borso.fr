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

- A write still answers when telling the tabs fails or runs late.

Held by: `realtime.controller.test.ts` › reports a send that fails and still answers the write

- A connection opens only with a valid ticket. A missing, expired or forged
  one is refused.

Held by: `realtime.controller.test.ts` › refuses a connection carrying no ticket

- A tab only listens. Anything it sends changes nothing.

Held by: `realtime.controller.test.ts` › forgets a connection on disconnect and touches nothing on any other route

- A connection is forgotten when the tab closes it or when it is gone.

Held by: `realtime.controller.test.ts` › forgets a connection API Gateway reports gone

- A preview's copy of production and the read-only reader never see a
  connection.

Held by: `cdk/test/stack.test.ts` › keeps the reader off every table holding a credential, a key, a secret address, a ballot token or a fan email

## Realtime ticket

- A ticket lives sixty seconds.

Held by: `realtime-ticket.utils.test.ts` › lives sixty seconds and not one millisecond more

- A ticket and a sign-in cookie never pass for each other, though one key
  signs both.

Held by: `realtime-ticket.utils.test.ts` › never lets a ticket pass as a session cookie
