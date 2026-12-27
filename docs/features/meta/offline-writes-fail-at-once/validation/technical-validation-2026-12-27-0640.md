# Technical validation — An action made offline fails at once, and says so

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none
- Branch: claude/pensive-ptolemy-ardt4u
- Base: 501b247f7d07f433ab15a965089af554f933e8aa
- Run at: 2026-12-27T04:58:23Z
- Round: 2
- Reviewed: 3b129d43a5b4f709407c97695ed3d37522759f68
- Touched workspaces: `@borso-app/last-loop-lepin`

The previous report, [`technical-validation-2026-12-27-0600.md`](technical-validation-2026-12-27-0600.md), was a round 1 that failed, so this is a round 2. It reads one commit, `3b129d43a`, and no merge is in the range. The commit dismisses no finding. Every other row stands in the earlier reports.

The commit carries new scope. It changes the API of Last Loop, which round 1 never read, and it rewrites G16. Categories A, D and E walk those two.

0 use cases routed to /visual-validation; out of scope for this report.

In the tables, `LL` is `apps/last-loop-lepin/site/src` and `API` is `apps/last-loop-lepin/api/src`. The site probes ran the whole `App` in jsdom over a fake server. The API probe ran on the local Postgres. All were temporary files, now deleted.

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A02, D02: an edition deleted while the list is unread stays on the screen | `3b129d43a` LL/lib/queries/editions.ts:168, `onSuccess: ({ currentEdition }) => {` writes the edition the server names. Probe: `/api/editions` answers 503, Edition 2027 deleted, the form of Edition 2028 takes its place. Test at LL/lib/queries/delete-edition.test.tsx:67, red without the write | PASS |
| R02 | A03, D02: a second deletion brings the first edition back | `3b129d43a` LL/lib/queries/editions.ts: `useEditionList()` is gone from `useDeleteEdition`, and line 169 skips the answer of the first deletion while a second one runs. Probe with 2027, 2028 and 2029, a `DELETE` of 300 ms, list read then unread: 2027 never comes back, 2029 ends on the screen. Test at delete-edition.test.tsx:76, red without line 169 | PASS |
| R03 | A10, D09: the list of loops is gone without a word when the edition is unread | `3b129d43a` LL/routes/RunnerProfilePage.tsx:130, `<WhenRead isRead={edition.data !== undefined && punches.data !== undefined}>`. Test at LL/offline-writes.test.tsx:635, red without the first condition | PASS |

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | G16 | "at once when the list of editions was read" | LL/lib/queries/editions.ts, `onMutate` of `useDeleteEdition` | `writeTheCurrentEditionDerivedFrom(queryClient, nextList);`. Probe: 50 ms after the tap, with a `DELETE` of 300 ms, the next edition shows | PASS |
| A02 | G16 | "with the answer of the server otherwise" | API/edition/edition.service.ts:242; API/edition/edition.controller.ts, `.delete('/:slug'` | `return getCurrentEdition();` and `return context.json({ slug, deleted: true, currentEdition });` | PASS |
| A03 | G16 | "Two deletions in a row never bring the first one back", when both are of the same edition | LL/lib/queries/editions.ts:169 | `if (queryClient.isMutating({ mutationKey: editionKeys.all }) > 1) return;` drops the answer of the first deletion, on the belief that the next mutation will settle the screen. When that one is refused, its rollback puts back the deleted edition. **Case:** list unread, a `DELETE` that takes 1.5 s. The organiser deletes Edition 2027, which stays on the screen meanwhile, opens « Coureurs », comes back to « Configuration », where the new form has its button enabled, and deletes it again. The server deletes 2027, then answers 404. Probe, once both have answered: the form still shows Edition 2027 under « Cette édition n'existe pas. », while the server holds 2028. Nothing corrects it until the edition is read again. It takes a slow network and a change of tab, so it is rare. Introduced: this branch. Fix size: one file | FAIL (blocking) |
| A04 | None, A14 of the last report | The ticket of a station counts nobody while its passages are unread | LL/components/organisms/PunchPanel.tsx:237 | `punched: hasReadPassers ? punchedCount : unread,` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Logging invariant of `CLAUDE.md`, and `docs/standards/04-backend-architecture.md`, « One wide event per unit of work »: "That line alone tells what was asked, on which objects" | read in full, and the events of the e2e run | `return getCurrentEdition();` at API/edition/edition.service.ts:242 runs `'edition.slug': current?.slug` (:173), which overwrites the slug of the deleted edition. **Case:** `DELETE /api/admin/editions/lepin-2027` with 2028 left. The event of the e2e run reads `"http.request.method":"DELETE"`, `"edition.slug":"lepin-2028"`, `"http.route":"/api/admin/editions/:slug"`, `"outcome":"success"`. It says that 2028 was deleted, and `lepin-2027` is nowhere in it. The deletion cannot be undone, so its only trace names the wrong edition. Introduced: this branch. Fix size: one file | FAIL (blocking) |
| B02 | Lint and types | `pnpm exec oxlint --type-aware apps/last-loop-lepin`, and `run typecheck` in the workspace | both exit 0, oxlint prints no finding | PASS |
| B03 | Only `as const` and `as unknown`, no `any` | `grep -nwE "any\|as"` on the changed files of `editions` and `edition` | only `as const` | PASS |
| B04 | Standards checklist | `edition.service.ts`, `edition.controller.ts`, `editions.ts` and the changed parts of the two other files read against the `reviewer` bullets | "a mutation whose full result the client already holds reconciles from the response rather than refetching" holds, `onSuccess` refetches nothing. No finding beside A03, B01 and E01. No `VOCABULARY.md` or `INVARIANTS.md` changed | PASS |

