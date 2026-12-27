# Technical validation — An action made offline fails at once, and says so

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none
- Branch: claude/pensive-ptolemy-ardt4u
- Base: 3b129d43a5b4f709407c97695ed3d37522759f68
- Run at: 2026-12-27T06:20:00Z
- Round: 2
- Reviewed: a367d8d3870a8b86c71a834c611136b561484ebf
- Touched workspaces: `@borso-app/last-loop-lepin`

This round reads `e13318479f72357a791d138113b10f94443a358b..HEAD`, three commits and no merge. `e13318479` is the `Reviewed:` line of [`technical-validation-2026-12-27-0740.md`](technical-validation-2026-12-27-0740.md). The commits also carry new scope, G18 to G21 and the merge of two organisers' changes, so categories A, D and E walk that scope. Every other row of the spec stands in the earlier reports.

2 use cases routed to /visual-validation (the two layout claims of G15); out of scope for this report.

In the tables, `LL` is `apps/last-loop-lepin/site/src`, `API` is `apps/last-loop-lepin/api/src` and `DOM` is `apps/last-loop-lepin/domain`. « Red » means that I put the defect back and the test named went red. Site probes ran in jsdom over a fake server, API probes on the local Postgres. All were temporary and are deleted.

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A02, the refusal of a save stays when the organiser changed tab before the answer | `82c09daa2` LL/components/organisms/registration-settings-form.hook.ts, `onFailureChange(forgetSettingsSaveFailure)`: the message itself decides, no longer the mutation of the form on screen. Test `'forgets the refusal of a save sent from the form left since, and no other refusal'`, LL/offline-writes.test.tsx:751. Red | PASS |
| R02 | A05 and D05, an edition deleted twice comes back when the network refuses the second deletion | `82c09daa2` LL/components/organisms/EditionEditForm.tsx, `const isBusy = replaceEdition.isPending \|\| isBeingWritten;`. The second deletion can no longer be sent while the first has no answer. Test `'does not offer to delete again an edition whose deletion has no answer yet'`, LL/offline-writes.test.tsx:767. Red | PASS |
| R03 | A08 and D10, the kilometres are announced before the passages and the places are read | Dismissed by the text of G17 in `3918f4c17`: they are an estimate from the pace, as for a runner no place has seen yet. The reason holds: `if (projected.restingAtCorral \|\| observedFraction === undefined) return projected;` in LL/components/organisms/course-map-markers.core.ts gives an unseen runner and an unread one the same estimate, and a passage read later corrects it through `Math.max(projected.fraction, observedFraction)`. See the Notes for who decided it, and D12 for its test | PASS |
| R04 | E03, a new track and a new name sent at once are both accepted, and the track is lost | `a367d8d38` API/edition/edition.service.ts, `lockEdition` then `mergeSetupEdition`. Test `'keeps both changes of two organisers who change different parts at once: %s'`, API/edition/edition.service.test.ts:268. Red without the lock | PASS |
| R05 | B02 and D07, the test of an edition rescheduled while it starts passes without its guard | `a367d8d38` API/edition/edition.service.test.ts:229 now holds the start first and expects `EditionNotInSetupError`. Red for both rows with the guard out | PASS |
| R06 | B03, changing a field also clears the message of another action | `82c09daa2` LL/components/organisms/admin-errors.core.ts, `SETTINGS_SAVE_FAILURE_KEYS.has(failure?.key) ? null : failure`. Same test as R01. Red when any failure is forgotten | PASS |
| R07 | D09, no test sees the line of the places drawn too early on the card of the map | `82c09daa2` `'waits for every read before the line of places, with %s unread'`, LL/offline-writes.test.tsx:788. Red for the passages and the places | PASS |
| R08 | D11, the test of the live feed passes when the feed waits for too little | `'waits for %s before it draws the live feed'`, LL/offline-writes.test.tsx:562, now opens « Fil » and looks inside it. Red for its three rows | PASS |

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | G15 | "The refusal of a save goes away once a setting changes. The name of a place or the address of an organiser is one once it is added, not while it is typed" | LL/components/organisms/registration-settings-form.hook.ts, `setField`; StationListEditor.tsx and OrganiserListEditor.tsx | `onFailureChange(forgetSettingsSaveFailure);` runs in `setField` alone, and the two drafts stay in `useState` until `onStationsChange(added)` or `onEmailsChange(added)` | PASS |
| A02 | G18 | Different parts of one edition: each field and the track | API/edition/edition.core.ts, `mergeSetupEdition`; DOM/edition-merge.core.ts, `mergeFields` | `if (isSameValue(wanted[field], seen[field])) continue;` leaves the saved value where the author changed nothing; `gpx: versions.newGpx ?? versions.saved.gpx` | PASS |
| A03 | G18 | Different settings, stations and organisers, the first save included | API/edition/edition-settings.service.ts, `replaceEditionSettings`; DOM/edition-merge.core.ts, `mergeStations` and `mergeOrganiserEmails` | `(await findEditionSettingsWithin(executor, editionSlug)) ?? buildDefaultEditionSettings(editionSlug)`, read after `lockEdition`, so a first save has a row to lock | PASS |
| A04 | G19 | "the later one is refused and writes nothing", when one part is touched by both | API/edition/edition.service.ts:233; API/edition/edition-settings.service.ts:90 | `throw new EditionPartChangedError(conflictingPart, saved);` and `throw new SettingsPartChangedError(changed, saved);`, both before the write | PASS |
| A05 | G19 | "One short sentence names the part that changed meanwhile", when both touched two parts | API/edition/edition.service.ts:233; API/edition/edition-settings.service.ts:90; LL/components/organisms/EditionEditForm.tsx and registration-settings-form.hook.ts, the `catch` of the save | `const [conflictingPart] = conflicts;` and `const [changed] = conflicts;` drop every conflict after the first. The form then takes the whole saved version as seen, `holdValues(takeSavedEdition(typed, typed.seen, saved), true)`, so the parts nobody named pass at the next press. **Case, edition:** Ana saves the name « Theirs » and loops of 45 min. Bob, who opened the form before, typed « Mine » and 30 min. He reads « « Nom » a changé entre-temps. » and nothing on the screen says 45. He presses again. The second request carries `intervalMinutes: 30` with `seen.intervalMinutes: 45`, so Ana's 45 min are replaced and nobody was told. Probed. **Case, settings:** Ana saves 60 solo seats, 9 relay seats, Lac at 950 m and Col at 2 200 m. Bob typed 70, 5, 800 m and 2 300 m. The refusal holds `{"part":"soloSeats","stationName":null}` alone. The same values sent again with the saved ones as seen answer 200, and the base holds 5 relay seats, Lac at 800 m and Col at 2 300 m. Probed on Postgres. The stations are on another tab than the seats. `docs/standards/04-backend-architecture.md`, "Two changes to one thing": "A change never wins in silence". `mergeSettings` and `mergeSetupEdition` already return every conflict. Introduced: this branch. Fix size: the two services, their answers and the two messages | FAIL (blocking) |
| A06 | G19 | "What the organiser typed stays, the fields they did not touch take the saved values, and pressing the button again sends their change" | LL/components/organisms/edition-form.core.ts, `takeSavedEdition`; registration-settings-form.core.ts, `takeSavedSettings` | `return { ...mergeFields({ seen: base, wanted: typed, saved }).merged, seen: saved };` | PASS |
| A07 | G20 | "The sunrise, the sunset and the order of the schedule follow the merged values" | API/edition/edition.service.ts, `replaceSetupEdition` | `isEditionScheduleOrdered(merged.startsAt, merged.endsAt)` and `...computeSunriseSunset(merged.gpx.startLatLng, merged.startsAt)` | PASS |
| A08 | G20 | "An edition that started meanwhile still refuses the change, and keeps its old name" | API/edition/edition.service.ts, `replaceSetupEdition` | `if (saved.status !== 'setup') throw new EditionNotInSetupError(slug);`, read under the lock | PASS |
| A09 | G20 | "The page then reads the edition again and shows it started" | LL/lib/queries/editions.ts, `useReplaceEdition` | `onError: () => { void queryClient.invalidateQueries({ queryKey: editionKeys.all }); }`. Probe: the page says « L'édition a démarré : modification verrouillée. », then « Lépin 2027 · en course », and the form is gone. The deletion does the same through `isOutdatedViewError` | PASS |
| A10 | G21 | "After a save, the form holds what was saved. A form nobody touched follows a newer read" | EditionEditForm.tsx and registration-settings-form.hook.ts, `holdValues` | `holdValues(takeSavedEdition(typed, value, answer.edition), typed !== value);` resets the form as untouched unless something was typed during the save | PASS |

