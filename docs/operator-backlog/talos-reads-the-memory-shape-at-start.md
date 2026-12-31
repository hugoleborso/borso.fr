---
status: open
found-in: 'claude/eager-goodall-tfd7ny'
right: 'write access to the talos repository'
---

# Print the shape of the memory at the start of each Talos session

`GET /api/agent/shape` serves every table with its columns, every operation with
its fields, the verbs and the state keys. Nothing prints it yet, so the assistant
still guesses names. Do this once the route is deployed.

1. Add the command `formes` to `talos.py`. It prints the `markdown` of
   `GET /api/agent/shape`.
2. Add `talos.py formes` as a SessionStart hook of its own, because Claude Code
   cuts each hook at 10,000 characters.
3. Delete `docs/contrat-api-memoire.md`, and every table name, ready query and
   field list from the Markdown files. A skill says what to read in French.
4. Add `scripts/tests/test_formes.py`. It fails when a Markdown file names a
   `memory_` table, writes a query or lists the fields of an operation, and when
   the start hooks do not print the shape.

The patch was written and tested on a copy at commit `684e42b`, 289 tests passed.
The kaizen page of this defect shows it whole.

## Done when

- A session starts with the tables in its context, below 10,000 characters.
- `cd scripts && python3 -m unittest` passes, and fails once a ready query is
  planted in a skill.
