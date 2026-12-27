# Invariants of pragma, in `api/src/mcp`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/pragma/`.

## Tool

- Every write an assistant makes is made by the member who allowed it.
Held by: `api/src/takes/takes-tools.controller.test.ts` › signs an upload, then records the take as the granting member
- A tool that changes a row takes what the assistant read of each field it changes.
  The later of two changes of one field is refused.
Held by: `seen-change-tools.test.ts` › $tool refuses the later of two changes of $conflicting typed over what both read, $arriving
- The wide event of a tool call refused for such a conflict names the fields that
  conflicted.
Held by: `mcp-server.adapter.test.ts` › answers a change its author did not see as a refusal, and says on the wide event which field conflicted
- An assistant that gives a member an instrument keeps the one another member
  gave meanwhile, when it names the instruments it read.
Held by: `seen-change-tools.test.ts` › keeps the instrument an assistant gave a member and the one given meanwhile