## B. Code cleanliness

`scripts/pre-push-passed.sh` printed no gate, so the runs are mine.

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist: "a rule in an `INVARIANTS.md` [is] still true" | API/edition/INVARIANTS.md read in full | « When both change the same part, the later one is refused with the name of that part » and « When both change the same setting or the same station, the later one is refused with its name » do not hold for a second part touched by both. This is the defect of A05, and its fix makes both sentences true. Introduced: this branch. Fix size: none of its own | FAIL (non-blocking) |
| B02 | Standards checklist, other bullets | The changed source files read against each `reviewer` bullet | The two limits both sides need moved to `domain/registration-limits.core.ts`; the conflicting part is on the wide event and holds no address; each read before a write is in one transaction owned by the service. No other finding | PASS |
| B03 | Only `as const` and `as unknown`, no `any` | `grep -nwE 'any\|as'` on the changed files | Only `as const`, `expect.any(…)` in tests, and prose | PASS |
| B04 | Lint and types | `pnpm exec oxlint --type-aware apps/last-loop-lepin`, and `run typecheck` in the workspace | both exit 0 | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:core --changed e13318479f72357a791d138113b10f94443a358b --coverage --reporter=verbose`; 55 files, 850 tests, `edition-merge.core.test.ts`, `edition.core.test.ts`, `registration-settings-form.hook.test.tsx` and `offline-writes.test.tsx` among them. 100 % on every measured file | 0 | PASS |
| C02 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:e2e --changed e13318479f72357a791d138113b10f94443a358b --reporter=verbose`; 36 files, 427 tests | 0 | PASS |
| C03 | @borso-app/last-loop-lepin | a sibling test for every `*.utils.ts` | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | G15, a draft that is typed is no setting yet | **structural:** the drafts live in `useState` of StationListEditor.tsx and OrganiserListEditor.tsx, which are given no way to clear a message | PASS |
| D02 | G18, different fields and the track, both orders | `'keeps both changes of two organisers who change different parts at once: %s'`, API/edition/edition.service.test.ts:268, four rows; `expect(stored).toMatchObject(fields)`. Red without the lock | PASS |
| D03 | G18, settings, stations and organisers, both orders, first save | `'keeps both first saves of two organisers who set different parts at once: %s'`, API/edition/edition-settings.controller.test.ts:120; `expect(await readSettings(cookie)).toMatchObject(both)`. Red without the lock | PASS |
| D04 | G19, the later change to one part is refused, named, and writes nothing | `'refuses the later of two changes to the %s, …'`, API/edition/edition.service.test.ts:292, `expect(await getEdition(seen.slug)).toEqual(saved)`; the same for the settings at edition-settings.controller.test.ts:145 | PASS |
| D05 | G19, two parts touched by both (A05) | (none). `edition-merge.core.test.ts` checks that `conflicts` holds both, `conflicts: ['name', 'startsAt']`, but no test follows the second to the answer or to the screen | FAIL (blocking) |
| D06 | G19, the sentence, what was typed, the other fields, the second press | `'names the refused part of an edition, keeps what was typed, takes the rest, and sends it again'`, LL/components/organisms/registration-settings-form.hook.test.tsx:204; `toBe(changedMeanwhile(setup.name))`, `expectField(setup.name, 'Mine')`, `expectField(setup.interval, '45')`. The settings at :307 and the track at :240 | PASS |
| D07 | G20, sunrise and sunset from the merged values | Row « a schedule, then a track » of D02; `toMatchObject(computeSunriseSunset(startLatLng, stored.startsAt))`. Red | PASS |
| D08 | G20, order of the merged schedule | `'refuses a merged schedule that would end before it starts, though each change alone is ordered'`, API/edition/edition.service.test.ts:319. Red | PASS |
| D09 | G20, an edition started meanwhile refuses and keeps its name | `'never lets a write that %s an edition land on one started meanwhile'`, API/edition/edition.service.test.ts:229; `expect(await getEdition(slug)).toEqual({ ...seen, status: 'live' })`. Red | PASS |
| D10 | G20, the page reads the edition again and shows it started | For a deletion, `'reads the edition again when the server refuses, because it has started'`, LL/lib/queries/delete-edition.test.tsx, red. For a changed edition, (none). **Case:** take `onError` out of `useReplaceEdition`. `offline-writes.test.tsx`, the hook test and `lib/queries` stay green, 106 tests. The code is right, as A09 shows, so nothing breaks today | FAIL (non-blocking) |
| D11 | G21, the form holds what was saved, then follows a newer read | `'holds the edition that was saved, then follows a newer read, until a field is touched'` at :262 and the same for the settings at :328 of the hook test; `await untilField(setup.name, 'Theirs')`. What is typed during a save is kept, at :287 and :350 | PASS |
| D12 | G17, the kilometres do not wait | (none). **Case:** on the race page, hide the kilometres of the card and of the list until the passages and the places are read. The whole core suite stays green, 1 236 tests. The code is right, so nothing breaks today | FAIL (non-blocking) |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `replaceSetupEdition` → `didUpdateEditionInSetup` (API/edition/edition.service.ts) | Check-then-write: the merge, the order of the schedule and the status rest on a row read earlier | The row is read `FOR UPDATE` in the transaction that writes it, `lockEdition(executor, slug)`, and the write keeps `WHERE status = 'setup' … RETURNING`. On Aurora DSQL, which takes no lock, the two transactions conflict at commit and `retryingConflictAbortsOf` runs the later one again from its read, by reading `packages/shared/persistence/database/conflict-abort.core.ts`. Concurrent tests D02, D04 and D09, red without the lock | PASS |
| E02 | `replaceEditionSettings` → `upsertEditionSettingsWithin` (API/edition/edition-settings.service.ts) | Check-then-write, the first save included | Same lock on the row of the edition, then the upsert on the primary key `edition_slug`. Concurrent test D03, red without the lock | PASS |
| E03 | The second press after a refusal, on both paths | Does a change win in silence? | It does, for each part after the first. See A05, which carries the failing case and the grade | FAIL (blocking) |
| E04 | `seedEditionSettings` → `upsertEditionSettings` | A whole-row write outside the lock | Only the seeding calls it, no request does | PASS |
| E05 | State kept per process | Does the diff add a module-level variable to the API? | `grep -nE '^(let\|const) [a-zA-Z]+ = new (Map\|Set)\|^let '` prints nothing in `api/src/edition` nor in the two new files of `domain/` | PASS |

