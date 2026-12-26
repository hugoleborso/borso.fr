---
status: done
summary: The compositions, sketches, inspirations, improvements, bars, band links and the outreach message are read from the band on the phone, and their changes go through TanStack DB. Each works with no network, and an inspiration or a clip two members change in different fields keeps both changes.
artifacts:
  - apps/pragma/site/src/lib/queries/compositions.queries.ts
  - apps/pragma/site/src/lib/queries/sketches.queries.ts
  - apps/pragma/site/src/lib/queries/sketches.utils.ts
  - apps/pragma/site/src/lib/queries/inspirations.queries.ts
  - apps/pragma/site/src/lib/queries/improvements.queries.ts
  - apps/pragma/site/src/lib/queries/bars.queries.ts
  - apps/pragma/site/src/lib/queries/band-links.queries.ts
  - apps/pragma/site/src/lib/queries/outreach.queries.ts
  - apps/pragma/site/src/lib/queries/composition-change-requests.queries.ts
  - apps/pragma/site/src/lib/queries/band-page-change-requests.queries.ts
  - apps/pragma/domain/inspiration.core.ts
  - apps/pragma/api/src/inspirations/inspirations.schema.ts
  - apps/pragma/api/src/sketches/sketches.schema.ts
  - apps/pragma/api/src/compositions/compositions.schema.ts
---

**Checked:** 6,799 core tests and 736 end-to-end tests pass. Typecheck, oxlint, oxfmt and knip are clean. On the seeded local app at 375 px with the network cut, I created a composition, a lane, a bar, an improvement with a vote, a band link and an outreach message, and added the composition to the catalogue. Each showed at once, and the real API held all of them once the network returned.

**Unverified:** WebKit, and an installed app on an iPhone. The drag of a clip, and the edits and deletions of this slice, were tested in jsdom and not driven in a browser.

The plan says that the API already takes partial bodies. That was not so in two places, and the API changed there:

- **An inspiration** refused an edit that did not carry every field. It now takes the changed ones. The start and the end of a passage leave together, because the server checks one against the other.
- **A clip** refused a move that did not carry both its lane and its moment. It now takes either.

A third change of the API lets an offline change show under the identifier the server will keep, as slice 6 did. Adding a composition to the catalogue takes an optional `songId`. An app that sends none still works.

What a member sees that differs:

- A composition added to the catalogue with no network opens its song at once. Before, the button waited for the server.
- The number of sketches that use an inspiration follows the clips on the phone, so it changes with no network.
- A composition another member deletes leaves its page, which says that it cannot be found.
- A refused change says "The server refused a change." with Show and Drop, where these pages said "The change could not be saved. Try again."
- A form saved with nothing changed closes without a request.

For the next slices:

- **Slice 8.** With no network, the page of a song still says that the latest data could not be loaded, because its takes are not read from the band yet.
- **Slice 9.** `sketch-cache`, `inspiration-cache` and `replaceChangedFields` are gone. `settleTemporaryEntity` is left with `takes.queries.ts` only, and `replaceEntityById` with the passkeys.
- **Typed words.** A refusal reads what was typed from the `input` of its change when there is one. A request that carries typed words and also needs an `input` must repeat the words in it.
- **`jsonRequest` in the API tests** no longer sends a content type when there is no body, as the site does.
