# Technical validation — Two organisers change one edition, and neither is told a lost change was saved

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (the brief passes `none`)
- Branch: claude/simultaneous-writes
- Base: 07c9e8fe4fb534e90301f601faf33c8ed265bc36
- Run at: 2026-12-27T01:21:11Z
- Round: 1
- Reviewed: 213085cb306897a3c540b603815d17f3c765c573
- Touched workspaces: `@borso-app/last-loop-lepin`

The branch also changes `@borso-app/pragma`, under its own spec `docs/features/pragma/band-changes-at-the-same-moment/spec/spec.md`. This report reviews no pragma file.

`main` was merged in above the base. The feature's files come from `git log --first-parent --no-merges`, and match the last-loop-lepin files of the diff.

0 use cases routed to /visual-validation. The spec assigns behaviour 6 to `admin-errors.core.test.ts`. Whether a refusal reaches the screen was checked here with a jsdom probe, because no timing or layout is involved.

Paths below are relative to `apps/last-loop-lepin/`. Probes and logs were kept in the validator's scratchpad, and none is left in the tree.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 1 | Delete first, then start: the start is refused as "not found" | api/src/edition/edition.service.ts:189 | `if (!(await didUpdateEditionStatus(slug, status))) { throw new EditionNotFoundError(…) }` | PASS |
| A02 | Behaviour 2 | Start first, then delete: the deletion is refused as "already started" | api/src/edition/edition.service.ts:268-272, edition.repository.ts:137-141 | `await claimSetupEdition(executor, slug);` before the deletes, on `.where(and(eq(editionsTable.slug, slug), eq(editionsTable.status, 'setup')))` | PASS |
| A03 | Behaviour 3 | Start first, then change: the edition keeps its old values and the change is refused | api/src/edition/edition.service.ts:259-263 | `const existing = await claimSetupEdition(executor, slug); … await updateEditionSetup(executor, slug, replaced);` in one transaction | PASS |
| A04 | Behaviour 4 | A track upload and a rename without a track are both kept | api/src/edition/edition.service.ts:217-219, 260 | `newTrack === null ? existing.gpx : …`, where `existing` is the row the claim returned | PASS |
| A05 | Behaviour 5 | A runner added through `POST /api/admin/runners` to an edition being deleted is refused, and none is left | api/src/runner/runner.service.ts:73-75 | `await requireEditionWithin(executor, input.editionSlug);` before `didInsertRunner`. The payment path does not hold this rule, see E05 | PASS |
| A06 | Behaviour 6 | The admin form says the refusal of a **start** on an edition that is gone | site/src/components/organisms/EditionEditForm.tsx:70-77, site/src/lib/queries/editions.ts:200-202 | The form passes `onError: … setFailure(…)` to `transition.mutate(…)`. `onMutate` first runs `writeTheStatusIntoTheCurrentEdition`, so `SetupPanel.tsx:41-46` unmounts the form, and React Query drops the callbacks of an unmounted caller. Failing case: render `SetupPanel` on `useCurrentEdition` with a `setup` edition, press "Start", and answer the status `PUT` with `404 edition-not-found` after 100 ms → the form comes back without "This edition no longer exists.". Probe: `writes 1 form back true message shown false` | FAIL (blocking) |
| A07 | Behaviour 6 | The admin form says the refusal of a **deletion** | site/src/components/organisms/EditionEditForm.tsx:87-94, site/src/lib/queries/editions.ts:156-165 | Same cause, when the edition list is cached, as it is after a visit to `ArchivesPage.tsx:12`. `onMutate` removes the edition, so the form unmounts. Failing case: the list and the current edition are cached, press "Delete", the API answers `409 edition-already-started` or `404` → no message. Probe: `message shown false` for both. With no list cached, both messages are shown | FAIL (blocking) |
| A08 | Behaviour 6 | The admin form says the refusal of a **change** | site/src/components/organisms/EditionEditForm.tsx:56-60, admin-errors.core.ts:82-86 | `useReplaceEdition` writes nothing before the answer, so the form stays. Probe on a 409: `message shown true`, "The edition has started: editing is locked." | PASS |
| A09 | Behaviour 6 | The admin form says the refusal of a **new runner** | site/src/components/organisms/RunnerAdminPanel.tsx:72, admin-errors.core.ts:123 | `setFailure(selectRunnerCreateError(error));` in the `catch` of `mutateAsync`, which runs whatever is mounted | PASS |
| A10 | Behaviour 6 | Both sentences exist in every locale | site/src/i18n/en.json:282-283, fr.json:282-283 | `"edit-locked": "The edition has started: editing is locked."`, `"edition-gone": "Cette édition n'existe plus."` | PASS |
| A11 | Behaviour 7, Data shapes | `POST /api/admin/runners` answers `404 { "error": "edition-not-found" }` | api/src/runner/runner.controller.ts:53-54 | `if (error instanceof EditionNotFoundError) return context.json({ error: 'edition-not-found' }, 404);` | PASS |
| A12 | Data shapes | No table, column or payload changes | diff | No migration and no `*.schema.ts` file in the last-loop-lepin diff | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <the 10 changed .ts files>` | exit 0, no output | PASS |
| B02 | No type assertion beyond `as const` and `as unknown`, no `any` | `grep -nw any` and `grep -nE "\bas [A-Za-z{]"` on the changed files | Matches are `expect.any(…)`, prose, and `import * as Sentry` only | PASS |
| B03 | Standards checklist, 02: "a limit or a rule written in a site does not restate one the API enforces under another name" | read in full | `z.object({ error: z.literal('edition-already-started') })` at site/src/components/organisms/admin-errors.core.ts:67 retypes the literal of api/src/edition/edition.controller.ts:90. The two reasons beside it, `BIB_TAKEN_REASON` and `EDITION_ENDS_BEFORE_START_REASON`, come from `@domain`. Renaming it in the API alone makes the form say "An edition with this slug already exists". Introduced: this branch. Fix size: 3 files | FAIL (non-blocking) |
| B04 | Standards checklist, 01: "a rule in an `INVARIANTS.md` [is] still true" | read in full | "A runner added to an edition being deleted is refused, and none is kept." at api/src/edition/INVARIANTS.md:20 is false for a runner added by a payment, see E05. Introduced: this branch. Fix size: fixed by E05 | FAIL (non-blocking) |
| B05 | Standards checklist, other bullets | the four changed source files and `INVARIANTS.md` read in full | No other finding. The multi-table deletion stays in one transaction owned by the service (edition.service.ts:268), and no wide-event field was added that names a person | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:core --changed 07c9e8fe4fb534e90301f601faf33c8ed265bc36 --coverage --reporter=verbose` | 0 (18 files, 238 tests, 100 % coverage; ran `admin-errors.core.test.ts` and `i18n-parity.core.test.ts`) | PASS |
| C02 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:e2e --changed 07c9e8fe4fb534e90301f601faf33c8ed265bc36 --reporter=verbose` | 0 (35 files, 409 tests; ran `edition.service.test.ts` and `runner.controller.test.ts`) | PASS |
| C03 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run typecheck` | 0 | PASS |
| C04 | @borso-app/last-loop-lepin | every `*.utils.ts` has a sibling `*.utils.test.ts` | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Behaviour 1 | `refuses to start an edition while it is being deleted`, api/src/edition/edition.service.test.ts:209. `expect(started).toMatchObject({ reason: expect.any(EditionNotFoundError) })` at :219 | PASS |
| D02 | Behaviour 2 | `refuses to %s an edition while it is being started` (`delete`), edition.service.test.ts:246. `expect(changed).toMatchObject({ reason: expect.any(EditionNotInSetupError) })` at :257 | PASS |
| D03 | Behaviour 3 | Same test (`replace`), edition.service.test.ts:246. `expect(await getEdition(slug)).toMatchObject({ displayName: 'svc test', status: 'live' })` | PASS |
| D04 | Behaviour 4 | `keeps the track one organiser uploads while another renames the edition`, edition.service.test.ts:261. `expect(stored.displayName).toBe('renamed')` and `expect(stored.gpx.startLatLng).toEqual({ lat: 48.11, lng: -1.68 })` | PASS |
| D05 | Behaviour 5 | `refuses a runner added to an edition being deleted, and keeps no runner`, edition.service.test.ts:223. `expect(added).toMatchObject({ reason: expect.any(EditionNotFoundError) })` at :235 and `expect(await listRunners(slug)).toEqual([])` | PASS |
| D06 | Behaviour 6, the start and the deletion are said on the screen | (none found). `admin-errors.core.test.ts` checks the key the selector picks, not that the form still exists to show it, so it passes while A06 and A07 fail | FAIL (blocking) |
| D07 | Behaviour 6, wording key of a change to a started edition | `explains that a started edition cannot be changed`, site/src/components/organisms/admin-errors.core.test.ts:26. `.toBe('admin.setup.edit-locked')` at :29 | PASS |
| D08 | Behaviour 6, wording key of a gone edition, for a start or a change | `explains that the edition was deleted meanwhile`, admin-errors.core.test.ts:32. `.toBe('admin.setup.edition-gone')` at :33 | PASS |
| D09 | Behaviour 6, wording key of a gone edition, for a deletion | `explains that the edition was already deleted`, admin-errors.core.test.ts:83. `.toBe('admin.setup.edition-gone')` at :84 | PASS |
| D10 | Behaviour 6, wording key of a gone edition, for a new runner | `explains that the edition of the runner was deleted meanwhile`, admin-errors.core.test.ts:101. `.toBe('admin.setup.edition-gone')` at :102 | PASS |
| D11 | Behaviour 6, every locale | `finds the shipped catalogues in parity`, site/src/i18n/i18n-parity.core.test.ts:82. **structural:** the sentences themselves are the catalogue lines quoted in A10 | PASS |
| D12 | Behaviour 7 | `returns 404 when the edition of the new runner is gone`, api/src/runner/runner.controller.test.ts:104. `expect(refused.status).toBe(404)` at :116 and the body at :117 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `transitionEditionStatus` → `didUpdateEditionStatus` (api/src/edition/edition.repository.ts:112) | Check-then-write | One `UPDATE … WHERE slug … RETURNING` decides, `return updated.length > 0;`. Concurrent test at edition.service.test.ts:209 | PASS |
| E02 | `replaceSetupEdition` → `claimEditionInSetup`, `updateEditionSetup` (edition.service.ts:259) | Check-then-write | The conditional `UPDATE … WHERE status = 'setup' RETURNING` holds the row until commit. Concurrent tests at edition.service.test.ts:246 and :261 | PASS |
| E03 | `removeSetupEdition` (edition.service.ts:268) | Check-then-write | Same claim, first statement of the deleting transaction. Concurrent tests at edition.service.test.ts:209, :223 and :246 | PASS |
| E04 | `createRunner` → `didInsertRunner` (api/src/runner/runner.service.ts:73) | Check-then-write | `requireEditionWithin` reads the edition `.for('update')` (edition.repository.ts:128), the lock the deletion also takes. Concurrent test at edition.service.test.ts:223 | PASS |
| E05 | `markRegistrationPaid` → `createConfirmedRunner` (api/src/registration/admin-registration.service.ts:142, runner.service.ts:198) | Check-then-write | Nothing on this path reads the edition. Failing case: one organiser sends `DELETE /api/admin/editions/lepin-2027` while another sends `POST /api/admin/registrations/<id>/paid` for a seat of it → 200 and 200, the edition answers 404, and `runners` keeps `{"editionSlug":"lepin-2027","slug":"camille","bib":1}`. Measured with `runSecondWhileFirstWaitsOnHold(holdWritesToTable('runner_bib_claims'), …)`. The payment sent after the deletion has finished gives the same row. Behaviour 5 says no runner is left, and each such row raises the spec's success figure above 6. Introduced: pre-existing path, left out by this branch | FAIL (blocking) |
| E06 | Module-level state | Per-process state | `grep -nE '^(let\|const) [a-zA-Z]+ = new (Map\|Set)\|^let '` on the changed files prints nothing | PASS |
| E07 | The claims under snapshot isolation, as on Aurora DSQL | Conflict abort | `edition.service.test.ts` run with `default_transaction_isolation=repeatable read`, where the loser is aborted with 40001 and `retryingConflictAbortsOf` replays it: 18 of 18 pass. This approximates DSQL and is not a DSQL run | PASS |

