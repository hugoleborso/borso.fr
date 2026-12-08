# Delete a commitment

The owner can delete a commitment from the Talos PWA. Today a commitment can only be closed with a status (`fait`, `annule`, `abandonne`). A commitment written by mistake, or a duplicate, stays in the memory forever.

## Who it is for

The owner of Talos, on his phone. The agents read the same memory, so a deleted commitment also leaves `/context` and `/lint`.

## Behaviours

### API, `POST /api/agent/changes`

- A new operation `commitment.delete { slug }`, validated by Zod like the others (`slug` is a non-empty slug).
- An unknown slug answers 404 `{ error }`, like `commitment.status`.
- The `memory_commitment` row is deleted. It is not a soft delete.
- Every relation whose `from_slug` or `to_slug` is the commitment's slug is deleted with it. A relation left behind would point at nothing, and `/lint` would report it as `broken-link`.
- Every todo whose `commitment_slug` is the slug keeps living, with `commitment_slug` set to null.
- One `memory_event` is written, with `operation: "commitment.delete"`, `object_type` the commitment's, `object_id` the slug, `after: null`. Its `before` is the whole deleted row, plus `relations` (the deleted relation rows) and `todoIds` (the ids of the unlinked todos). With these the commitment can be rebuilt from the history.
- The result status is `deleted`.

### PWA

- `DELETE /api/commitments/:path` deletes the commitment through `commitment.delete`, with `actor: "pwa"`. A path that names no commitment answers 404.
- The commitment page (`/commitments/<path>`) shows a « Supprimer » button, styled like the todo page's. A tap shows an inline confirmation, « Supprimer cet engagement ? », with « Supprimer » and « Annuler », the same confirmation the draft card uses. Confirming deletes the commitment and goes back. A page opened directly, with no screen behind it in the app, lands on « Engagements » instead.
- In the lists (« Engagements » and the awaited commitments of the Todo screen « Par sujet »), the long press action sheet offers « Supprimer », as a todo row's sheet does. Selecting it opens a second sheet titled « Supprimer cet engagement ? » whose single action is « Supprimer ». Closing it cancels.
- After deletion, the commitment leaves the lists at once (optimistic update), the commitment counts of the day overview are refetched, and a toast says « Engagement supprimé ». A failure restores the list and shows an error toast.
- Every text the feature adds to the site goes through i18n (`fr.json`). An error toast shows the API's message when there is one, as every Talos failure toast does (`site/src/lib/toast.core.ts`), and the API's messages live in `api/src/helpers/errors/talos-error.types.ts`.

## Out of scope

- Creating a commitment from the PWA. The agents write commitments (`apps/talos/PRODUCT.md`), and the owner decided on 2026-12-08 that the « Engagements » screen keeps no create path.
- Undo from a toast. The deletion is permanent, which is why it asks for a confirmation. The history event keeps what is needed to rebuild it by hand.
- Wikilinks `[[engagements/…]]` in other pages' bodies are left as written.
- The contract of the talos repository (`docs/contrat-api-memoire.md`) is updated separately.

## Evidence

- Vitest: the operation (schema, service with a real database test where the repository has one), the PWA route, the query hook and the two UI entry points.
- `/visual-validation` at 375 px on the commitment page and the action sheet.
