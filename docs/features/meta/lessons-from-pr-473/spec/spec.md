# Fixes from the sweep of PR #473

The sweep of PR #473 (delete a commitment) found defects in talos, in the dev server and in a lint rule. This spec names what each fix must hold. The friction behind each is in [`../inventory.md`](../inventory.md).

## Who it is for

The owner of Talos on his phone, the agents that write to its memory, and the sessions that validate apps locally.

## Behaviours

### Talos PWA

- Escape, or any cancel of the native dialog, closes the long-press action sheet and the « Supprimer cet engagement ? » sheet. Closing deletes nothing. The sheets look as before, with no added control.
- When the deletion of a commitment answers 404, the commitment stays out of the list and the failure toast shows. Every other failure restores the row, as before.

### Talos memory API

- `todo.add` with a `commitmentSlug` that names no commitment answers 404 `commitment-not-found` and writes nothing from its batch.
- `todo.add` reads the commitment under the row lock `commitment.delete` takes, so the two running together never leave a todo linked to a deleted commitment.
- Restoring a removed todo (`POST /api/*todos/restorations`) whose line names a commitment that no longer exists brings the todo back with no commitment, instead of failing.

### Local development

- `scripts/dev-server.sh start talos` prints the database URL the API uses and one usable agent token for each of `lecture`, `build` and `mac`, and `/api/agent/*` accepts those tokens on the dev server.

### Shared code

- The client-address reader lives once, in `@borso/shared/http/client-address`, and the four apps that held a copy (talos, last-loop-lepin, pragma, borsouvertures) import it with no change in behaviour.

### Lint rule `borso/no-refetch-of-optimistically-written-query`

- A write in a same-file function that `onMutate` calls counts as written.
- A key factory imported by a relative import is resolved from its module, so a refetch of a disjoint imported key passes and an overlapping one is reported.

## Out of scope

- Any visible change to the sheets' look, or to which actions they offer.
- The agent API contract in the talos repository.

## Evidence

- Vitest for each behaviour, back-e2e for the memory API rows with held-lock race tests.
- The rule's RuleTester cases, and a clean root `pnpm run lint`.
