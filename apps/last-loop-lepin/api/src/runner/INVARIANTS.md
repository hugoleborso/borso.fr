# Invariants of last-loop-lepin, in `api/src/runner`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/last-loop-lepin/`.

## Bib

- A runner needs a bib, a positive whole number.

Held by: `runner.schema.test.ts` › refuses a bib that is not a positive whole dossard

- Two runners of one edition never share a bib.

Held by: `runner.core.test.ts` › rejects a bib already taken by another runner in the same edition

## Runner

- A runner's slug is unique inside one edition, even when two creations
  arrive at once.

Held by: `runner.schema.test.ts` › is keyed by edition and slug, so a slug is unique inside one race

- A slug never starts or ends with a dash.

Held by: `runner.core.test.ts` › rejects a slug starting with a dash

- A runner with no photo, or a stage with no photo host, gets no photo link
  rather than a broken one.

Held by: `runner.dto.utils.test.ts` › returns photoUrl=null when photoKey is null
