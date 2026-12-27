# Technical validation — An action made offline fails at once, and says so

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none
- Branch: claude/pensive-ptolemy-ardt4u
- Base: 8ace148d8e834a28f5ef78748f381242d0d1870d
- Run at: 2026-12-27T04:15:10Z
- Round: 2
- Reviewed: 501b247f7d07f433ab15a965089af554f933e8aa
- Touched workspaces: `@borso-app/last-loop-lepin`

The previous report, [`technical-validation-2026-12-27-0445.md`](technical-validation-2026-12-27-0445.md), was a round 1 that failed, so this is a round 2. It reads one commit, `501b247f7`, and no merge is in the range. The commit dismisses no finding.

The commit also carries new scope. It rewrites G14, which now names the race page, the page of a runner, the archives and the tabs of the organisers, adds registrations, events and editions, and rules what a list reads and what a later failed read keeps. Categories A and D walk that new sentence, in files round 1 never read where it leads there. Every other row stands in the earlier reports.

0 use cases routed to /visual-validation; out of scope for this report.

In the tables, `LL` is `apps/last-loop-lepin/site/src`. The probes ran the whole `App` in jsdom, in temporary test files now deleted. In them, « unread » means that the request answers 503, retries included.

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A03, D04: « 0 boucle » in Corrections | `501b247f7` LL/components/organisms/CorrectionPanel.tsx:202, `const loopFinishes = events.data?.loopFinishes;` then `null` prints « — ». Test at LL/offline-writes.test.tsx:473, case « Corrections », red when the count is computed from an empty list | PASS |
| R02 | A04, D05: Pointage and DNF | `501b247f7` LL/routes/AdminPage.tsx:210, `isRead={isPanelRead(panelTab, standings.data !== undefined)}`. Probe: « Chargement… » alone. Same test, cases « Pointage » and « DNF », both red with `isPanelRead(panelTab, true)` | PASS |
| R03 | A05, D05: the two cases quoted, on the race page and the page of a runner | `501b247f7` LL/routes/SpectatorPage.tsx:230 and LL/routes/RunnerProfilePage.tsx. Probe: « En course — », « Chargement… », and `Dossard #1 · rang 1` with no count. Tests at LL/offline-writes.test.tsx:497 and :512, red for each condition taken out. Other places of the same pages fail, in A03 and A04 | PASS |
| R04 | A06: the count kept when a second read fails | `501b247f7` LL/components/organisms/RunnerAdminPanel.tsx, `roster.data === undefined ? t('common.empty-value') : runners.length`. Probe: still « Coureurs · 1 » 200 ms after the refusal | PASS |
| R05 | D06: no test for A06 | A test was added at LL/offline-writes.test.tsx:487, and it does not catch the defect. **Case:** put the defect back, `!roster.isSuccess ? t('common.empty-value') : runners.length`. The test passes, in three runs out of three. It asserts right after `refetchQueries()`, before the screen has drawn the refusal. With a 200 ms wait before the last assertion, the same defect prints « Coureurs · — » and the test goes red, and the branch stays green. Fix size: one line, waiting for the refusal to be drawn | FAIL (blocking) |

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | G14, archives | Runners never read are not announced as none | LL/components/organisms/ArchivedEditionCard.tsx:45, :46, :55 | `loops: archive.data?.loopCount ?? 0`, `starters: archive.data?.starterCount ?? 0`, `{archive.data?.standingCount ?? 0}`. **Case:** open `/archives` with one finished edition and its podium unread. Probe: `0 boucles · 0 partants`, `0` `Debout`, above `Classement non disponible.` The same zeros show while the first read is on its way (from the code). Introduced: pre-existing. Fix size: one file | FAIL (blocking) |
| A02 | G14, tabs of the organisers | Editions never read are not announced as none | LL/routes/AdminPage.tsx:189, :198 | `<Show when={isTabBlockedByMissingEdition(tab, edition !== null)}>`, where `edition` is `currentEdition.data?.edition ?? null`. **Case:** open `/admin` as an organiser with `/api/editions/current` unread, during a race. Probe on Pointage and on Coureurs: `Aucune édition active`. On Configuration, the form `Créer une édition` stands in place of the live edition. Introduced: pre-existing. Fix size: one file | FAIL (blocking) |
| A03 | G14, race page | Runners never read are not announced as none | LL/routes/SpectatorPage.tsx:188; LL/components/organisms/CourseCard.tsx:107-108 | `<Show when={runner?.length === 0}>` prints `course-card.no-runner`. **Case:** open `/` with the standings unread and press « Coureur » in the map card. Probe: `Aucun coureur ici.`, beside the « Chargement… » of the list. Introduced: pre-existing. Fix size: two files | FAIL (blocking) |
| A04 | G14, page of a runner | A runner never read is not announced as missing, and what was read stays alone when a later read fails | LL/routes/RunnerProfilePage.tsx:72 | `<Show when={runner.isError}>` prints `runner-profile.not-found`, whatever the refusal. **Case 1:** `/r/alice` with her runner answering 503. Probe: `Coureur introuvable.` **Case 2:** her page is read, then a later read answers 503. Probe: `Coureur introuvable.` above her whole page. A true 404 should still say it. Introduced: pre-existing. Fix size: one file | FAIL (blocking) |
| A05 | G14, "a list reads « Chargement… »" | The unread lists of runners and of punches say so | LL/components/organisms/RunnerAdminPanel.tsx; LL/components/organisms/CorrectionPanel.tsx:209, :140; LL/routes/RunnerProfilePage.tsx:127 | These lists draw nothing at all. **Case 1:** Corrections with the roster unread. Probe: no text under the tabs. **Case 2:** Coureurs with the roster unread. Probe: `Coureurs · —` `Ajouter`, and no list text. **Case 3:** Corrections, Alice open, her punches unread. Probe: nothing under her name. **Case 4:** `/r/alice` with her punches unread. The panel of her loops is gone, without a word. Introduced: this branch, where the sentence was hidden with nothing in its place. Fix size: three files, with the `WhenRead` the branch adds | FAIL (blocking) |
| A06 | G14, "What was read once stays when a later read fails" | An empty list that was read keeps its sentence | LL/components/organisms/RunnerAdminPanel.tsx:80; LL/components/organisms/CorrectionPanel.tsx:209, :140; LL/components/organisms/RegistrationsPanel.tsx:98 | `roster.isSuccess` turns false on a later refusal. **Case:** an edition with no runner, the roster read, then refused. Probe, Coureurs: `Aucun coureur inscrit.` goes away. Probe, Corrections: `Aucun pointage` goes away and the tab is blank. The conditions at CorrectionPanel.tsx:140 and RegistrationsPanel.tsx:98 have the same shape (from the code). The last report accepted them under the older sentence of G14. Introduced: this branch. Fix size: one line in each place, `data !== undefined` | FAIL (blocking) |
| A07 | G14, archives | Editions never read are not announced as none, and the count is left out | LL/routes/ArchivesPage.tsx:24, :29 | `<Show when={editionList.data !== undefined}>` around the count and `<WhenRead isRead={editionList.data !== undefined}>` around the sentence | PASS |
| A08 | G14, registrations | Unread registrations read « Chargement… » | LL/components/organisms/RegistrationsPanel.tsx:94 | `{registrations.data === undefined ? t('common.loading') : t('admin.registrations.counts', { ...counts })}` | PASS |
| A09 | G14, events | Unread events of the race page read « Chargement… » | LL/routes/SpectatorPage.tsx:260 | `<WhenRead isRead={events.data !== undefined}>` around `LiveFeed` | PASS |
| A10 | O2 | The sheet of a runner shows only what that sheet did (A10 of the last report) | LL/components/organisms/RegistrationsPanel.tsx:225, :229 | `setRefusedRequestId(refusal === null ? null : row.requestId)` fixes the case quoted then, and its test at RegistrationsPanel.test.tsx:177 is red without it. The other order still fails. **Case:** press « Marquer remboursé » on Bob, open the sheet of Alice, press « Définir », her password is refused, then Bob's refund is refused. Probe, text of the sheet of Alice: `Une erreur est survenue. Réessaie.`, which is Bob's. Introduced: this branch. Fix size: one file | FAIL (non-blocking) |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint and types | `pnpm exec oxlint --type-aware apps/last-loop-lepin/site`, and `run typecheck` in the workspace | both exit 0, oxlint prints nothing | PASS |
| B02 | Only `as const` and `as unknown`, no `any` | `grep -nwE "any\|as"` on the changed TypeScript files | only `as const` | PASS |
| B03 | Standards checklist | the changed source files read in full against the `reviewer` bullets, and `WhenRead.tsx` against the blueprint `branchless-render` it names | No finding beside the rows of category A. No `VOCABULARY.md` or `INVARIANTS.md` changed | PASS |

