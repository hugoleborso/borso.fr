# Technical validation — Defects found before the review

- Spec: [`../inventory.md`](../inventory.md)
- Plan: none (kaizen sweep)
- Branch: claude/quirky-darwin-wbesov
- Base: 116881d4c4c2eb9b89a15dc605fb0e908c46f235
- Run at: 2026-12-30T04:47:00Z
- Round: 1
- Reviewed: 3d3677712c970d9baa37c08e17a2fb16bd727ca9
- Touched workspaces: @borso-app/last-loop-lepin, @borso-app/borsouvertures, root tooling (`scripts/`)

This is round 1 on the revision made since [`0410`](./technical-validation-2026-12-30-0410.md), a round 2 that passed. It reads one commit, `3d3677712`, with no merge. The other rows of the inventory stand in the earlier reports and are left out. The commit dismisses no finding of `0410`. It says it fixes both non-blocking ones, and A02 and A03 check that.

0 use cases routed to /visual-validation; out of scope for this report.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Row 21 | `pnpm screens` gives each page a clock that runs, so Talos's graph is measured with its links | scripts/screens/walk-screens.ts:70 | `const readNow = () => fixed + Math.floor(performance.now());`, read by both `new Date()` and `Date.now()`. `pnpm screens talos --only '^graph map'` was run with each clock, with a picture of every size. On the « usual » map at 1280x720, the old clock draws no link and the new one draws the 14. Both runs end on « no defect », 108 measures. `git log -S FIX_DATE` dates the still clock from #622 | PASS |
| A02 | Behaviour 9; `0410` A04 | A team already on screen is not said unknown above its own form | apps/last-loop-lepin/site/src/routes/TeamJoinPage.tsx:144, team-join.core.ts:23 | `<Show when={isTeamUnknown(team)}>`, with `return !hasRead(team) && isNotFoundError(team.error);`. The case of `0410` was run on the page: team read, then 404 on the next reading. The text of the page does not change | PASS |
| A03 | Commit message; `0410` B01 | "Last Loop no longer says "Try again" twice in the row of a failed reading" | apps/last-loop-lepin/site/src/components/organisms/first-read-failure.core.ts:104 | `return key === 'registration.error.generic' ? 'common.unread' : key;` changes the generic sentence alone. **Failing case, run:** `/compte` opened while `fetch` throws `TypeError: Failed to fetch` → the row reads « No connection. Try again. » beside the button « Try again », and « Pas de connexion. Réessaie. » beside « Réessayer » in French (`self-punch.no-connection`, en.json and fr.json:185). A 500 is fixed and reads « Loading failed. ». Introduced: this branch; Fix size: one file and its two catalogues | FAIL (non-blocking) |
| A04 | Behaviour 9 | A first reading that fails still shows its error and a way to try again | first-read-failure.core.ts:118, FirstReadNote.tsx:21 | `if (failed !== undefined) return selectSentenceKey(failed.state.error);`, drawn by `<RetryNote sentence={t(key)} …>`. `common.unread` is in both catalogues, line 4 | PASS |
| A05 | Commit message | Borsouvertures decides on the failed write itself whether to try again | apps/borsouvertures/site/src/lib/event-store.adapter.ts:99 | `const last = first.error instanceof AbortedWithoutReasonError ? await attempt() : first;`. As before, a refusal to open the database is thrown at once under `'open'`, and each try has its own connection, closed in `finally` | PASS |
| A06 | Behaviour 5 | The level of a dantotsu is unchanged by `readKind` | scripts/quality/dantotsu-ways.core.ts:59 | `return stripQuotes(String(readField(document, KIND_FIELD)));`. An absent kind reads `'null'` or `'undefined'` in place of `''`. Neither is in `LEVEL_OF_KIND`, so the entry stays `open` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist, 05: "`reviewer` checks both product invariants on every screen a change touches" | the six changed source files of the two applications, read in full | The one repeated text is A03, counted there | PASS |
| B02 | Standards checklist, the other `reviewer` bullets | the same files, with the blueprints `core-decision`, `core-message-selection` and `adapter-storage-keyed-by-record` printed | `isTeamUnknown` is a positive claim, decided from values, marked `// @FollowsBlueprint core-decision`. `common.unread` stands beside `common.loading` | PASS |
| B03 | Assertions are `as const` or `as unknown`, and no `any` | `grep -nw any` and `grep -nE '\bas (unknown\|[A-Z{])'` on the changed files | Two hits, the word « any » in two test titles | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin, @borso-app/borsouvertures, core | `scripts/pre-push-passed.sh 116881d4c4c2eb9b89a15dc605fb0e908c46f235` printed `typecheck-borsouvertures typecheck-last-loop-lepin knip architecture-externals oxlint tests-borsouvertures tests-last-loop-lepin commitlint tooling` | 0 | PASS |
| C02 | both applications, e2e | not run: no api/ or domain/ file changed | – | PASS |
| C03 | root tooling | `tooling` is in the line of C01. `pnpm exec vitest run scripts/quality/dantotsu-ways.core.test.ts scripts/quality/quality-dashboard.core.test.ts --reporter=verbose` was run too, 82 tests passed | 0 | PASS |
| C04 | the walk of the screens | `pnpm exec vitest run --config vitest.screens.config.ts scripts/screens/walk-screens.browser.test.ts --reporter=verbose`, 32 tests. The root configuration does not select this file | 0 | PASS |
| C05 | both applications | Each `*.utils.ts` has its `*.utils.test.ts` beside it, by a search of the two folders | 0 | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Row 21, "a test opens a page that waits on the clock" | `it('lets time pass on the page, for a drawing that waits on the clock')` at scripts/screens/walk-screens.browser.test.ts:66, `expect(faults).toEqual([])` :71. Red with the old clock: « does not show text=drawn » | PASS |
| D02 | The walk still opens each page at its date | `it('finds nothing on a screen that opens and fits, at the date of the walk')` in the same file, `shows: 'text=2026-10-15T10:00 2026-10-15T10:00'` :56 | PASS |
| D03 | 9. A team never read is said unknown on a 404 alone | `it('is the answer for a team never read, and for no other failure')`, team-join.core.test.ts:51-52, `expect(isTeamUnknown({ data: undefined, error: GONE })).toBe(true)` and the 500 `.toBe(false)` | PASS |
| D04 | 9. The page of a team already read does not say it unknown | `it('leaves alone the team on screen when a later reading no longer finds it')`, team-join.core.test.ts:56, `expect(isTeamUnknown({ data: {}, error: GONE })).toBe(false)`, holds the decision. No test holds the page to it. **Failing case, run:** TeamJoinPage.tsx:144 put back to `isNotFoundError(team.error)` → the defect of `0410` A04 returns and the 395 tests of `site/src/routes/`, the first-read files and `offline-writes.test.tsx` stay green. failed-refresh.test.tsx only loses the connection, and never answers 404. Fix size: one test | FAIL (non-blocking) |
| D05 | 9. The new sentence of a failed first reading | `it.each(FAILED_FIRST_READS)('says it once on $page when $path fails, and reads again on a press')`, first-read-failure.test.tsx:250, `expect((await screen.findByRole('alert')).textContent).toBe(unread)` | PASS |
| D06 | A write refused for a reason is tried once | `it('tries once a write the browser refuses for a reason, and keeps the reason')`, event-store.adapter.test.ts:100, `expect(vi.mocked(factory).open.mock.calls).toHaveLength(1)` :107. Red when every failure is tried again | PASS |
| D07 | A write aborted without a reason is tried once more, then given up | `it('writes once more when the browser aborts a write without a reason')` and `it('gives up when the browser aborts the second try too')`, `expect(failure).toMatchObject({ message: 'notes failed to write' })` :97 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none on a server | Does the diff write to a database or keep state on a server? | No. The commit changes no `*.service.ts`, `*.repository.ts` or `*.controller.ts`, and no file under `api/` | PASS |
| E02 | `putStoredEvents` → `runStoreOperation` (event-store.adapter.ts), in the browser's IndexedDB | Can the second try write twice? | No. The first try was aborted, so it kept nothing, and `store.put(event)` replaces the event of the same `id` (`KEY_PATH = 'id'`) | PASS |

## Blocking findings

None.

## Non-blocking findings

- A03 — With no connection, the failure row of Last Loop still says « Try again. » in its sentence and again on its button. The commit message says it no longer does.
- D04 — No test opens the Last Loop team page on a 404 after the team was read, so the fix of the page can be undone with every test green.

## Notes

- The commit says two tests of `scripts/quality` kill the mutants CI found alive. Mutation was not run, because the session and CI run it.
- The new clock changes the walk of every application. Only Talos's graph map was walked here. The other walks are CI's.
- The probes ran in this worktree and every file was put back. A line about D04 was logged by mistake in the branch's friction log at 04:45. It is a finding, not friction, and can be deleted.

## Verdict: PASS
