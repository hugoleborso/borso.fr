# Invariants of pragma, in `api/src/uploads`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/pragma/`.

## Upload

- A chart file is a PDF or an image of at most 10 MiB. Anything else is
  refused.

Held by: `api/src/uploads/uploads.controller.test.ts` › rejects an unsupported content type
Held by: `api/src/uploads/uploads.controller.test.ts` › rejects content-length over the 10 MiB ceiling

- An upload whose size was declared is refused by storage at any other size.

Held by: `api/src/uploads/uploads.adapter.test.ts` › signs the declared length, so S3 refuses a body of any other size

- An empty file name is refused, because it would open the whole bucket.

Held by: `api/src/uploads/uploads.schema.test.ts` › refuses an empty key, which would sign the bucket root

- A preview plays a take or shows a concert poster from production when it
  lacks its own copy. Every other file stays in the preview's own storage.

Held by: `api/src/uploads/uploads.core.test.ts` › lets a concert poster be read from production when the stage names a production bucket
Held by: `api/src/uploads/uploads.core.test.ts` › keeps every other object, and a key that only starts like a take, in the own bucket
Held by: `api/src/uploads/uploads.controller.test.ts` › signs a take absent from the preview bucket against the production bucket

- A preview never deletes a file from production.

Held by: `api/src/uploads/uploads.adapter.test.ts` › deletes from the own bucket only, even on a stage that reads takes from production
