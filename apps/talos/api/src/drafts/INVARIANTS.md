# Invariants of talos, in `api/src/drafts`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/talos/`.

## Draft

- The app writes `statut` and `envoye` only (`applyDraftStatus`), and deletes a draft through `draft.delete` (`DELETE /api/drafts/:slug`). The values `pret`, `envoye`, `abandonne` stay in French: they are data.
- Deleting a draft touches the memory only, never Gmail or Slack. An unknown draft or one already removed answers 404 `draft-not-found`. An agent `draft.delete` answers 404 for an unknown slug and `unchanged` without an event for a removed one.
Held by: `api/src/drafts/drafts.controller.test.ts` › DELETE /api/drafts/:slug
- A removed draft reads as absent from `GET /api/drafts`, `readyDraftCount` of `GET /api/today`, the draft screen, the agent's `GET /api/agent/page` and the listing of `etat/brouillons`. `GET /api/agent/export` keeps the row with `removed: true`.
Held by: `api/src/drafts/drafts.controller.test.ts` › flags the draft removed with one pwa event, and every reader then reads it as absent
- `draft.status` on a removed draft answers 404. `draft.upsert` on a removed slug writes the fields it carries and leaves `removed` true, so a deleted draft does not come back on its own.
Held by: `api/src/agent/agent.controller.test.ts` › refuses a status change on a removed draft, and keeps it removed through an upsert
