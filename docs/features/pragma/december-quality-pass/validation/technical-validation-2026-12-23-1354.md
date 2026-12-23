# Technical validation — pragma stays in place on a phone, calls less and goes back where it should

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none, a Tier 1 change
- Branch: claude/pensive-gates-gch1fz
- Base: fbbae1fbf82ae9f3eff36d40980211a2fba99fd3
- Run at: 2026-12-23T14:15:00Z
- Round: 1
- Reviewed: b5b261a605e3ad9250a4dde53f43836303fe926e
- Touched workspaces: @borso-app/pragma (site only) for this spec. The range also changes tests and the Vitest config of @borso-app/borso-fr, and one test of @borso-app/borsouvertures

1 use case routed to /visual-validation; out of scope for this report. It is the width half of behaviour 7.

**Scope of this review.** The range changes behaviour 4 (the visitor), behaviour 7 and behaviour 8 of the spec. It changes no code that decides behaviours 1, 2, 3, 5 and 6, so they have no row here. The range holds no merge. It also carries code of two other specs, `writes-survive-the-network` and `meta/faster-core-tests`. I ran their tests and did not grade that code against those specs, except where it decides whether a failed change is told, which is behaviour 8.

`S` is `apps/pragma/site/src`. "Probe" means a temporary test, deleted since. It rendered the real component on a real query client with `fetch` stubbed, and read every `role="alert"` on the page. The read probes loaded the data, then answered 500 to every refresh. The change probes answered 400 to the write. Two controls show that the probe sees a message when there is one: `CatalogPage` said "The latest data could not be loaded. Check the connection." and `TasksPage` said "The change could not be saved. Try again."

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 4 | "A visitor who is not signed in has no socket, and gets the same refresh." | S/lib/query-client.setup.ts:66-76, S/lib/queries/network-retry.core.ts:18-21 | `const isKeptLive = isSignedIn(queryClient);` then `return !isKeptLive && read.state.status === 'success' && read.isStale();` | PASS |
| A02 | Behaviour 4 | A signed-in member is still refreshed by the socket, not twice | S/lib/queries/auth.queries.ts:33-35 | `return queryClient.getQueryData<SessionProbeResult>(authKeys.session())?.authenticated === true;`, now shared by the socket and by A01 | PASS |
| A03 | Behaviour 7 | The practice screen keeps room under its header, because the class no longer travels without the code that keeps the room | S/components/molecules/PinnedHeader.tsx:10 and :20, S/components/organisms/PracticeHeader.tsx:33 | `const PINNED_HEADER_CLASS =` is no longer exported, and its one user sets `ref={reserveRoomForPageHeader}`. The practice header is `<PinnedHeader className="mb-0 flex flex-col">` | PASS |
| A04 | Behaviour 8 | "never in a code such as `unknown-error` or `songs 500`" | S/components/molecules/FailureNotice.tsx:19-22 | `{t(changeError === null ? 'common.readFailed' : 'gear.writeFailed')}`. The notice takes the error and never prints it. A grep of the site for `unknown-error`, `search-failed` and a rendered `error.message` finds no code left on a screen | PASS |
| A05 | Behaviour 8 | "A failed read says the latest data could not be loaded, which stays true when the saved copy shows" | S/lib/read-outcome.utils.ts:9-13, used at S/components/organisms/SongTakes.tsx:49, S/components/organisms/SessionTakes.tsx:64, S/routes/compos/CompositionsPage.tsx:60 | `if (missing.length === 0) return 'read';`: a read that holds a saved copy never counts as failed. **Failing cases, by probe.** Load the takes of a song, then answer 500 to the refresh: the saved takes show, the read is in error, and no alert shows. Same for the takes of a session and for `/compos`. **The two takes screens are a regression of this branch**: at the base both rendered `common.loadFailed` on `takesQuery.isError`, saved copy or not, and this diff removes it. `/compos` was already silent at the base | FAIL (blocking) |
| A06 | Behaviour 8 | "A failed change says it could not be saved", on the home page | S/routes/home/HomePage.tsx:72 | `const taskSheet = useTaskSheet();`, whose `pageError` this page never renders. TasksPage.tsx:86 and SessionTasks.tsx:44 do. **Failing case, by probe:** tick a task on `/app`, the server answers 400 to `PUT /api/tasks/task-1`. No alert shows. The same tick on `/tasks` says "The change could not be saved. Try again." Pre-existing: the base did not render `errorMessage` there either | FAIL (blocking) |
| A07 | Behaviour 8 | Same, for quick sign-in | S/components/organisms/PasskeysCard.tsx:37 and :45 | `const isCut = isCutByNetwork(registerPasskey.error);` is the only failure shown, and `removePasskey.mutate({ passkeyId })` has none. **Failing cases, by probe:** the server answers 400 to `POST /api/me/passkeys`, or to `DELETE /api/me/passkeys/p1`. No alert shows in either case. Pre-existing, in a file this branch edited to say the network cut | FAIL (blocking) |
| A08 | Behaviour 8 | Same, for the removal of a calendar | S/components/organisms/CalendarFeedCard.tsx:57-62 | `onSuccess: () => setCalendarFeedMessage(t('account.calendarFeedRemoved')),` with no failure branch. **Failing case, by probe:** confirm Remove, the server answers 400 to `DELETE /api/me/calendar-feeds/feed-1`. No alert shows. Pre-existing, in a file this branch edited | FAIL (blocking) |
| A09 | Behaviour 8 | Same, for the title of a composition | S/routes/compos/SketchPage.tsx:90 | `rename.mutate({ id: composition.id, title });`, and nothing reads `rename.error`. **Failing case, by probe:** rename "Avignon" to "Lyon", the server answers 400 to `PATCH /api/compositions/c1`. No alert shows. By reading, `remove.mutate` at :105 is the same. Pre-existing, in a file this branch edited | FAIL (blocking) |
| A10 | Behaviour 8 | A failed change is told even when a notice about another change shows up meanwhile | S/lib/change-failure.utils.ts:22-30 | `(key) => knownAtStart?.has(key) !== true && !claimedKeys.has(key),`: any notice raised since the change left is taken for its own, whichever change it names. **Failing case, by probe on the real outbox:** a change "X" waits on the phone from an earlier opening. The app opens and the member saves "A" on another row at once. The server answers 404 to X and 400 to A. The only notice names X, and `selectChangeFailure` returns `null` for A, so nothing says A was lost. Without X, the same failure of A is told. Introduced by this branch | FAIL (blocking) |
| A11 | Behaviour 8 | "A message that already says more, such as a track another song holds, stays as it is" | S/components/organisms/SongEditHeader.tsx:71 | `{t('gear.writeFailed')}` is the generic branch only. The taken track keeps its sentence and its link, see D09 | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the TypeScript files added or changed in the range | exit 0, no output | PASS |
| B02 | No type assertion but `as const` and `as unknown`, no `any` | grep on the same files | prose, test titles, `expect.any` and `import * as Sentry` only | PASS |
| B03 | Standards checklist: "checks that a key's dotted path names the screen and the element" (09-i18n) | changed files read against it | `t(changeError === null ? 'common.readFailed' : 'gear.writeFailed')` at S/components/molecules/FailureNotice.tsx:21. The key of the gear screen now serves every screen, also at AddSongForm.tsx:136 and SongEditHeader.tsx:71. At the base only SessionGearPage.tsx used it. `bars.searchFailed` likewise serves the song search at SongSearch.tsx:59. Introduced: this branch; Fix size: 5 call sites and two locale files | FAIL (non-blocking) |
| B04 | Type check | `pnpm --filter @borso-app/pragma run typecheck` | exit 0 | PASS |

