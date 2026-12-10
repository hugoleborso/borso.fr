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
- A tab only listens. Anything it sends changes nothing.
Held by: `realtime.controller.test.ts` › forgets a connection on disconnect and touches nothing on any other route
- A preview's copy of production holds no connection.
Held by: `cdk/test/stack.test.ts` › clones prod into a preview with its passwords and its takes, but no passkey, no avatar key, no concert registration, and no push subscription or key pair
