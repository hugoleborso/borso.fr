# Invariants of talos, in `api/src/focus`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/talos/`.

## Focus

- The focus holds eight items at most; three are recommended, and the PWA flags a fourth.
Held by: `focus.controller.test.ts` › refuses a ninth item with a French message, and keeps the stored focus

## Focus candidate

- Talos only reads the focus candidates and never writes them.
Held by: `focus.controller.test.ts` › never writes the candidates through %s
