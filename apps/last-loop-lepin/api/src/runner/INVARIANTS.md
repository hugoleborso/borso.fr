# Invariants of last-loop-lepin, in `api/src/runner`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/last-loop-lepin/`.

## Bib

- A runner needs a bib, a positive whole number.

Held by: `api/src/runner/runner.schema.test.ts` › needs a bib, because the boundary always knows the dossard
Held by: `api/src/runner/runner.schema.test.ts` › refuses a bib that is not a positive whole dossard

- Two runners of one edition never share a bib.

Held by: `api/src/runner/runner.core.test.ts` › rejects a bib already taken by another runner in the same edition

## Runner

- A runner's slug is unique inside one edition, even when two creations
  arrive at once.

Held by: `api/src/runner/runner.schema.test.ts` › is keyed by edition and slug, so a slug is unique inside one race
Held by: `api/src/runner/runner.controller.test.ts` › returns 409 on duplicate slug for the same edition
Held by: `api/src/runner/runner.service.test.ts` › createRunner answers RunnerAlreadyExistsError to the second of two simultaneous creates

- A slug never starts or ends with a dash.

Held by: `api/src/runner/runner.core.test.ts` › rejects a slug starting with a dash
Held by: `api/src/runner/runner.core.test.ts` › rejects a slug ending with a dash

- A runner with no photo, or a stage with no photo host, gets no photo link
  rather than a broken one.

Held by: `api/src/runner/runner.dto.utils.test.ts` › returns photoUrl=null when photoKey is null
Held by: `api/src/runner/runner.dto.utils.test.ts` › returns photoUrl=null when cdnHost is undefined
