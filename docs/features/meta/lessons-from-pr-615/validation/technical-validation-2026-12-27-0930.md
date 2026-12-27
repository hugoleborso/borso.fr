# Technical validation — The server names the current edition, and an unread number is never drawn

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none, as the brief says
- Branch: claude/lessons-from-pr-615
- Base: 24c8cb9d15a1f34797b500b0441fadce945081da
- Run at: 2026-12-27T09:40:00Z
- Round: 1
- Reviewed: efba3475f4bc54695d85091db7053856f6ff45fd
- Touched workspaces: @borso-app/last-loop-lepin, @borso-app/banana-rush, @borso-app/mois-des-darons, @borso-app/archipel, and lint comments in @borso-app/pragma, @borso-app/skull-king, @borso-app/talos. Repository tooling: `.oxlintrc.json`, `lint-rules/`, `scripts/browser/`

The spec is in the short form. Rows are built from K1 to K11, and the files come from the diff. 2 use cases routed to /visual-validation (K10, K11); their category A rows stay here. The *Out of scope* bullets have no row.

Each probe named below was a temporary test or planted defect, run in this worktree and removed.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | K1 | The server alone picks the current edition | apps/last-loop-lepin/api/src/edition/edition.core.ts:20 | `export function selectCurrentEdition(editions: readonly RaceEdition[]): RaceEdition \| null`. `domain/edition-selection.core.ts` is deleted, and `git grep selectCurrentEdition` finds no use in the site | PASS |
| A02 | K1 | Creating, changing and deleting answer with `currentEdition` | apps/last-loop-lepin/api/src/edition/edition.controller.ts:63, :87, :120 | `const currentEdition = await getCurrentEditionOnceWritten(slug, edition);` then `return context.json({ edition, currentEdition });` | PASS |
| A03 | K1 | Starting, finishing and reopening answer with the current edition | apps/last-loop-lepin/api/src/edition/edition.service.ts:218-222 | `const edition = await getEdition(slug);` … `return { ...edition, status };`. The answer is built from a row read before the write. Failing case: organiser A's rename of `probe` from "Old name" to "New name" commits between that read and the update of organiser B's `PUT /probe/status {live}`. The database holds "New name", live. B is answered `currentEdition.displayName: "Old name"`, a row that never existed, and the page shows it with no refetch. Reproduced by a probe with `runWhileWaitingOnHold` | FAIL (blocking) |
| A04 | K1 | The page shows that answer, whatever list it read earlier | apps/last-loop-lepin/site/src/lib/queries/editions.ts:22-30 | `queryClient.setQueryData<CurrentEditionAnswer>(editionKeys.current(), { edition });`, called by the four mutations | PASS |
| A05 | K2 | The button pressed says it is working, and the edition stays until the answer | apps/last-loop-lepin/site/src/components/organisms/EditionEditForm.tsx:197, :204, :208; StartedEditionCard.tsx:91; FinishRacePrompt.tsx:44 | `selectLabel(deleteEdition.isPending, 'admin.setup.deleting', 'admin.setup.delete')`. No `onMutate` is left in `editions.ts` | PASS |
| A06 | K3 | A refused change, start, finish, reopening or deletion says why and reads the edition again | apps/last-loop-lepin/site/src/lib/queries/editions.ts, `onError` of `useReplaceEdition`, `useDeleteEdition`, `useTransitionEditionStatus` | `void queryClient.invalidateQueries({ queryKey: editionKeys.all });` then `onFailure(error);` | PASS |
| A07 | K3 | A refused creation reads the edition again | apps/last-loop-lepin/site/src/lib/queries/editions.ts:81-93 | `useCreateEdition` has `onSuccess` and no `onError`. Failing case: the page shows no edition, another organiser creates `lepin-2027`, this organiser creates `lepin-2027` and gets 409. The page still shows no edition. Reproduced by a hook probe: `expected undefined to be 'lepin-2027'` | FAIL (blocking) |
| A08 | K4 | Deleting an edition deletes its passages | apps/last-loop-lepin/api/src/edition/edition-removal.service.ts:15 | `await clearEditionPassagesWithin(executor, slug);` | PASS |
| A09 | K4 | "so an edition made again under the same slug starts empty" | apps/last-loop-lepin/api/src/edition/edition-removal.service.ts:13-18 | The transaction clears passages, punches and roster only. Failing case: `lepin-2027` in setup has one `shotgun_requests` row and a price of 1234 cents. Delete it, then create `lepin-2027` again. The request is still there and takes a seat, and the `edition_settings` row still holds 1234. Both reproduced by probes. `clearEditionRegistrations` exists (admin-registration.service.ts:198) and only the test seed calls it. Introduced: pre-existing, but the claim is new | FAIL (blocking) |
| A10 | K5 | A race fixture starts from no edition at all | apps/last-loop-lepin/api/src/__test/test-seed.service.ts:94-100, :106 | `for (const { slug } of await getAllEditions())` … `await removeSetupEdition(slug);`, called before `seedEdition` | PASS |
| A11 | K5 | `top-with-dnf-candidates` is two minutes into its second loop at every time of the hour | apps/last-loop-lepin/api/src/__test/test-seed.core.ts:55, :135 | `const TOP_RACE_STARTED_MINUTES_AGO = 62;` and `new Date(now.getTime() - TOP_RACE_STARTED_MINUTES_AGO * MINUTE_MS)`, with a loop of 60 minutes | PASS |
| A12 | K6 | The rule runs on every site | .oxlintrc.json:569 | `"borso/no-default-on-unread-data": "error"` in the block for `apps/*/site/**/*.{ts,tsx}`. `pnpm exec oxlint --quiet apps lint-rules` exits 0 | PASS |
| A13 | K6 | An empty text passes | lint-rules/no-default-on-unread-data.js:40 | `(node.value === null \|\| node.value === '')` | PASS |
| A14 | K6 | Each exception says on its line why the default states nothing | the added `eslint-disable-next-line` lines | Each added line has a reason after `--`, such as `-- the badge is not drawn at zero` (apps/talos/site/src/components/organisms/AppShell.tsx) | PASS |
| A15 | K7 | The recap says « Ça charge… » until the rounds are read, and « Aucun tour » only then | apps/banana-rush/site/src/components/organisms/RoundRecap.tsx:57 | `t(roundsQuery.data === undefined ? 'common.loading' : 'recap.empty')` | PASS |
| A16 | K8 | No number of ready tasks until the tasks are read | apps/mois-des-darons/site/src/components/organisms/CountdownPanel.tsx:63 | `end={tasks.data === undefined ? undefined : readyTasks}` | PASS |
| A17 | K9 | The alerts switch cannot be pressed until the phone knows | apps/mois-des-darons/site/src/components/organisms/AlertsToggle.tsx:28, :42 | `const isUnread = state === 'off' && alerts.data === undefined;` in `isDisabled` | PASS |
| A18 | K10 | `show()` waits until the page is idle and every transition has ended, never a fixed time | apps/archipel/browser/browser-table.test-utils.ts:53-61, :142-143 | `requestIdleCallback(resolve);` then `Promise.allSettled(transitions.map(async ({ finished }) => finished))`. `waitForTimeout(100)` is gone | PASS |
| A19 | K11 | `screens.ts` names each control partly hidden by something else | scripts/browser/screens.ts:16-29 | It samples two points, `[left + width / 2, top + 3], [left + width / 2, bottom - 3]`, of `a[href],button,input,select`. Failing case, run at 375x553: of a 200x60 button with its bottom covered, one with its left 90 px covered, one with its middle 40 px covered, and a `textarea` covered whole, only `"bottom covered" is partly hidden, 20 to 80 px` is printed | FAIL (blocking) |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist: "`reviewer` checks that each test named under a rule asserts that rule" (01-naming) | INVARIANTS.md and the named test read in full | `An edition that is deleted takes its runners, bibs, punches and passages with it.` at apps/last-loop-lepin/api/src/edition/INVARIANTS.md:37. The named test (edition.service.test.ts:207) records no punch. With `clearEditionPunchHistoryWithin` removed from the deletion, it still passes, and only a seed test fails. Introduced: this branch; Fix size: one file | FAIL (non-blocking) |
| B02 | Standards checklist: "`reviewer` checks that a test name states the behaviour and the condition" (10-testing) | test read in full | `leaves nothing of what was done since the last seed` at apps/last-loop-lepin/api/src/__test/test-seed.controller.test.ts:73. Settings changed since the last seed stay, because `removeEveryEdition` leaves `edition_settings` (A09). Introduced: this branch; Fix size: one file | FAIL (non-blocking) |
| B03 | Standards checklist: the other `reviewer` bullets | each changed source file and INVARIANTS.md read against them | No further finding. The multi-table deletion runs in `runInOneTransaction` (edition-removal.service.ts:13), and the mutations write from the response | PASS |
| B04 | No type assertion but `as const` and `as unknown`, no `any` | grep over the changed files | `any` appears only as an English word in test titles and in `expect.any(...)`; no assertion found | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | the seven touched apps | `scripts/pre-push-passed.sh 24c8cb9d15a1f34797b500b0441fadce945081da` printed `tests-archipel tests-banana-rush tests-last-loop-lepin tests-mois-des-darons tests-pragma tests-skull-king tests-talos` | 0 | PASS |
| C02 | repository tooling | the same command printed `oxlint knip tooling`. Also run here: `pnpm exec vitest run lint-rules/no-default-on-unread-data.test.js --reporter=verbose`, 13 passed | 0 | PASS |
| C03 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:e2e --changed 24c8cb9d15a1f34797b500b0441fadce945081da --reporter=verbose`: 35 files and 423 tests passed, `edition.service`, `edition.controller` and `test-seed.controller` among them | 0 | PASS |
| C04 | the other six apps, e2e | not run: no api/ or domain/ file changed | - | PASS |
| C05 | touched workspaces | every `*.utils.ts` has a sibling `*.utils.test.ts` or `.tsx` (loop over the seven apps, nothing missing) | 0 | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | K1: the server's pick | `describe('selectCurrentEdition')` at apps/last-loop-lepin/api/src/edition/edition.core.test.ts:25, `expect(selectCurrentEdition(editions)).toBe(current)` | PASS |
| D02 | K1: each write answers with `currentEdition` | `names the current edition in the answer to every write of an edition` at edition.controller.test.ts:121, `expect(await moved.json()).toMatchObject({ … currentEdition: { slug: 'lepin-2028' } })`. The answer to the reopening is sent and not asserted; it takes the same route as the start | PASS |
| D03 | K1: the page shows the answer to a start or a deletion, whatever the list | `is the race just started, though a list read before %s` at current-edition.test.tsx:84 and `is %s when the server says so once an edition is deleted` at :70, `expect(page.readShown()).toEqual(started)` | PASS |
| D04 | K1: the page shows the answer to a creation or a change | (none found). With `showTheCurrentEditionAnswered` taken out of `useCreateEdition`, then out of `useReplaceEdition`, all 1238 site tests pass each time. An organiser who creates the first edition would keep seeing the empty form | FAIL (blocking) |
| D05 | K2: a start or a finish shows its pending label and the edition stays | `keeps what was typed when the start of the race is refused…` at registration-settings-form.hook.test.tsx:278 and `moves to the edition the server names once the race is finished` at :300, `expect(screen.getByRole('button', { name: setup.updating })).toHaveProperty('disabled', true)` | PASS |
| D06 | K2: the delete button says that it is working | Only the disabled state is asserted, in `does not offer to delete again an edition whose deletion has no answer yet` (offline-writes.test.tsx:770). With `'admin.setup.deleting'` replaced by `'admin.setup.delete'`, all 2089 core tests pass | FAIL (non-blocking) |
| D07 | K3: a refused deletion or change reads the edition again | `is read again when the server refuses the write, because the edition has started` at current-edition.test.tsx:103, `expect(page.readShown()?.status).toBe('live')`; `shows the edition started when it started while its change was typed` at registration-settings-form.hook.test.tsx:318 | PASS |
| D08 | K3: a refused start, finish or reopening reads the edition again | (none found). With the `invalidateQueries` of `useTransitionEditionStatus`'s `onError` removed, all 2089 core tests pass. An organiser whose start is refused with 404, because the edition was deleted elsewhere, would keep the deleted edition on the screen | FAIL (blocking) |
| D09 | K3: what was typed stays, and the page says why | registration-settings-form.hook.test.tsx:278, `expectField(setup.name, 'Mine')` after the alert | PASS |
| D10 | K4: the passages go with the edition | `removeSetupEdition takes the roster, its bibs and its passages with it…` at edition.service.test.ts:207, `expect(await listPassagesForEdition('lepin-svc-cascade')).toEqual([])`. The rest of "starts empty" is A09 | PASS |
| D11 | K5: a race fixture starts from no edition | `leaves nothing of what was done since the last seed` at test-seed.controller.test.ts:73, `expect(await findEditionBySlug('lepin-2027')).toBeNull()` | PASS |
| D12 | K5: two minutes into the second loop at every time of the hour | `sets the top fixture two minutes into the second loop, seeded at %s` at test-seed.core.test.ts:82, `expect(now.getTime() - startsAt.getTime()).toBe(62 * 60 * 1000)` | PASS |
| D13 | K6: every site | **structural:** the glob `apps/*/site/**/*.{ts,tsx}` of the block holding .oxlintrc.json:569 | PASS |
| D14 | K6: an empty text passes, a list or a zero does not | lint-rules/no-default-on-unread-data.test.js, `an empty text, which draws nothing and leaves a read by slug unsent` (valid), `an empty list nobody read` (invalid) | PASS |
| D15 | K7 | `says that the rounds are loading until they are read, and only then that none was played` at RoundRecap.test.tsx:26, `expect(drawRecap(undefined)).not.toContain('Aucun tour')` | PASS |
| D16 | K8 | `gives no number of ready tasks while the tasks are not read…` at CountdownPanel.test.tsx:129, `expect(row.textContent).not.toMatch(/\d/)` | PASS |
| D17 | K9 | `subscribes this device, then removes it` in AlertsToggle.test.tsx, `expect(toggle).toHaveProperty('disabled', true)` before the read answers | PASS |
| D18 | K10 | routed to /visual-validation | routed to /visual-validation |
| D19 | K11 | routed to /visual-validation | routed to /visual-validation |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `createEdition` → `didInsertEdition` (edition.service.ts) | Check-then-write | Held by the primary key on `slug` with `onConflictDoNothing().returning(...)`. Concurrent test: `createEdition answers EditionAlreadyExistsError to the second of two simultaneous creates` | PASS |
| E02 | `replaceSetupEdition` → `didUpdateEditionInSetup` | Check-then-write | Held by `SELECT … FOR UPDATE` in the transaction and by `WHERE status = 'setup'` with `RETURNING`. Concurrent tests: `keeps both changes of two organisers…` and `refuses the later of two changes to the %s…` | PASS |
| E03 | `transitionEditionStatus` → `didUpdateEditionStatus` (edition.service.ts:214-223) | Two writers of one status | The update is `WHERE slug = …` and carries no status its author saw. Failing case: A starts then finishes the race; B's page, read before, still shows the setup form and B presses « Démarrer ». `PUT /status {live}` answers 200 and the finished race is live again, with A told nothing. Reproduced by a probe: expected `[409, 'finished']`, received `[200, 'live']`. It breaks `docs/standards/04-backend-architecture.md`, *Two changes to one thing*: "the later one is refused and its author is told". Introduced: pre-existing, in a function this branch changes | FAIL (blocking) |
| E04 | `removeSetupEdition` → `didDeleteEditionInSetup` (edition-removal.service.ts:14) | Check-then-write | Held by `DELETE … WHERE status = 'setup' RETURNING`. Concurrent test: `never lets a write that deletes an edition land on one started meanwhile` | PASS |
| E05 | `removeSetupEdition` → `deleteAllEditionPassages` (edition-removal.service.ts:15-17) | A passage recorded during the deletion | The passages are cleared before the roster. `recordAdminPassage` locks the runner row and inserts. Failing case: that insert is not committed when the deletion clears the passages; the deletion then waits on the runner row, the passage commits, and the runner is deleted. The passage of `alice` stays under the deleted slug, against K4. Reproduced by a probe on the local Postgres: one row left where none is expected. No concurrent test covers it. Clearing the roster first makes the deletion wait before it reads the passages | FAIL (blocking) |
| E06 | `applyRaceFixture` → `removeEveryEdition` | Several transactions | Test seed, mounted only under `ALLOW_TEST_SEED`; `app.test.ts` asserts 404 without the flag. No rule rests on two seeds at once | PASS |
| E07 | Module-level state | Per-process state | No module-level `let`, `Map` or `Set` is added in the API diff | PASS |

## Blocking findings

- A03 — the answer to a start, finish or reopening mixes a row read before the write with the new status
- A07 — a refused creation does not read the edition again
- A09 — registrations and settings outlive a deleted edition, so the slug does not start empty
- A19 — `screens.ts` misses a control covered at its side or its middle, and a `textarea`
- D04 — no test fails when the page ignores the answer to a creation or a change
- D08 — no test fails when a refused start, finish or reopening leaves the old edition on the screen
- E03 — a start from an old page makes a finished race live again, in silence (pre-existing)
- E05 — a passage recorded during a deletion outlives the edition

## Non-blocking findings

- B01 — the test named under the deletion invariant asserts nothing about punches
- B02 — the title of the seed test says "nothing" while the settings stay
- D06 — no test asserts the label of the delete button while it works

## Notes

- A03, E03: could `didUpdateEditionStatus` take the status its author saw in its `WHERE` and return the whole row? One statement would settle both.
- A09: a deleted edition may have paid registrations. Should its deletion clear them, or be refused while some exist? The spec does not say, and its sentence promises an empty slug.
- E05 was measured on Postgres. Production runs Aurora DSQL, where the locked runner row should make one of the two transactions fail at commit. That is inferred, not measured.
- A18: a transition that starts after the idle callback, or one chained to another, is not waited for. Can the page be idle between the end of the response and React's render? The Archipel browser suite was not run here, because it is CI's.
- `selectCurrentEdition` returns the first live edition when two are live, with no order in `listEditions`. Can two editions be live at once? Nothing refuses it, and the behaviour is unchanged.

## Verdict: FAIL
