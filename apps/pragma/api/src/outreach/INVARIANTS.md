# Invariants of pragma, in `api/src/outreach`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/pragma/`.

## Outreach template

- The band has one pitch. Saving it again replaces it.

Held by: `outreach.controller.test.ts` › overwrites the single template row rather than adding a second one

- Until someone saves a pitch, a member copies the default one.

Held by: `site/src/routes/bars/outreach-message.core.test.ts` › falls back when nothing was ever saved

- A copied message names the bar, and is signed with the phone and email of
  the member who copies it.

Held by: `site/src/routes/bars/outreach-message.core.test.ts` › names the bar and signs with the member contact details
