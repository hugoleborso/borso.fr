# Invariants of talos, in `api/src/mcp`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/talos/`.

## Assistant tool

- The connector serves exactly eighteen tools, the activation tool first.

Held by: `api/src/mcp/mcp.controller.test.ts` › lists exactly the eighteen tools, the activation first

- Every tool keeps its annotations, so starting a Claude Code session reaches
  the assistant as destructive and the owner is asked before each launch.

Held by: `api/src/mcp/mcp.controller.test.ts` › advertises the annotations of every tool

- A call without a valid, unexpired access token is refused with the address
  of the metadata that says how to get one. A valid call records the grant's
  last use.

Held by: `api/src/mcp/mcp.controller.test.ts` › answers 401 with the protected resource metadata address to a call without a valid token
Held by: `api/src/mcp/mcp.controller.test.ts` › records the last use of the grant on each call

- A refusal answers a tool error carrying its code. Any other failure is
  reported and answers an internal error.

Held by: `api/src/mcp/mcp.controller.test.ts` › answers a refusal as a tool error carrying its code
Held by: `api/src/mcp/mcp.controller.test.ts` › reports an unexpected failure and answers internal-error

- The tool list stays short enough for a voice model to read well, at most
  10,000 characters and two sentences per description.

Held by: `api/src/mcp/tool-budget.test.ts` › lists eighteen tools in at most 10000 characters, each described in two sentences at most

- A write through the connector is recorded as made by the connector, with
  the actor the model names.

Held by: `api/src/agent/memory-write-tools.controller.test.ts` › records the events of write_changes with token_name mcp and the actor the model sends
