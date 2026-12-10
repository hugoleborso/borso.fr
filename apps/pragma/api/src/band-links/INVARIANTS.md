# Invariants of pragma, in `api/src/band-links`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/pragma/`.

## Band link

- Every signed-in member adds and lists the band's links.

Held by: `band-links.controller.test.ts` › lets any member add a link and lists the links oldest first

- A signed-in member deletes a link.

Held by: `band-links.controller.test.ts` › deletes a link once, then answers that it is not found

- A request on the band's links with no session is refused.

Held by: `band-links.controller.test.ts` › rejects every verb without a session cookie

- The server keeps a link only with an https address, so a link can never run
  a script or load over plain http.

Held by: `band-links.controller.test.ts` › refuses an address that is not https and keeps nothing

- The form refuses an address that is not https.

Held by: `site/src/components/organisms/BandLinksSection.test.tsx` › refuses an address that is not https and sends nothing

- A create sent twice keeps one link.

Held by: `band-links.controller.test.ts` › answers the same link when a create is retried with the same id

- Links are listed oldest first, so a new one lands last.

Held by: `band-links.controller.test.ts` › lets any member add a link and lists the links oldest first

- A link opens in a new tab.

Held by: `site/src/components/organisms/BandLinksSection.test.tsx` › opens each link in a new tab and names its host

- A link is deleted only once the member confirms.

Held by: `site/src/components/organisms/BandLinksSection.test.tsx` › deletes a link only once the member confirms
