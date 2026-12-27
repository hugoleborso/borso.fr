# Two organisers change one edition, and neither is told a lost change was saved

## Who it is for

The organisers of the race, when two of them have the admin page open. Today one can delete an edition while the other starts it, and both read that it worked. After this change the second one is told what happened.

The smallest change that meets it: each write that depends on the state of an edition claims the edition row in its own transaction, and answers a refusal when the claim finds nothing. The admin form says the refusal.

## Evidence

- `transitionEditionStatus`, `replaceSetupEdition` and `removeSetupEdition` read the edition, then wrote it in a later statement that never checked the state again (read in `edition.service.ts` on `main`, 2026-12-27).
- `createRunner` never read the edition. A test added a runner to an edition being deleted: it answered success and the runner stayed (measured on 2026-12-27).
- Production holds 6 runners of `lepin-2026-test`, an edition that is gone (measured on 2026-12-27). How they got there is unknown.

## Behaviours

Every test runs both writes against a real Postgres, and holds the first one on a lock until the second one waits or answers. `edition.service.test.ts` holds behaviours 1 to 5.

| # | Two organisers act at once | What happens | Test |
| --- | --- | --- | --- |
| 1 | One deletes the edition, the other starts it | The edition is deleted. The start is refused as "not found" | refuses to start an edition while it is being deleted |
| 2 | One starts the edition, the other deletes it | The edition is live. The deletion is refused as "already started" | refuses to delete an edition while it is being started |
| 3 | One starts the edition, the other changes its name, times or track | The edition is live with its old values. The change is refused as "already started" | refuses to replace an edition while it is being started |
| 4 | One uploads a track, the other renames the edition without a track | Both changes are kept | keeps the track one organiser uploads while another renames the edition |
| 5 | One deletes the edition, the other adds a runner to it | The edition is deleted and no runner is left. The runner is refused as "not found" | refuses a runner added to an edition being deleted, and keeps no runner |
| 6 | One deletes the edition, the other marks a registration of it as paid | The edition is deleted and no runner is left. The payment is refused as "not found" | the payment tests of `admin-registration.controller.test.ts` |

7. The admin form says each refusal in every locale of the app. A change to a started edition reads "The edition has started: editing is locked." An edition that is gone reads "This edition no longer exists.", for a start, a change, a deletion and a new runner. `admin-errors.core.test.ts` holds the wording, and `AdminPage.test.tsx` that a refused start or deletion stays readable on the page.
8. A runner sent for an edition that never existed gets a 404. Held by `runner.controller.test.ts`, returns 404 when the edition of the new runner is gone.

## Data shapes

No table or column changes. `DELETE /api/admin/editions/:slug` gains `edition`, the current edition among those left, or `null` when none is left, in the shape of `GET /api/editions/current`. `POST /api/admin/runners` gains the answer `404 { "error": "edition-not-found" }`, the one the edition routes already give.

## Success figure

The number of runners whose edition is gone stays at 6, the count of 2026-12-27:

`SELECT count(*) FROM runners r WHERE NOT EXISTS (SELECT 1 FROM editions e WHERE e.slug = r.edition_slug)`

No report of a lost change exists, so this guards against one. It repairs nothing an organiser complained about.

## Out of scope

- Two organisers who change the same field: the last one wins, and nobody is told.
- The 6 runners already left behind. Deleting them is a production write. No list of editions names theirs, so no screen should show them (inferred).
- Registrations and seat requests of a deleted edition. The deletion clears the runners and the punches only, before and after this change.

## Decided after the go

| Decision | Why |
| --- | --- |
| A start, a finish, a reopening and a deletion show once the server has answered, even when the read that follows fails, with the button waiting | Shown before the answer, each one removed the panel that has to say the refusal |
| The answer of a deletion names the edition left, and the page shows it | Without it the page could say that no edition exists while another one does |
| A payment on a deleted edition is refused | It left a runner of an edition that is gone |
