# Invariants of talos, in `api/src/drafts`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/talos/`.

## Draft

- Deleting a draft touches the memory only, never the mail or chat it was
  written for. An unknown or already removed draft answers not found.

Held by: `drafts.controller.test.ts` › answers 404 for a draft already deleted, and writes no second event

- A removed draft reads as absent everywhere the owner or the agent looks.
  Only the full export keeps it, marked removed.

Held by: `drafts.controller.test.ts` › flags the draft removed with one pwa event, and every reader then reads it as absent

- A status change on a removed draft is refused, and rewriting it does not
  bring it back.

Held by: `api/src/agent/agent.controller.test.ts` › refuses a status change on a removed draft, and keeps it removed through an upsert
