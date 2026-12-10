# Invariants of talos, in `api/src/topics`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/talos/`.

## Topic

- A missing or unreadable list of topics shows no topic. A topic without a page
  or a title is dropped, and the others keep their order.

Held by: `api/src/topics/topics.core.test.ts` › answers no topic when the state is missing or unreadable
Held by: `api/src/topics/topics.core.test.ts` › drops a topic without a page or a title and keeps the order of the state

- A topic's commitments match the commitments they name, whether or not the
  name carries the file extension.

Held by: `api/src/topics/topics.core.test.ts` › reads commitments without their markdown extension, and a non-list as none

- Talos only reads the topics and never writes them.

Held by: `api/src/topics/topics.controller.test.ts` › answers 404 to a POST, a PUT and a DELETE and leaves the state as written