## C. Tests pass

`scripts/pre-push-passed.sh` printed no gate, for either SHA, so the runs are mine.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:core --changed 501b247f7d07f433ab15a965089af554f933e8aa --coverage --reporter=verbose`, from the older base, so it holds more than the fix; 16 files, 264 tests, `offline-writes.test.tsx` and `delete-edition.test.tsx` among them, coverage 100 | 0 | PASS |
| C02 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:e2e --changed b097e67687dc8dc973268e744732d4aa9d9d4239 --reporter=verbose`; 35 files, 404 tests, `edition.controller.test.ts` among them | 0 | PASS |
| C03 | @borso-app/last-loop-lepin | a sibling test for every `*.utils.ts` | none missing | PASS |

## D. Test coverage of spec

« Red » means that I put the defect back and the test named went red.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | G16, at once when the list was read | `it('never brings back an edition deleted just before')` at LL/lib/queries/delete-edition.test.tsx:76; `expect(page.currentSlug()).toBe('lepin-2027')` at :80, before any answer. Red without the optimistic write | PASS |
| D02 | G16, with the answer of the server otherwise, on the site | `it('shows the next current edition the server names, when the list was never read')` at :67; `toBe('lepin-2027')` at :72. Red. `it('shows no edition once the last one is deleted')` at :96; `toBeUndefined()` at :101. Red | PASS |
| D03 | G16, the same, on the API | `it('names the edition that becomes the current one when it deletes an edition')` at API/edition/edition.controller.test.ts:60; `currentEdition: { slug: 'lepin-2028' }` at :81, `{ currentEdition: null }` at :86 | PASS |
| D04 | G16, two deletions of two editions | the test of D01; `toBe('lepin-2028')` at :88, after the first answer. Red without line 169 of `editions.ts` | PASS |
| D05 | G16, the second deletion refused (A03) | (none). In every test of the file, the server accepts each deletion | FAIL (blocking) |
| D06 | A station with its passages unread (A14, D15 of the last report) | `it('counts nobody at a station whose passages are not read')` at LL/offline-writes.test.tsx:642; `findByText('—/1')` at :651. Red, for the ticket and for the filters | PASS |
| D07 | G14, a runner never read is not announced as missing (D11 of the last report) | `it('does not announce a runner as missing when their page is not read')` at LL/offline-writes.test.tsx:590 still does not catch it. The commit added `await untilDrawn()`, which is 50 ms. **Case:** put `runner.isError` back. The test passes, three runs out of three. With 1500 ms in that place, the defect turns it red and the branch stays green. The code is right, so nothing breaks today | FAIL (non-blocking) |
| D08 | G14, "What was read once stays when a later read fails" (D13 of the last report) | `it.each(…)('keeps on %s what was read of %s when a later read fails')` at :617. Red for the punches and the edition of a runner, the standings of the race page and of an archived race. `it('keeps the registrations when a later read fails')`, red | PASS |
| D09 | G14, no failure sentence over what was read, on a card of the archives, on the current edition of the race page, and on the edition and the events of an archived race | (none). `isLoadingError` put back to `isError`, one at a time in the four places, leaves every test of the file green. The third row of :617 loses the podium, and never looks for « archives.standings-unavailable ». The code is right, so nothing breaks today | FAIL (non-blocking) |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `DELETE /api/admin/editions/:slug` → `removeSetupEdition` → `deleteEdition` (API/edition/edition.service.ts:234) | Check-then-write | `if (existing.status !== 'setup') throw …` (:236) reads the status before the transaction, and the repository deletes on the slug alone, `.where(eq(editionsTable.slug, slug))`. **Case:** one organiser deletes `lepin-r` while another starts it. The status goes to `live` between the check and the delete. Probe on Postgres, the delete held by a lock on `loop_punches` while the race starts: status `live`, then the removal succeeds and the edition is gone, with its roster and its punches. `API/edition/INVARIANTS.md` says « An edition that has started can no longer be deleted », and its test runs one request at a time. The delete has to carry the status and decide on its `RETURNING`, before the roster and the punches go, with a test that fires both at once. Introduced: pre-existing, on a write path this commit changes. Fix size: one file, and its repository | FAIL (blocking) |
| E02 | State kept per process | Does the diff add a module-level variable to the API? | `edition.service.ts` and `edition.controller.ts` hold none but the two routers | PASS |

## Blocking findings

- A03, D05 — Last Loop, Configuration: with the list unread, an edition deleted twice stays on the screen though the server deleted it.
- B01 — Last Loop API: the log line of a deletion names the edition that remains, and never the one deleted.
- E01 — Last Loop API: an edition started while it is being deleted is deleted live, with its runners and its punches.

## Non-blocking findings

- D07 — Last Loop, page of a runner: the test of an unread runner still passes with the defect put back.
- D09 — Last Loop: no test sees a failure sentence appear over what was read, in four places.

## Notes

- `removeSetupEdition` now reads the list of editions after its transaction. If that read fails, the server answers 500 for a deletion that is done, and the site puts the edition back with a failure message. This is inferred from the code, not probed. Should a failed read there still answer that the edition is deleted?
- Two rounds are spent on this revision.

## Verdict: FAIL
