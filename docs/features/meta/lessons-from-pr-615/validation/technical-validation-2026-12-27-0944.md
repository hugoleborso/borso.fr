# Technical validation — The server names the current edition, and an unread number is never drawn

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none, as the brief says
- Branch: claude/lessons-from-pr-615
- Base: 24c8cb9d15a1f34797b500b0441fadce945081da
- Run at: 2026-12-27T09:50:00Z
- Round: 2
- Reviewed: d95fe796e68c90eecbf48c689f0955e9a83d67ff
- Touched workspaces: @borso-app/last-loop-lepin, and repository tooling in `scripts/browser/`

This round reads only `git diff efba3475f4bc54695d85091db7053856f6ff45fd..HEAD`, one commit. The other rows stand in [`technical-validation-2026-12-27-0930.md`](technical-validation-2026-12-27-0930.md). The fix commit adds K12 and rewrites K4, so both have rows here. Banana Rush, Mois des darons and Archipel have no file in this diff.

2 use cases routed to /visual-validation (K10, K11); out of scope for category D. The `screens.ts` fix keeps its category A row.

Each planted defect and probe named below ran in this worktree and was removed. `git status` is clean.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | K3 | A refused creation leaves what was typed on the screen | apps/last-loop-lepin/site/src/lib/queries/editions.ts:92, with SetupPanel.tsx `isCurrentShown = currentEdition !== null && view === 'current'` | `onError: () => { void queryClient.invalidateQueries({ queryKey: editionKeys.all }); }`. Failing case: the page shows no edition. Another organiser creates `lepin-2027`. This organiser types the name "Mine", picks `mine.gpx`, creates `lepin-2027` and gets 409. The read brings the other edition, so `SetupPanel` replaces the creation form with the edit form. The name field reads "Theirs" and the track is gone. Under « Nouvelle édition » the name is back to "Last Loop Lépin". Reproduced by a probe that renders `SetupPanel`. With line 93 removed, the same probe keeps "Mine" and `mine.gpx`. Introduced: this branch, by the fix of round-1 row A07 | FAIL (blocking) |
| A02 | K4 | Runners, bibs, punches and passages go with the edition; registrations and settings stay | apps/last-loop-lepin/api/src/edition/edition-removal.service.ts:15-17 | `await clearEditionRoster(executor, slug);` then `clearEditionPassagesWithin`, then `clearEditionPunchHistoryWithin`. Nothing clears `shotgun_requests` or `edition_settings` | PASS |
| A03 | K12 | An edition goes from setup to live to finished, and back to setup | apps/last-loop-lepin/api/src/edition/edition.core.ts:19-23 | `setup: 'finished', live: 'setup', finished: 'live'`, read by `updateEditionStatus(slug, { from: STATUS_BEFORE[status], to: status })` at edition.service.ts:220. It agrees with the site's `NEXT_TRANSITION_BY_STATUS` | PASS |
| A04 | K12 | A start on an old page of a finished race is refused with « Changé entre-temps : Statut. » | edition.service.ts:222, edition.controller.ts:143-147, admin-errors.core.ts:50 | `if (edition.status !== status) throw new EditionPartChangedError(['status'], edition);`, answered 409, labelled `status: 'account.registration.status'` | PASS |
| A05 | K12 | The page then shows the race finished | apps/last-loop-lepin/site/src/lib/queries/editions.ts:155 | `void queryClient.invalidateQueries({ queryKey: editionKeys.all });` in `useTransitionEditionStatus`. See Notes for the case where a next edition exists | PASS |
| A06 | K5 | A race fixture still starts from no edition, now that a status moves one step at a time | apps/last-loop-lepin/api/src/__test/test-seed.service.ts:93-99 | `await seedEdition({ ...edition, status: 'setup' });` then `await removeSetupEdition(edition.slug);` | PASS |
| A07 | K11 | A control is named only when something else hides it | scripts/browser/screens.ts:21-23 | The new points at 25 % and 75 % of the width, 3 px from the top and bottom, fall outside a round button of 56 px. Failing case, run at 375x553: a free 56x56 button with `border-radius: 50%`, over a page and outside its parent's box, prints `"circle56" is partly hidden, 330 to 386 px`. A round 44 px button and a 70x44 pill print nothing. Archipel's `ReactionWheel.tsx:38` draws `h-14 w-14 … rounded-full` buttons in an `h-0 w-0` parent, which is this shape. Introduced: this branch; Fix size: one file | FAIL (non-blocking) |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A03, the answer mixes two states | `d95fe796e` edition.repository.ts:134, `.returning()` gives the row written. With the earlier read put back, `answers a start with the name another organiser gave…` fails | PASS |
| R02 | A07, a refused creation does not read the edition again | `d95fe796e` editions.ts:92. The edition is read again, and the hook test fails without it. What this does to the form is A01 | PASS |
| R03 | A09, registrations and settings outlive the edition | Dismissed in part: "registrations and settings outlive a deleted edition as before, because a registration may be paid. The spec no longer promises an empty slug." "As before" holds: `removeSetupEdition` at the base clears only punches and roster. "May be paid" holds: `paidAt` and `paidAmountCents` at registration.schema.ts:47-49, and an edition is deletable while in setup, when places are paid. K4 now says they stay, and no sentence of the spec promises an empty slug | PASS |
| R04 | A19, `screens.ts` misses a side, a middle and a `textarea` | `d95fe796e` screens.ts:18-23. The four round-1 cases, run again at 375x553, are all named: bottom, left 90 px, middle 40 px, `textarea` | PASS |
| R05 | D04, no test of the answer to a creation or a change | `d95fe796e` current-edition.test.tsx:148. With the answer ignored in `useCreateEdition`, then in `useReplaceEdition`, the matching case fails each time | PASS |
| R06 | D08, no test of a refused start | `d95fe796e` current-edition.test.tsx:148 and registration-settings-form.hook.test.tsx:300. Both fail with the `invalidateQueries` of the transition removed | PASS |
| R07 | E03, an old page makes a finished race live again | `d95fe796e` edition.repository.ts:134. Three tests fail with the status taken out of the `WHERE` | PASS |
| R08 | E05, a passage recorded during a deletion outlives it | `d95fe796e` edition-removal.service.ts:15. `removes a passage recorded while the edition is being deleted` fails in the old order | PASS |
| R09 | B01, the named test asserts nothing about punches (non-blocking) | `d95fe796e` edition.service.test.ts:308. It fails with the punch deletion removed | PASS |
| R10 | B02, the seed test's title says "nothing" (non-blocking) | `d95fe796e` test-seed.controller.test.ts:73, now `starts again from the runners, the passages and the editions of the fixture` | PASS |
| R11 | D06, no test of the delete button's label (non-blocking) | `d95fe796e` offline-writes.test.tsx:778. It fails with the label replaced | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist: the `reviewer` bullets | each source file of the fix diff and `edition/INVARIANTS.md` read against them | No finding. `updateEditionStatus` returns the row it wrote and derives nothing. The new invariant names a test that asserts it (R07). The deletion stays in one transaction | PASS |
| B02 | No type assertion but `as const` and `as unknown`, no `any` | grep over the changed files | `STATUS_BEFORE` uses `as const satisfies`. `any` appears only in `expect.any(...)` | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | `scripts/pre-push-passed.sh efba3475f4bc54695d85091db7053856f6ff45fd` printed `typecheck-last-loop-lepin … tests-last-loop-lepin` | 0 | PASS |
| C02 | repository tooling | the same command printed `knip architecture-externals oxlint … tooling` | 0 | PASS |
| C03 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:e2e --changed efba3475f4bc54695d85091db7053856f6ff45fd --reporter=verbose`: 35 files and 426 tests passed | 0 | PASS |
| C04 | @borso-app/banana-rush, @borso-app/mois-des-darons, @borso-app/archipel | not run: no file of theirs in this round's diff. Round 1 holds their rows | - | PASS |
| C05 | @borso-app/last-loop-lepin | the fix diff adds or changes no `*.utils.ts` | - | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | K3: a refused creation leaves what was typed | (none found). `current-edition.test.tsx:148` tests the hook alone and draws no form. This is the missing test of A01 | FAIL (blocking) |
| D02 | K4: runners, bibs, punches and passages go | `removeSetupEdition takes the runners, bibs, punches and passages with it` at edition.service.test.ts:289, `expect(await listEditionPunches('lepin-svc-cascade')).toEqual([])` at :308 | PASS |
| D03 | K4: a passage recorded at the same instant goes too | `removes a passage recorded while the edition is being deleted` at edition.service.test.ts:261, `expect(await listPassagesForEdition(editionSlug)).toEqual([])` at :279 | PASS |
| D04 | K4: registrations and settings stay | **structural:** the transaction at edition-removal.service.ts:13-18 names neither table | PASS |
| D05 | K12: setup, live, finished, setup | `transitionEditionStatus moves setup → live → finished → setup` in edition.service.test.ts, `expect((await getEdition('lepin-svc-go-live')).status).toBe(status)` | PASS |
| D06 | K12: a start on an old page is refused, and the race stays finished | `refuses a start pressed on an old page once the race is finished…` at edition.service.test.ts:233, `expect(await getEdition('lepin-svc-old-page')).toEqual(finished)` at :243 | PASS |
| D07 | K12: the page says « Changé entre-temps : Statut. » and shows the race finished | `says that the status changed when an old page starts a finished race, and shows it finished` at registration-settings-form.hook.test.tsx:300, `toBe(changedMeanwhile('Statut'))` at :307 and the reopen button at :308 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `transitionEditionStatus` → `updateEditionStatus` (edition.repository.ts:134) | Check-then-write | Held by one conditional statement, `and(eq(editionsTable.slug, slug), eq(editionsTable.status, from))` with `.returning()`. The read after a lost update only words the refusal. Concurrent test: `answers a start with the name another organiser gave the edition while it started` at edition.service.test.ts:246 | PASS |
| E02 | `removeSetupEdition` (edition-removal.service.ts:13-18) | A passage recorded during the deletion | `recordAdminPassage` locks the runner row, and the deletion now takes that row before it clears the passages. Concurrent test at edition.service.test.ts:261 | PASS |
| E03 | `removeEveryEdition`, `retireRaceEdition` (test-seed.service.ts) | Several statements | Test seed, mounted only under `ALLOW_TEST_SEED`. No rule rests on two seeds at once | PASS |
| E04 | Module-level state | Per-process state | The API diff adds one constant, `STATUS_BEFORE`, never written | PASS |

## Blocking findings

- A01 — a creation refused because another organiser made the first edition loses the name, the dates and the track that were typed
- D01 — no test draws the creation form after a refusal that brings an edition

## Non-blocking findings

- A07 — `screens.ts` calls a free round button of 56 px partly hidden

## Notes

- A01 and D01 are one defect and its missing test. It needs a page that shows no edition, because the creation form otherwise sits under « Nouvelle édition » and stays there.
- A05: when a next edition is already in setup, the server names that one as current. A refused start of the finished race then moves the page to the next edition, under « Changé entre-temps : Statut. ». Is that what K12 means by "shows the race finished"? K1 says so, K12 does not.
- R04: a control covered only at its corner is still missed. A 120 px button with its top-left 25 px covered printed nothing. Is that enough for K11's "each control partly hidden"?
- R08 was measured on Postgres. On Aurora DSQL one of the two transactions should fail at commit. That is inferred, not measured.

## Verdict: FAIL