## Blocking findings

- A05, D05, E03 — Last Loop, Configuration and Inscriptions: when two organisers changed the same two parts, the refusal names the first alone, and the next press replaces the second without a word.

## Non-blocking findings

- B01 — Last Loop API: two rules of `INVARIANTS.md` are untrue for a second part, until A05 is fixed.
- D10 — Last Loop, Configuration: no test sees the page keep the form of an edition that started while it was changed.
- D12 — Last Loop, race page: no test sees the kilometres hidden while the passages are unread, which G17 now forbids.

## Notes

- G17 was changed by `3918f4c17` so that the kilometres no longer wait. The last report had graded the opposite as blocking. The reason is true (R03), but neither the commit message nor the spec says who decided it. Did the operator?
- When two additions push the stations or the organisers past thirty, the refusal says « Postes » or « Organisateurs » changed. The form then holds 31 entries, and by reading, each further press is answered 400 and shows « L'enregistrement a échoué. Réessaie. » until one is removed. Should the sentence say that the list is full?
- Two organisers who remove each other from the list at once now both succeed, by reading, since each removal is a part of its own. The addresses of `ORGANISER_BOOTSTRAP_EMAILS` keep their access. Is that enough?
- A page opened before the deploy sends no `seen`, and is answered 400 until it is loaded again. By reading, it loses nothing in silence.

## Verdict: FAIL
