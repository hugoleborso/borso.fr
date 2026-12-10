# Invariants of pragma, in `api/src/uploads`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/pragma/`.

## Upload

- A chart file is a PDF or an image. Anything else is refused.

Held by: `uploads.controller.test.ts` › rejects an unsupported content type

- A chart file is at most 10 MiB.

Held by: `uploads.controller.test.ts` › rejects content-length over the 10 MiB ceiling

- An upload whose size was declared is refused by storage at any other size.

Held by: `uploads.adapter.test.ts` › signs the declared length, so S3 refuses a body of any other size

- An empty file name is refused, because it would open the whole bucket.

Held by: `uploads.schema.test.ts` › refuses an empty key, which would sign the bucket root

- A preview plays a take from production when it lacks its own copy.

Held by: `uploads.controller.test.ts` › signs a take absent from the preview bucket against the production bucket

- A preview may show a concert poster from production.

Held by: `uploads.core.test.ts` › lets a concert poster be read from production when the stage names a production bucket

- Every file other than a take or a poster stays in the preview's own storage.

Held by: `uploads.core.test.ts` › keeps every other object, and a key that only starts like a take, in the own bucket

- A preview never deletes a file from production.

Held by: `uploads.adapter.test.ts` › deletes from the own bucket only, even on a stage that reads takes from production
