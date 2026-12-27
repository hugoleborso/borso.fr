# Technical validation — An action made offline fails at once, and says so

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none
- Branch: claude/pensive-ptolemy-ardt4u
- Base: 3b129d43a5b4f709407c97695ed3d37522759f68
- Run at: 2026-12-27T05:21:34Z
- Round: 1
- Reviewed: e13318479f72357a791d138113b10f94443a358b
- Touched workspaces: `@borso-app/last-loop-lepin`

The previous report, [`technical-validation-2026-12-27-0640.md`](technical-validation-2026-12-27-0640.md), was a round 2, so this is a round 1 on the revision made since. It reads one commit, `e13318479`, and no merge is in the range. That commit rewrites G15 and G16 and adds G17. Every other row of the spec stands in the earlier reports and is left out.

2 use cases routed to /visual-validation; out of scope for this report.

In the tables, `LL` is `apps/last-loop-lepin/site/src` and `API` is `apps/last-loop-lepin/api/src`. The site probes ran the whole `App` in jsdom over a fake server. The API probes ran on the local Postgres. All were temporary files, now deleted.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | G15 | "This holds with wrong values too" | LL/components/organisms/RegistrationSettingsForm.tsx, `data-labels="beside-sideways"`; LL/components/atoms/ErrorText.tsx:5 | `short:in-data-[tight=true]:leading-none` and the labels beside their fields on a phone held sideways are in the diff. Whether the fields clear the button is a measure, see D01 and D02 | PASS |
| A02 | G15 | "The refusal of a save goes away once a field changes" | LL/components/organisms/RegistrationSettingsForm.tsx, `setField` | `if (replaceSettings.isError) { replaceSettings.reset(); onFailureChange(null); }` asks the mutation of the form on screen. A form mounted again after a change of tab has a mutation of its own, which never failed. **Case:** « Inscriptions », press « Enregistrer », open « Coureurs », come back to « Inscriptions », then the network refuses the save. « L'enregistrement a échoué. Réessaie. » shows. Press « + » on the solo seats: the message stays. Probed. Introduced: this branch. Fix size: one file | FAIL (blocking) |
| A03 | G16 | "at once when the list of editions was read", "with the answer of the server otherwise" | LL/lib/queries/editions.ts, `useDeleteEdition`; API/edition/edition.service.ts, `removeSetupEdition` | `writeTheCurrentEditionDerivedFrom(queryClient, nextList);` and `const nextCurrent = selectCurrentEdition(editions.filter((edition) => edition.slug !== slug));` | PASS |
| A04 | G16 | "Two deletions in a row never bring the first one back", when the second is answered 404 | LL/lib/queries/editions.ts, `settleARefusedEditionWrite` | `if (isAlreadyGone) { void queryClient.resetQueries(…)`. Probe of the case of the last report: Edition 2028 ends on the screen | PASS |
| A05 | G16 | The same, when the network refuses the second | LL/lib/queries/editions.ts, `settleARefusedEditionWrite` and `onSuccess` of `useDeleteEdition` | Any refusal but a 404 goes to `rollBackTheEditionCaches(queryClient, snapshot?.previousList, snapshot?.previousCurrent)`, and the snapshot of the second deletion still holds the edition the first one deleted. The answer of the first was dropped by `if (queryClient.isMutating({ mutationKey: editionKeys.all }) > 1) return;`. **Case:** list of editions unread, slow network. Delete Edition 2027, open « Coureurs », come back to « Configuration », delete it again. The server deletes 2027, then the network drops before the second answer. Probe: the form shows `lepin-2027` under « Pas de connexion. Réessaie. », while the server holds only `lepin-2028`. It stays until the edition is read again or the deletion is retried. The fix of the last report covers the 404 alone. Introduced: this branch. Fix size: one file | FAIL (blocking) |
| A06 | G16 | "An edition started at the same instant is neither deleted nor rescheduled" | API/edition/edition.repository.ts, `matchEditionStillInSetup` | `return and(eq(editionsTable.slug, slug), eq(editionsTable.status, 'setup'));`, used by the delete and by the update. See E01 and E02 | PASS |
| A07 | G17 | "Where a runner stands on the loop […] wait for the passages and the places", for the line of the places | LL/components/organisms/RunnerFocusCard.tsx and RunnerStandingPanel.tsx | `<WhenRead isRead={isPositionRead}><StationTimeline … /></WhenRead>` in both | PASS |
| A08 | G17 | The same, for the distance the runner has covered | LL/components/organisms/RunnerFocusCard.tsx, `whereLabel`; LL/routes/SpectatorPage.tsx, `progressBySlug={progress}` | The kilometres are drawn without waiting. They come from `projectLoopProgressBySlug(raceEdition, everyEntry, raceClockMs, observedFractions)`, and `observedFractions` is empty until both reads are in. **Case:** Alice, half an hour into loop 2 of 5,8 km, was seen at « Col du Banchet », 5 km. With everything read, her card and her row of « Coureurs » say « 5,0 km ». With `/passages` or `/registration` unread, both say « 3,5 km », right above « Chargement… ». Probed for each read. The card of an archived race takes its distance the same way, which I read and did not probe. Introduced: pre-existing display, claim added by this branch. Fix size: one file per page | FAIL (blocking) |
| A09 | G17 | "the live feed" waits for the passages and the places | LL/routes/SpectatorPage.tsx; LL/routes/ArchivedRacePage.tsx | `isRead={areRunnersRead && isPositionRead}`, and `isPositionRead={passages.data !== undefined && settings.data !== undefined}` around the feed of the archive | PASS |
| A10 | G17 | "The number of the loop of a finished race waits for its standings" | LL/routes/SpectatorPage.tsx; LL/components/organisms/LiveTicker.tsx | `isOver && !areRunnersRead ? null : currentLoopIndex(raceEdition, raceClockMs)`, drawn as `loopIndex ?? t('common.empty-value')` | PASS |
| A11 | G17 | "« Inscriptions », the race page and the replay of an archived race read « Chargement… » until they are read" | LL/components/organisms/RegistrationConfigPanel.tsx; LL/components/molecules/RaceReadState.tsx; LL/routes/ArchivedRacePage.tsx | `<WhenRead isRead={settings.data !== undefined}>`; `<Show when={isReading}>`; `[edition, standings, events].some(({ data }) => data === undefined)` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | `docs/standards/04-backend-architecture.md`, "One wide event per unit of work", B01 of the last report | The events of the e2e run | The `DELETE` of `lepin-2027` now reads `"edition.slug":"lepin-2027"`, `"edition.next_current_slug":"lepin-2028"` | PASS |
| B02 | Standards checklist: "checks that each test named under a rule asserts that rule" | `INVARIANTS.md` read in full | « An edition started at the same instant is neither deleted nor rescheduled. » is held by a test that does not see the second half, as D07 shows. Introduced: this branch. Fix size: one file | FAIL (non-blocking) |
| B03 | `docs/standards/05-frontend-architecture.md` and O3: a message goes away when its own action is tried again | RegistrationSettingsForm.tsx read in full | `onFailureChange(null)` in `setField` clears whatever message is on the page. **Case:** a save is refused, then « Verrouiller » is refused and its message « Une erreur est survenue. Réessaie. » replaces the first. Press « + » on the solo seats: the message of the sign-out goes away, though nobody tried it again. Probed. Introduced: this branch. Fix size: one file | FAIL (non-blocking) |
| B04 | Lint and types | `pnpm exec oxlint --type-aware apps/last-loop-lepin`, and `run typecheck` in the workspace | both exit 0 | PASS |
| B05 | Only `as const` and `as unknown`, no `any` | `grep -nwE 'any\|as'` on the changed source files | only `as const`, and one « any » in a comment | PASS |
| B06 | Standards checklist, other bullets | The changed source files read against each `reviewer` bullet | No finding beside B02, B03 and E03 | PASS |

