# Invariants of pragma, in `api/src/band-links`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/pragma/`.

## Band link

- Every signed-in member lists, adds and deletes the band's links. A request
  with no session is refused.

Held by: `band-links.controller.test.ts` › lets any member add a link and lists the links oldest first

- A link opens only an https address, so it can never run a script or load
  over plain http. The form and the server refuse anything else.

Held by: `band-links.controller.test.ts` › refuses an address that is not https and keeps nothing

- A create sent twice keeps one link.

Held by: `band-links.controller.test.ts` › answers the same link when a create is retried with the same id

- Links are listed oldest first, so a new one lands last.

Held by: `band-links.controller.test.ts` › lets any member add a link and lists the links oldest first

- A link opens in a new tab, and is deleted only once the member confirms.

Held by: `site/src/components/organisms/BandLinksSection.test.tsx` › deletes a link only once the member confirms
