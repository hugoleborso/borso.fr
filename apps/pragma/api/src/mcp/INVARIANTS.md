# Invariants of pragma, in `api/src/mcp`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/pragma/`.

## Tool

- Only an assistant a member allowed can call a tool. A call without a valid
  token is refused.

Held by: `mcp.controller.test.ts` › answers 401 with the protected resource metadata address to a call without a valid token

- A call after the member revokes the assistant is refused.

Held by: `mcp.controller.test.ts` › stops answering once the member revokes the grant on the Account page

- A call after the member changes password is refused.

Held by: `mcp.controller.test.ts` › stops answering once the member resets their password

- Every write an assistant makes is made by the member who allowed it.

Held by: `api/src/takes/takes-tools.controller.test.ts` › signs an upload, then records the take as the granting member

- The other members are told of a write an assistant makes, as of a change
  made in the app.

Held by: `api/src/setlists/setlists-tools.controller.test.ts` › pushes each setlist change to the other members only

- Each call stands alone. Two assistants can work at once, and nothing is kept
  between calls.

Held by: `mcp.controller.test.ts` › lists every served tool, advertises tools only, and serves two clients at once with no session

- A name that could mean several things is refused with every candidate, so
  an assistant never acts on a guess.

Held by: `tool-refusal.core.test.ts` › lists every candidate of an ambiguous reference

- A tool refuses with the same reason the app gets for the same action.

Held by: `mcp-server.adapter.test.ts` › answers a refusal as a tool error carrying the route error body

- Creating something without a field the app requires is refused, and the
  refusal names the field.

Held by: `api/src/sessions/sessions-tools.controller.test.ts` › creates a concert with the fields the route requires

- An unexpected failure answers an internal error and never shows what was
  thrown.

Held by: `mcp-server.adapter.test.ts` › reports a thrown tool as McpToolFailed and answers an internal error

- Every action of the app has a tool, unless it is left out.

Held by: `tool-coverage.test.ts` › serves a tool for every mounted route that is not excluded with a reason

- Every action left out of the tools has a written reason.

Held by: `tool-coverage.core.test.ts` › gives every excluded route a written reason

- A tool for an action that is gone fails.

Held by: `tool-coverage.test.ts` › maps every tool to a route that is mounted

- A reason left over for an action that is gone fails.

Held by: `tool-coverage.test.ts` › keeps no exclusion for a route that is no longer mounted

- The tool list stays within a fixed budget, so an assistant does not spend
  its memory on it.

Held by: `tool-budget.test.ts` › keeps the tool list an assistant reads before any call within its budget

- Each typical band task stays within a fixed budget of calls and characters.

Held by: `tool-budget.test.ts` › answers each typical band task within its budget of calls and characters

- An assistant reads what the band wrote about moving from one song to the
  next, and never writes it.

Held by: `api/src/setlists/setlists-tools.controller.test.ts` › reads what the band wrote about each transition into the next song, which the tools never write

- An assistant changes only the contact details of the member who allowed it.

Held by: `api/src/me/me-tools.controller.test.ts` › reads the granting member, and changes only their own contact details

- An assistant's change of contact details is refused when empty or when it
  names a detail the app does not know.

Held by: `api/src/me/me-tools.controller.test.ts` › refuses an empty update, and a key it does not know
