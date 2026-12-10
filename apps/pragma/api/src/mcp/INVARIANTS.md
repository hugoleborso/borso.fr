# Invariants of pragma, in `api/src/mcp`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/pragma/`.

## Tool

- Every write an assistant makes is made by the member who allowed it.
Held by: `api/src/takes/takes-tools.controller.test.ts` › signs an upload, then records the take as the granting member
