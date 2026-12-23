# Invariants of mois-des-darons, in `api/src/mcp`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/mois-des-darons/`.

## Tool

- A tool acts as the member who allowed the assistant, and their admin right is
  read again at each call.
Held by: `mcp.controller.test.ts` › end at the next call when the member loses the admin right
- An open vote shows an assistant only the own vote of its member. A log line
  holds the route of a tool and never its name, because the name would say how an
  admin voted.
Held by: `mcp.controller.test.ts` › shows an assistant only the own vote of its member, and no log says how one voted
- No tool returns a photo or its address, only whether the reader may see it.
Held by: `mcp.controller.test.ts` › appears to an assistant only as its access, never with an address
- Every route has a tool or a written reason to have none.
Held by: `tool-coverage.test.ts` › leave no route without a tool or a written reason to have none
- A tool refuses a field it does not read, so an assistant never believes it
  sent a photo.
Held by: `tool-coverage.test.ts` › refuse any field they do not read
- The list of tools and the answers to usual requests stay within a budget of
  characters, because every conversation pays for them.
Held by: `tool-budget.test.ts` › answers each usual request within its characters
