# Invariants of pragma, in `api/src/band-links`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/pragma/`.

## Band link

- Every signed-in member lists, adds and deletes the band's links. A request
  with no session is refused.

Held by: `api/src/band-links/band-links.controller.test.ts` › rejects every verb without a session cookie
Held by: `api/src/band-links/band-links.controller.test.ts` › lets any member add a link and lists the links oldest first
Held by: `api/src/band-links/band-links.controller.test.ts` › deletes a link once, then answers that it is not found

- A link opens only an https address, so it can never run a script or load
  over plain http. The form and the server refuse anything else.

Held by: `api/src/band-links/band-links.controller.test.ts` › refuses an address that is not https and keeps nothing
Held by: `api/src/band-links/band-links.schema.test.ts` › refuses an http address, a blank label, an overlong label or address and an unknown field
Held by: `domain/band-link.core.test.ts` › refuses an http address, a script address and text that is not an address
Held by: `site/src/components/organisms/BandLinksSection.test.tsx` › refuses an address that is not https and sends nothing

- A create sent twice keeps one link.

Held by: `api/src/band-links/band-links.controller.test.ts` › answers the same link when a create is retried with the same id

- Links are listed oldest first, so a new one lands last.

Held by: `api/src/band-links/band-links.controller.test.ts` › lets any member add a link and lists the links oldest first

- A link opens in a new tab, and is deleted only once the member confirms.

Held by: `site/src/components/organisms/BandLinksSection.test.tsx` › opens each link in a new tab and names its host
Held by: `site/src/components/organisms/BandLinksSection.test.tsx` › deletes a link only once the member confirms
