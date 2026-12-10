# Invariants of talos, in `api/src/routine`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/talos/`.

## Routine run

- A run's subject keeps at most 200 characters of what was fired.

Held by: `routine-tools.controller.test.ts` › keeps at most 200 characters of the fire text as the subject

- A run the assistant started carries its own id and the instruction.

Held by: `routine-tools.controller.test.ts` › fires the routine with the run id and the instruction, and keeps the run

- A run keeps the address of its Claude Code conversation.

Held by: `api/src/helpers/routine/routine-fire.core.test.ts` › keeps an address of Claude Code

- Any address that is not a genuine Claude Code one is dropped, so no other
  link is ever shown.

Held by: `api/src/helpers/routine/routine-fire.core.test.ts` › stores nothing for %s

- A fire that fails leaves no run.

Held by: `routine-tools.controller.test.ts` › answers routine-fire-failed when the fire fails, and stores no run
