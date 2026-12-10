# Invariants of pragma, in `api/src/mcp`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/pragma/`.

## Tool

- Only an assistant a member allowed can call a tool. A call without a valid
  token is refused, and so is one after the member revokes the assistant or
  changes password.

Held by: `api/src/mcp/mcp.controller.test.ts` › answers 401 with the protected resource metadata address to a call without a valid token
Held by: `api/src/mcp/mcp.controller.test.ts` › stops answering once the member revokes the grant on the Account page
Held by: `api/src/mcp/mcp.controller.test.ts` › stops answering once the member resets their password
Held by: `api/src/mcp/mcp.controller.test.ts` › stops answering once the access token is an hour old

- Every write an assistant makes is made by the member who allowed it, and
  the other members are told of it as of a change made in the app.

Held by: `api/src/setlists/setlists-tools.controller.test.ts` › pushes each setlist change to the other members only
Held by: `api/src/takes/takes-tools.controller.test.ts` › signs an upload, then records the take as the granting member
Held by: `api/src/improvements/improvements-tools.controller.test.ts` › proposes an improvement as the granting member, and lists whether that member voted for it

- Each call stands alone. Two assistants can work at once, and nothing is kept
  between calls.

Held by: `api/src/mcp/mcp.controller.test.ts` › lists every served tool, advertises tools only, and serves two clients at once with no session
Held by: `api/src/mcp/mcp.controller.test.ts` › refuses GET and DELETE, since the server keeps no stream and no session

- A name that could mean several things is refused with every candidate, so
  an assistant never acts on a guess.

Held by: `api/src/songs/songs-tools.controller.test.ts` › pages a long catalogue and names every song an ambiguous title could mean
Held by: `api/src/mcp/tool-refusal.core.test.ts` › lists every candidate of an ambiguous reference

- A tool refuses with the same reason the app gets for the same action.

Held by: `api/src/songs/songs-tools.controller.test.ts` › answers the refusal codes the routes answer
Held by: `api/src/mcp/mcp-server.adapter.test.ts` › answers a refusal as a tool error carrying the route error body

- Creating something without a field the app requires is refused, and the
  refusal names the field.

Held by: `api/src/sessions/sessions-tools.controller.test.ts` › creates a concert with the fields the route requires

- An unexpected failure answers an internal error and never shows what was
  thrown.

Held by: `api/src/mcp/tool-result.core.test.ts` › answers an internal error without the thrown message
Held by: `api/src/mcp/mcp-server.adapter.test.ts` › reports a thrown tool as McpToolFailed and answers an internal error

- Every action of the app has a tool, unless it is left out with a written
  reason. A tool for an action that is gone, or a reason left over, fails.

Held by: `api/src/mcp/tool-coverage.test.ts` › serves a tool for every mounted route that is not excluded with a reason
Held by: `api/src/mcp/tool-coverage.test.ts` › maps every tool to a route that is mounted
Held by: `api/src/mcp/tool-coverage.test.ts` › keeps no exclusion for a route that is no longer mounted
Held by: `api/src/mcp/tool-coverage.core.test.ts` › reports an exclusion that matches no mounted endpoint as stale
Held by: `api/src/mcp/tool-coverage.core.test.ts` › gives every excluded route a written reason

- The tool list and the answers to typical band tasks stay within a fixed
  budget, so an assistant does not spend its memory on them.

Held by: `api/src/mcp/tool-budget.test.ts` › keeps the tool list an assistant reads before any call within its budget
Held by: `api/src/mcp/tool-budget.test.ts` › answers each typical band task within its budget of calls and characters

- An assistant reads what the band wrote about moving from one song to the
  next, and never writes it.

Held by: `api/src/setlists/setlists-tools.controller.test.ts` › reads what the band wrote about each transition into the next song, which the tools never write

- An assistant changes only the contact details of the member who allowed it,
  and refuses an empty change or a detail it does not know.

Held by: `api/src/me/me-tools.controller.test.ts` › reads the granting member, and changes only their own contact details
Held by: `api/src/me/me-tools.controller.test.ts` › refuses an empty update, and a key it does not know