## C. Tests pass

`scripts/pre-push-passed.sh 1f8bb47012513a65d5d125496a44007a51033dc7` printed no gate, so the run is mine.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:core --changed 1f8bb47012513a65d5d125496a44007a51033dc7 --coverage --reporter=verbose`; 7 files, 176 tests, `offline-writes.test.tsx` among them, coverage 100 on `admin-tabs.core.ts` | 0 | PASS |
| C02 | @borso-app/last-loop-lepin | e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/last-loop-lepin | a sibling test for every `*.utils.ts` | none missing | PASS |

## D. Test coverage of spec

The tests of R01 to R05 are not repeated here. Each PASS below was seen red with the line it covers taken out.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | G14, Inscrits unread | `it.each(…)('does not announce as none, on « %s », what is not read')` at LL/offline-writes.test.tsx:473, case « Inscrits »; `expect(await screen.findByText(said)).toBeDefined()` | PASS |
| D02 | G14, race page, unread list and unread events | `it('does not announce on the race page that nobody runs while the race is not read')` at :497; `expect(await screen.findAllByText(loading)).toHaveLength(2)` | PASS |
| D03 | G14, archives, unread editions, the sentence | `it('does not announce that no race is archived while the editions are not read')` at :506; `expect(screen.queryByText(french.archives.empty)).toBeNull()` | PASS |
| D04 | G14, archives, unread editions, the count left out | (none). With `<Show when={true}>` around the count, every test of `offline-writes.test.tsx` still passes. The code is right, so nothing breaks today | FAIL (non-blocking) |
| D05 | G14, the podium of an archive unread (A01) | (none) | FAIL (blocking) |
| D06 | G14, the current edition unread on the tabs of the organisers (A02) | (none) | FAIL (blocking) |
| D07 | G14, « Coureur » in the map card (A03) | (none). The test D02 never presses « Coureur » | FAIL (blocking) |
| D08 | G14, the runner of the page unread, or refused after a first read (A04) | (none) | FAIL (blocking) |
| D09 | G14, « Chargement… » on the unread lists of runners and punches (A05) | (none). The tests at :473, :480 and :512 check the count or the absence of the empty sentence only | FAIL (blocking) |
| D10 | G14, an empty list read once, then refused (A06) | (none) | FAIL (blocking) |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None on the server | Does the diff write to a database or keep state per process? | `git diff --stat 1f8bb47012513a65d5d125496a44007a51033dc7..HEAD` lists files under the `site` folder of Last Loop and `docs` only | PASS |

## Blocking findings

- R05 — Last Loop: the new test of the kept count passes with the defect put back, so it guards nothing.
- A01, D05 — Last Loop, archives: an edition whose podium was never read shows « 0 boucles · 0 partants » and « 0 Debout ».
- A02, D06 — Last Loop, organisers: when the current edition was never read, the tabs say « Aucune édition active », and Configuration offers to create one.
- A03, D07 — Last Loop, race page: « Coureur » in the map card says « Aucun coureur ici. » while the runners are unread.
- A04, D08 — Last Loop, page of a runner: any failed read says « Coureur introuvable. », even above a page already read.
- A05, D09 — Last Loop: the unread lists of Coureurs, of Corrections, of the punches of a runner and of the loops on their page are blank, where G14 says « Chargement… ».
- A06, D10 — Last Loop: the sentence of an empty list that was read goes away when a later read fails, and Corrections turns blank.

## Non-blocking findings

- A10 — Last Loop, Inscrits: the refused refund of Bob still shows in the sheet of Alice when her own password was refused just before.
- D04 — Last Loop, archives: no test sees the count of editions left out while unread.

## Notes

- Two rounds are spent on this revision. A01 to A04 are places the wider sentence of G14 reaches and the commit did not. Was G14 meant to reach all of them? If not, narrowing the sentence settles those four, and R05, A05 and A06 stay.
- With the events read and the standings unread, the feed of the race page drops every event of a runner, because `namedEntry` in LL/components/organisms/live-feed.core.ts returns nothing for a name it does not know. « Suivis » would then print « Aucun événement ». This is inferred from the code, not probed. Should the feed wait for the standings too?
- On Pointage at a station, `passages.data?.passages ?? EMPTY_PASSAGES` in LL/components/organisms/PunchPanel.tsx counts nobody as passed while the passages are unread. G14 names punches and not passages. Should it cover them?

## Verdict: FAIL