## C. Tests pass

`<base>` is `fbbae1fbf82ae9f3eff36d40980211a2fba99fd3`.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed <base> --coverage --reporter=verbose`: 163 files, 1326 tests, 100 % coverage. `query-client.setup.test.ts`, `network-retry.core.test.ts`, `PracticeModePage.test.tsx`, `FailureNotice.test.tsx`, `ReadStatus.test.tsx`, `change-failure.utils.test.ts` and `unread-lists.test.tsx` ran | 0 | PASS |
| C02 | @borso-app/pragma | e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/pragma | `scripts/mutate-changed.sh <base> apps/pragma`: 929 mutants killed, 3 timed out, 0 survived, score 100 | 0 | PASS |
| C04 | @borso-app/borso-fr | `pnpm --filter @borso-app/borso-fr run test:core --changed <base> --coverage --reporter=verbose`: 11 files, 31 tests | 0 | PASS |
| C05 | @borso-app/borso-fr | `scripts/mutate-changed.sh <base> apps/borso-fr`: 25 mutants killed, 0 survived, and the dry run of the changed config passed | 0 | PASS |
| C06 | @borso-app/borsouvertures | `pnpm --filter @borso-app/borsouvertures run test:core --changed <base> --coverage --reporter=verbose`, with `shipped-puzzles.audit.test.ts` | 0 | PASS |
| C07 | the three | Every `*.utils.ts` has a sibling `*.utils.test.ts` | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 4: a visitor is refreshed at the first gesture | `is read again once at the first gesture of a visitor, who has no live connection` at S/lib/query-client.setup.test.ts:313. Assertion: `expect(await countReadsOnReturn(300_000)).toBe(1)` | PASS |
| D02 | 4: a member is not read twice | `is left to the live connection of a signed-in member, so no read leaves twice` at S/lib/query-client.setup.test.ts:321. Assertion: `expect(await countReadsOnReturn(300_000)).toBe(0)` | PASS |
| D03 | 7: the practice header keeps its room | `keeps room under its pinned header, so the title of the current song shows` at S/routes/sessions/PracticeModePage.test.tsx:121. Assertion at :128: `expect(rootStyle.getPropertyValue(HEADER_HEIGHT_PROPERTY)).toBe('101px')` | PASS |
| D04 | 7: the title shows at every width | routed to /visual-validation | routed to /visual-validation |
| D05 | 8: a failure is a sentence in the member's language, never a code | `says a failed read in a sentence in %s`, in English and in French, in S/components/molecules/FailureNotice.test.tsx. Assertion: `expect(screen.getByRole('alert').textContent).toBe(sentence)` | PASS |
| D06 | 8: a failed read with no saved copy says so | `says so for the %s, never that there is nothing` at S/unread-lists.test.tsx:138. Assertion: `expect(screen.getAllByText(READ_FAILED).length).toBeGreaterThan(0)` | PASS |
| D07 | 8: a failed read says so while the saved copy shows | None found for the takes of a song, the takes of a session or `/compos`. `unread-lists.test.tsx` only renders them with no saved copy. A test that loads the takes, answers 500 to the refresh and expects the sentence fails today, see A05 | FAIL (blocking) |
| D08 | 8: a failed change says it could not be saved | Covered on the pages that say it, such as `says a refused save inside its open sheet, then on the page once the sheet is closed` at S/routes/band/TasksPage.test.tsx:149, with `toBe('The change could not be saved. Try again.')`. None found for the home page, quick sign-in, the removal of a calendar or the title of a composition, see A06 to A09. None for a notice about another change, see A10: `is still told when the only notice belongs to another change that failed meanwhile` in S/lib/change-failure.utils.test.ts only covers a notice already claimed by a change of the same opening | FAIL (blocking) |
| D09 | 8: a message that already says more stays | `names the song already holding the Deezer track, with a link to it` at S/components/organisms/SongEditForm.test.tsx:118. Assertion: `expect(within(alert).getByRole('link', { name: 'Get Lucky' }).getAttribute('href')).toBe(` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None | Does the range write to a database or keep server state? | `git diff --stat <base> HEAD -- apps/pragma/api apps/pragma/domain` prints nothing. The module-level state added, such as `noticedFailures`, lives in one browser tab | PASS |

## Blocking findings

- A05 — the takes of a song, the takes of a session and `/compos` say nothing when the refresh fails over a saved copy. The two takes screens said it before this branch.
- A06 — a task ticked on the home page and refused by the server says nothing.
- A07 — quick sign-in refused by the server, or its removal refused, says nothing.
- A08 — a calendar whose removal is refused says nothing.
- A09 — a composition whose new title is refused says nothing.
- A10 — a failed change is not told when an older kept change is refused while it is on its way.
- D07 — no test of a failed read over a saved copy on the screens of A05.
- D08 — no test of a failed change on the screens of A06 to A09, nor of the case of A10.

## Non-blocking findings

- B03 — `gear.writeFailed` and `bars.searchFailed` now serve screens other than the ones their paths name.

## Notes

- A06 to A09 are older than this branch. They block because behaviour 8 covers every read and every change, with no exception. If the operator meant only the screens that showed a code, the spec has to say so.
- By reading only, not by probe, these changes also have no failure shown: `scoreSong`, `setVoteStatus` and `closeVote` in SetlistVotePage.tsx, `castVote` and `retractVote` in AudienceVoteList.tsx, `deleteTake` and `deleteComment` in TakePlayer.tsx, and the save in ContactDetailsCard.tsx. Do they fail silently as A06 to A09 do?
- By reading only, other screens use `selectReadOutcome` alone and so share the rule of A05, such as InspirationsPage.tsx and the sessions and tasks of HomePage.tsx. Should the fix be in that one function rather than screen by screen?
- In the home page probe, `GET /api/me` answered 500 like the other refreshes. `useSignedInMember` (S/lib/queries/me.queries.ts) turns that answer into `null` and a success, so the member's tasks left the page with no message. It is older than this branch. Is a failed profile read meant to look like no member?
- MasteryMatrix.tsx has three imports above its `/** @Feature mastery */` comment. OutreachTemplateAction.tsx still says it follows `organism-query-owning`, but its mutation now comes from a prop. No `reviewer` bullet covers either.

## Verdict: FAIL
