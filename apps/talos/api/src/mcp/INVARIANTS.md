# Invariants of talos, in `api/src/mcp`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/talos/`.

## Assistant tool

- A write through the connector is recorded as made by the connector, with
  the actor the model names.
Held by: `api/src/agent/memory-write-tools.controller.test.ts` › records the events of write_changes with token_name mcp and the actor the model sends
