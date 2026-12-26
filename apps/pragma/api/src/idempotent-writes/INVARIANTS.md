# Invariants of pragma, in `api/src/idempotent-writes`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/pragma/`.

## Idempotent write

- A write sent again under the same key is applied once, and gets the first
  answer.
Held by: `idempotent-writes.middleware.test.ts` › applies a write sent twice once, and answers the same both times
- Two sends of one write at the same moment apply once.
Held by: `idempotent-writes.middleware.test.ts` › applies once when two sends arrive together, and tells the second to come back
- A stored answer is served only to the member who sent the write.
Held by: `idempotent-writes.middleware.test.ts` › refuses the key to another member, and does not reach the stored answer signed out
- A visitor with no session gets their own stored answers, never another
  visitor's.
Held by: `idempotent-writes.middleware.test.ts` › serves a visitor their own stored answer, and no other visitor
- An answer that may change by itself, such as a server error or a rate
  limit, is never stored.
Held by: `idempotent-writes.middleware.test.ts` › does not keep the 500 of a handler that throws
- A write whose server died before answering runs again 30 seconds later. If
  it had been applied, it is applied twice. A row that names its identifier
  is still written once.
Held by: `idempotent-writes.middleware.test.ts` › runs again a write whose Lambda died, once 30 seconds have passed
- No write runs again while the first send may still be running.
Held by: `cdk/test/stack.test.ts` › waits longer than the API may run before it takes a write for abandoned
- An answer older than 30 days is deleted.
Held by: `idempotent-writes.middleware.test.ts` › forgets what is older than 30 days, and nothing younger
- What a member sent is deleted with the member.
Held by: `idempotent-writes.middleware.test.ts` › deletes what a member sent when the member is deleted
- A preview's copy of production holds no stored answer.
Held by: `cdk/test/stack.test.ts` › clones prod into a preview with its passwords and its takes, but no passkey, no avatar key, no concert registration, and no push subscription or key pair

## Kept write

- A write that holds a secret is never stored.
Held by: `idempotent-writes.middleware.test.ts` › stores nothing of a request that is not kept, even with the header
- Every write route is in one of two groups: the ones the site keeps for a
  signed-in member until sent, and the exceptions, each with a reason.
Held by: `kept-write-coverage.test.ts` › puts every write route in one group, so a new slice cannot ship without choosing
- A kept write never leaves without its key, so no caller sends one around
  the changes the phone keeps.
Held by: `site/src/lib/api.client.test.ts` › never leaves without the key of the change it belongs to
- What a visitor sends with their token, such as a vote or a registration
  change, is never kept on the phone.
Held by: `site/src/lib/api.client.test.ts` › keeps nothing of a visitor, whose token must not reach the disk