## C. Tests pass

`scripts/pre-push-passed.sh` printed no gate, so the runs are mine.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:core --changed 3b129d43a5b4f709407c97695ed3d37522759f68 --coverage --reporter=verbose`; 10 files, 220 tests, `offline-writes.test.tsx` among them. The coverage table is empty, since no file it measures changed | 0 | PASS |
| C02 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:e2e --changed 3b129d43a5b4f709407c97695ed3d37522759f68 --reporter=verbose`; 35 files, 406 tests, `edition.service.test.ts`, `edition.repository.test.ts` and `edition.controller.test.ts` among them | 0 | PASS |
| C03 | @borso-app/last-loop-lepin | a sibling test for every `*.utils.ts` | none missing | PASS |

## D. Test coverage of spec

« Red » means that I put the defect back and the test named went red.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | G15, every field above « Enregistrer » at the two sizes | layout at a width | routed to /visual-validation |
| D02 | G15, the same with wrong values | layout at a width | routed to /visual-validation |
| D03 | G15, the refusal of a save goes away once a field changes | `it('forgets that the settings were not saved once a field changes')` in LL/offline-writes.test.tsx; `expect(screen.queryByRole('alert')).toBeNull()`. Red. It never changes tab, so it does not see A02 | PASS |
| D04 | G16, the same edition deleted twice, the second answered 404 | `it('does not bring back an edition deleted twice before the first answer')` in LL/lib/queries/delete-edition.test.tsx; `expect(page.currentSlug()).toBe('lepin-2027')`. Red | PASS |
| D05 | G16, the second deletion refused by the network (A05) | (none). In that file the server answers every deletion | FAIL (blocking) |
| D06 | G16, an edition started at the same instant is not deleted | `'never lets a write that %s an edition land on one started meanwhile'`, row `deletes`, in API/edition/edition.service.test.ts; `expect(remaining.map((edition) => edition.status)).toEqual(started.status === 'fulfilled' ? ['live'] : [])`. With the status taken out of the `WHERE`, red in two runs out of three, because the order of the two writes is not fixed | PASS |
| D07 | G16, nor rescheduled | The row `reschedules` of the same test. **Case:** take the status out of the `WHERE`. The test passes, three runs out of three. Both writes then succeed, and the test accepts that, because it is also the right result when the rescheduling lands first. It has to fix the order: hold the row, let the rescheduling wait, set the edition live, release, then expect `EditionNotInSetupError` and the old name. The code is right, as E02 shows, so nothing breaks today | FAIL (non-blocking) |
| D08 | G17, the line of the places on the page of a runner | `'does not place a runner on the loop before %s is read'` in LL/offline-writes.test.tsx; `expect(screen.queryByRole('list', { name: /oucle/ })).toBeNull()`. Red, for the passages and for the places | PASS |
| D09 | G17, the line of the places on the card of the map | (none). **Case:** draw `StationTimeline` in `RunnerFocusCard` without waiting. Every test of the file stays green. The code is right, so nothing breaks today | FAIL (non-blocking) |
| D10 | G17, the distance a runner has covered (A08) | (none) | FAIL (blocking) |
| D11 | G17, the live feed of the race page | `'waits for %s before it draws the live feed'` in LL/offline-writes.test.tsx no longer checks it. **Case:** take the places, or the passages and the events, out of `isPositionRead`. The three rows pass. They wait for one « Chargement… », and the page now draws one while the edition itself is being read, before the feed exists. The code is right, so nothing breaks today | FAIL (non-blocking) |
| D12 | G17, the live feed of an archived race | `it('draws an archived race whose passages are not read without its feed nor the runner on the loop')`; `expect(screen.getAllByText(loading)).toHaveLength(1)`. Red | PASS |
| D13 | G17, the number of the loop of a finished race | `it('does not say which loop a finished race reached while its standings are not read')`; `` toBe(`${french.live.ticker.loop}—`) ``. Red | PASS |
| D14 | G17, « Chargement… » on « Inscriptions » | `it.each(…)('does not announce as none, on « %s », what is not read')`, row of `tabs.config`. Red | PASS |
| D15 | G17, « Chargement… » on the race page and on the replay | `it.each(…)('says that %s is loading until its race is read')`; `expect(await screen.findByText(loading)).toBeDefined()`. Red for each page | PASS |
| D16 | G14, a runner never read is not announced as missing (D07 of the last report) | `it('does not announce a runner as missing when their page is not read')` now waits for the refused read, `expect(listRefusedReads()).toHaveLength(1)`. Red | PASS |
| D17 | G14, no failure sentence over what was read, in four places (D09 of the last report) | `it.each(…)('keeps on %s what was read of %s when a later read fails')`; `expect(screen.queryByText(french.archives['standings-unavailable'])).toBeNull()` and the same for `server-unreachable`. Red for each of the four | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `removeSetupEdition` → `didDeleteEditionInSetup` (API/edition/edition.service.ts) | Check-then-write | Held by one conditional `DELETE … WHERE status = 'setup' RETURNING`, first statement of the transaction: `if (!(await didDeleteEditionInSetup(executor, slug))) throw new EditionNotInSetupError(slug);`. Probe on Postgres: the start lands first, the deletion is refused, the edition stays live. Concurrent test: D06 | PASS |
| E02 | `replaceSetupEdition` → `didUpdateEditionInSetup` | Check-then-write, against a start | Held by the same `WHERE` on the `UPDATE`. Probe: the start lands first, the answer is `EditionNotInSetupError` and the name is unchanged. Its concurrent test does not see the guard go, which D07 grades | PASS |
| E03 | `replaceSetupEdition` → `didUpdateEditionInSetup` | Two organisers change one edition | The service reads the row, puts the fields of the request over it and writes the whole row back: `gpx: newTrack === null ? existing.gpx : …`. **Case:** one organiser sends a new track while another sends a new name. Probe on Postgres, both at once: both are answered as done, the name is « renamed », and the track is the old one. The first organiser is told that the track is saved, and it is lost. `docs/standards/04-backend-architecture.md`, "Two changes to one thing": "A write that replaces […] a whole row with what one phone held breaks this rule, however short the time between the two." The form also sends the name and the two dates it opened with, so by reading, a phone left open an hour undoes a name changed since. Introduced: pre-existing, on a write path this commit changes. Fix size: the service, its repository and the payload of the form | FAIL (blocking) |
| E04 | `transitionEditionStatus` → `didUpdateEditionStatus` | Check-then-write, against a deletion | Held by the `RETURNING` of the update: `if (!(await didUpdateEditionStatus(slug, status))) throw new EditionNotFoundError(slug);`. Probe: the deletion lands first, the start is answered `EditionNotFoundError`. Concurrent test: D06 | PASS |
| E05 | State kept per process | Does the diff add a module-level variable to the API? | None in `edition.service.ts` nor in `edition.repository.ts` | PASS |

