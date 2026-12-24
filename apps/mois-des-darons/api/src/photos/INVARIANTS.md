# Invariants of mois-des-darons, in `api/src/photos`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/mois-des-darons/`.

## Photo

- A member uses only a photo they uploaded themselves, and only for the purpose
  it was signed for, so nobody reads a private proof by attaching it to
  something of their own.
Held by: `photos.controller.test.ts` › refuses the photo of another member and a proof used as a portrait
- An upload address takes one size and one type, and an answer is always read as
  a JPEG.
Held by: `s3-photo-store.adapter.test.ts` › signs an upload for one key, one size and one type, for a short time

## Portrait

- Any signed-in member sees a portrait, and a visitor sees none.
Held by: `photos.controller.test.ts` › shows the portrait to every member and to no visitor
