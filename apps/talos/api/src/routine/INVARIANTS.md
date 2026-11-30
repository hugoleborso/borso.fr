# Invariants of talos, in `api/src/routine`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/talos/`.

## Routine run

- `subject` is the proposal's memory slug, or for a `message` run the fired text cut to 200 characters. A run the assistant connector started has the subject `[mcp-run <id>] <instruction>` cut the same way, where `<id>` is the run's own id.
Held by: `api/src/routine/routine-tools.controller.test.ts` › fires the routine with the run id and the instruction, and keeps the run
Held by: `api/src/routine/routine-tools.controller.test.ts` › keeps at most 200 characters of the fire text as the subject
- `sessionUrl` is the address of the Claude Code conversation the fire created, kept only when it is `https://claude.ai/code/` followed by a plain path (`readSessionUrl`), `null` otherwise.
- A fire that fails, or that is skipped because no `fire-url` is set, leaves no run.
Held by: `api/src/proposals/proposals.controller.test.ts` › commits the decision even when no routine is configured
Held by: `api/src/routine/routine-tools.controller.test.ts` › answers routine-fire-failed when the fire fails, and stores no run
