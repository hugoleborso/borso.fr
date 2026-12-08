# Invariants of talos, in `api/src/topics`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/talos/`.

## Topic

- The state `sujets` reads as no topic when it is missing, is not JSON or holds no list of `sujets`. A topic without `page` or `titre` is dropped, and the others keep the order of the state.
Held by: `api/src/topics/topics.core.test.ts` › answers no topic when the state is missing or unreadable
Held by: `api/src/topics/topics.core.test.ts` › drops a topic without a page or a title and keeps the order of the state
- An entry of `engagements` loses a trailing `.md`, so it compares with the `path` of a commitment.
Held by: `api/src/topics/topics.core.test.ts` › reads commitments without their markdown extension, and a non-list as none
- Read only. The app never writes the state.
Held by: `api/src/topics/topics.controller.test.ts` › answers 404 to a POST, a PUT and a DELETE and leaves the state as written