## Blocking findings

- A06 — A refused start shows no message: the optimistic status unmounts the form before the refusal arrives.
- A07 — A refused deletion shows no message once the edition list is cached, for the same reason.
- D06 — No test renders the panel through a refused start or deletion, so A06 and A07 pass the suite.
- E05 — Marking a registration paid while its edition is deleted, or after, answers 200 and leaves a runner of a gone edition.

## Non-blocking findings

- B03 — `edition-already-started` is typed twice, in the site and in the API, where its two neighbours are shared through `@domain`.
- B04 — The new invariant on runners of a deleted edition is not true for a payment. Fixing E05 fixes it.

## Notes

- E05 and the spec's *Out of scope*: that section leaves out "Registrations and seat requests of a deleted edition", the rows the deletion does not clear. It does not say a payment may add a new runner to a gone edition, and behaviour 5 and the success figure say none is left. If the exclusion was meant to cover this, the spec has to say so and the success figure can no longer be expected to stay at 6.
- A06 reaches further than the spec: does `FinishRacePrompt.tsx:28-32` lose its refusal the same way, since the prompt goes away once the status reads `finished`? Not probed.
- `claimSetupEdition` calls `getEdition(slug)` inside the open transaction (edition.service.ts:241), which takes a second connection of the pool. Can several refused writes in one process ever hold every connection at once? No failing case was found, and a Lambda instance handles one request at a time.
- `replaceSetupEdition` now parses the GPX before it reads the edition. A change to a started edition that also carries an unreadable file answers 400 where it answered 409. Is that order intended?

## Verdict: FAIL
