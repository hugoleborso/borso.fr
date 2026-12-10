# Invariants of talos, in `api/src/routine`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/talos/`.

## Routine run

- A run's subject keeps at most 200 characters of what was fired. A run the
  assistant started carries its own id and the instruction.

Held by: `api/src/routine/routine-tools.controller.test.ts` › fires the routine with the run id and the instruction, and keeps the run
Held by: `api/src/routine/routine-tools.controller.test.ts` › keeps at most 200 characters of the fire text as the subject

- A run keeps the address of its Claude Code conversation only when it is a
  genuine Claude Code address, so no other link is ever shown.

Held by: `api/src/helpers/routine/routine-fire.core.test.ts` › keeps an address of Claude Code
Held by: `api/src/helpers/routine/routine-fire.core.test.ts` › stores nothing for %s

- A fire that fails, or that is skipped because no routine is set up, leaves
  no run.

Held by: `api/src/proposals/proposals.controller.test.ts` › commits the decision even when no routine is configured
Held by: `api/src/routine/routine-tools.controller.test.ts` › answers routine-fire-failed when the fire fails, and stores no run