## Blocking findings

- A02 — Last Loop, Inscriptions: the refusal of a save stays when a field changes, if the organiser changed tab before the answer.
- A05, D05 — Last Loop, Configuration: with the list unread, an edition deleted twice comes back when the network refuses the second deletion.
- A08, D10 — Last Loop, race page: the kilometres of a runner are announced before the passages and the places are read, and they are wrong.
- E03 — Last Loop API: a new track and a new name sent at once by two organisers are both accepted, and the track is lost.

## Non-blocking findings

- B02, D07 — Last Loop API: the test of an edition rescheduled while it starts passes without the guard it is named for.
- B03 — Last Loop, Inscriptions: changing a field after a refused save also clears the message of another action.
- D09 — Last Loop, race page: no test sees the line of the places on the card of the map drawn too early.
- D11 — Last Loop, race page: the test of the live feed passes when the feed waits for nothing but the standings and one other read.

## Notes

- `transitionEditionStatus` sets the status whatever the current one is. A phone still showing the form of an edition in setup could start a race that another phone has finished since. No rule of the spec or of `INVARIANTS.md` says which changes of status are allowed. Should the write carry the status its author saw?
- `removeSetupEdition` now reads the list of editions before its transaction, so a failed read no longer answers 500 for a deletion that is done. That was the question of the last report.

## Verdict: FAIL
