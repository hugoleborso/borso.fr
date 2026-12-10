# Invariants of talos, in `api/src/birthdays`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/talos/`.

## Birthdays

- The days left are counted from today, even when the list was written on an
  earlier day, and a birthday that has passed is dropped.

Held by: `birthdays.core.test.ts` › moves the counts to today when the state dates from an earlier day, dropping past birthdays
