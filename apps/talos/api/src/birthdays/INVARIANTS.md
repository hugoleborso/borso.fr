# Invariants of talos, in `api/src/birthdays`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/talos/`.

## Birthdays

- `daysUntil` is moved to today from the day of `genere`, so a state written the day before still reads right, and a birthday that has passed is dropped.

Held by: `api/src/birthdays/birthdays.core.test.ts` › moves the counts to today when the state dates from an earlier day, dropping past birthdays
