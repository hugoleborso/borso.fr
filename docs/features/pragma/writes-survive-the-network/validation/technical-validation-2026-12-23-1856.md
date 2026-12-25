# Technical validation — What a member enters in pragma survives the network

- Spec: [`../spec/spec.md`](../spec/spec.md), with behaviour 8 of [`december-quality-pass`](../../december-quality-pass/spec/spec.md), which it names
- Plan: [`../plan/plan.md`](../plan/plan.md)
- Branch: claude/pensive-gates-gch1fz
- Base: a869d9efe0d362af632fbceb3031892efe7b0645
- Run at: 2026-12-23T19:41:00Z
- Round: 1
- Reviewed: 2d661db55cecd009c46a57358c23ec222d6b73ec
- Touched workspaces: @borso-app/pragma (site only), eslint-rules, docs

`S/` stands for `apps/pragma/site/src/`. The base already holds most of this feature. The range amends behaviour 8 of both specs and touches behaviours 6 and 11, so the rows below cover those. Behaviours 1 to 5, 7, 9, 10 and 12 were not amended.

2 use cases routed to /visual-validation; out of scope for this report. They are what the notice covers over an open sheet, and its layout at 375 px.

The values marked "probe" come from a temporary test file that rendered the real pages with a signed-in member and a stubbed `fetch`. It was deleted.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A00 | Behaviour 8, quality pass 8 | spec amended after the plan; files taken from the diff | the diff | none of the amended sentences has a plan section | PASS |
| A01 | Behaviour 8, quality pass 8 | "Once the form is closed, the sentence shows what was typed, so it can be read and copied." The one place stays quiet "only while that sentence is on the screen, so nothing is said twice and nothing goes silent" | S/lib/failure-notice.store.ts:65-73, S/components/molecules/failure-said.hook.ts:8 | `for (const error of news) saidFailures.add(error);` then `keepRefusalQuiet(key); void outbox.dismissRefusal(key);`. The hook runs this when the sentence mounts and nothing undoes it when it leaves. **Failing case (probe):** another member deleted an inspiration. Edit its note to "my long typed words", save, the server answers 404 `inspiration-not-found`. The sheet says "Another member deleted this inspiration.". Close the sheet: no alert is on the page, the outbox holds 0 refusals, and the typed words are nowhere. **Second case (probe):** type a setlist note, the server refuses it, "Not saved" shows on the Info tab. Go to the Lineup tab: nothing says the refusal any more. The message of `f51f3a09d` says "The notice stays quiet only while a more precise sentence is on the screen", which this code does not do | FAIL (blocking) |
| A02 | Behaviour 8 | "the sentence shows what was typed", for every kept change | S/lib/typed-texts.core.ts:1-31 | `TYPED_FIELDS` has `'url'` and no `youtubeVideoId`. **Failing case (probe):** the body of an inspiration, `{ youtubeVideoId: 'dQw4w9WgXcQ', title: 'T', artist: 'A', note: 'n', … }`, gives `["T","A","n"]`. A member pastes a YouTube link in *New inspiration*, closes the sheet before the answer, and the server refuses it: the sentence shows the title, the artist and the note, and the link is lost. Introduced: this branch. Fix size: one file | FAIL (blocking) |
| A03 | Behaviour 8 | A refusal is kept with what was typed when it comes at once, late or after a restart | S/lib/outbox.store.ts:100-104, S/lib/outbox.core.ts:252 | `await queue.keepRefused(change, isSetAside);` and `typedTexts: listTypedTexts(readBody(change)),` | PASS |
| A04 | Behaviour 8 | A refusal is said in one place | S/lib/failure-notice.core.ts:86 | `const isToldByOutbox = error instanceof ChangeSetAsideError \|\| error instanceof KeptRefusalError;` keeps the generic sentence away from what the outbox names | PASS |
| A05 | Behaviour 8 | A text says it is saved only once the server has it, and says it is kept while it waits | S/components/molecules/latest-text-save.hook.ts:53-60 | `onKept: () => { apply({ kind: 'saveKept', text });` and `onAnswered: () => {` … `apply({ kind: 'saveSucceeded', text });` | PASS |
| A06 | Behaviour 8 | A change set aside is said to be not saved, and its control is named for what it does | S/components/molecules/RefusedChangeNotice.tsx:23,41 | `t(change.canSendAgain ? 'common.changeNotSaved' : 'common.changeRefused')` and `label={t('common.dropChange')}` | PASS |
| A07 | Quality pass 8 | A failed change is said until the same change goes through | S/components/organisms/BandLinksSection.tsx:28,34 | `const newLink = useNewRecordId();` and `add.mutateAsync({ id: newLink.id, ...values })`, so a second try has the identity of the first | PASS |
| A08 | Quality pass 8 | A track another song holds is said once | S/components/molecules/DeezerTrackTakenNotice.tsx:16 | `const sentence = useFailureSaid(takenTrack.error);` | PASS |
| A09 | Quality pass 8, behaviour 11 | An unread row is told from a row that is gone | S/lib/found-row.utils.ts:21-22 | `if (rowsById === undefined) return 'unread';` `return rowsById[id] ?? 'gone';` | PASS |
| A10 | Quality pass 8 | A comment that could not be read never shows as an empty field to save | S/components/organisms/TransitionCommentModal.tsx:46,67,77 | `if (draft === null) return;` and `disabled={draft === null \|\| save.isPending}` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the changed TypeScript and JavaScript files | exit 0, no output | PASS |
| B02 | No type assertion but `as const` and `as unknown`, no `any` | grep on the same files | only prose and `expect.any` | PASS |
| B03 | Standards checklist: "a `find…` returns `null` rather than a sentinel" (01-naming) | changed source read, as diffs for the pages and in full for the new modules of `lib/` | `if (rowsById === undefined) return 'unread';` at S/lib/found-row.utils.ts:21. `docs/standards/06-data-fetching.md` prescribes this very function in this branch, so the two standards now disagree. Introduced: this branch; Fix size: N call sites, or one line in 01-naming | FAIL (non-blocking) |

## C. Tests pass

`<base>` is a869d9efe0d362af632fbceb3031892efe7b0645.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed <base> --coverage --reporter=verbose`: 199 files, 1898 tests, among them `refused-changes.test.tsx`, `FailureNotice.test.tsx`, `one-missing-read.test.tsx`, `outbox.store.test.ts`, `typed-texts.core.test.ts`. Coverage 100% | 0 | PASS |
| C02 | @borso-app/pragma | e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | eslint-rules | `pnpm exec vitest run --root . eslint-rules --reporter=verbose`: 54 files, 1003 tests | 0 | PASS |
| C04 | @borso-app/pragma | `scripts/mutate-changed.sh <base> apps/pragma`: score 100.00, no survivor | 0 | PASS |
| C05 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run typecheck` | 0 | PASS |
| C06 | whole repository | `pnpm exec knip` | 0 | PASS |
| C07 | @borso-app/pragma | every `*.utils.ts` has a sibling test | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | A refusal said by a form's sentence is said, with the words typed, once that form is closed | None. Two tests assert the opposite: "leaves a refusal to the form that says it, before and after it closes, with no flash" at S/components/organisms/refused-changes.test.tsx:102, `expect(shown.filter((text) => text.includes(REFUSED))).toEqual([]);` (:114), and "leaves a refusal to the sentence of its sheet, for good, …" at S/components/organisms/FailureNotice.test.tsx:187, `expect(readAlerts()).toEqual([]);` after the sheet is gone | FAIL (blocking) |
| D02 | A form closed before the answer: its words are shown | "keeps the words of a form that closed before the answer" at S/components/organisms/refused-changes.test.tsx:95, `expect((await screen.findByRole('alert')).textContent).toContain('Strings');` (:99) | PASS |
| D03 | The sentence shows each kind of typed text, a pasted video link included | None for the link. S/lib/typed-texts.core.test.ts:6 lists nine fields one by one, and no test compares the list with what the forms send | FAIL (blocking) |
| D04 | A refusal that comes at once is kept with its words | "keeps a quick refusal too, with what was typed, and reports nothing" at S/lib/outbox.store.test.ts:264, `toMatchObject([{ typedTexts: ['A'], canSendAgain: false }])` | PASS |
| D05 | A refusal after a restart is said | "says and reports a refusal received after a restart, …" at S/lib/outbox.store.test.ts:310, `expect(reopened.read().refused).toHaveLength(1);` (:322) | PASS |
| D06 | One place, over an open sheet | "names a refused change and shows what was typed, over an open sheet, once" at S/components/organisms/refused-changes.test.tsx:77, `expect(screen.getAllByRole('alert')).toHaveLength(1);` (:89) | PASS |
| D07 | A text is said to be kept, then saved only after the answer | "says the details are kept on the phone while the server is late, and saved once it answered" at S/components/organisms/ContactDetailsCard.test.tsx:71, `expect(screen.queryByText('Contact details saved.')).toBeNull();` (:85) | PASS |
| D08 | A note kept, then refused | "says the note is kept on the phone while the server is late, then what it answered" at S/components/organisms/entry-note-save.hook.test.tsx:72, `expect(result.current.display).toBe('failed');` (:81) | PASS |
| D09 | A change set aside is said to be not saved | "says that a change set aside was not saved, never that it was refused, and offers to send it again" at S/components/molecules/RefusedChangeNotice.test.tsx:31, `toContain('A change was not saved.')` (:40) | PASS |
| D10 | A failed change is said until it is closed | "tells a refused change nobody said, until the member closes it" at S/components/organisms/FailureNotice.test.tsx:157, `await waitFor(() => expect(readAlerts()).toEqual([]));` (:162) | PASS |
| D11 | Or until the same change goes through | "sends a refused link again under the same id, and drops the sentence once it is saved" at S/components/organisms/BandLinksSection.test.tsx:145, `expect(new Set(sentIds).size).toBe(1);` (:170) and `expect(screen.queryByRole('alert')).toBeNull()` (:168) | PASS |
| D12 | An inspiration sheet closed before a refusal: it is said | "tells an edit refused because the inspiration is gone, though its sheet closed first" at S/routes/inspirations/InspirationsPage.test.tsx:125, `'The change could not be saved. Try again.'` (:138) | PASS |
| D13 | A note refused while another tab of the sheet is shown | "tells a refused note while the member is on another tab of the song sheet" at S/routes/setlists/SetlistEditorPage.test.tsx:214, `findByText('The change could not be saved. Try again.')` (:228) | PASS |
| D14 | A track already taken is said once | "says once that an edited song took a track another song holds, …" at S/routes/catalog/SongDetailPage.test.tsx:334, `expect(screen.getAllByRole('alert')).toHaveLength(1);` (:352) | PASS |
| D15 | A screen states nothing false about what it could not read | "says nothing on %s that no page says once everything is read" in S/one-missing-read.test.tsx, `expect(statements).toEqual({});` | PASS |
| D16 | An unread name is never an identifier | "is never replaced by the id of the song in the results of a vote" at S/unread-lists.test.tsx:430, `not.toContain(OTHER_ID)` (:439) | PASS |
| D17 | An unread name is never "nobody" | "does not say that nobody has an object whose holder it cannot name" at S/components/organisms/StageItemCard.test.tsx:54, `expect(holder.selectedOptions[0]?.textContent).toBe('');` (:58) | PASS |
| D18 | An unread comment offers no field to save | "offers no empty field and no Save while the comment could not be read" at S/components/organisms/TransitionCommentModal.test.tsx:116, `expect(screen.queryByRole('textbox')).toBeNull();` (:121) | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Database writes | Does the diff write to a database? | No. `git diff <base>...HEAD --name-only` lists no file under `apps/pragma/api` or `apps/pragma/domain`, and no `*.service.ts`, `*.repository.ts` or `*.controller.ts` | PASS |
| E02 | Module state added in the browser: `const saidFailures = new WeakSet<object>();` (S/lib/failure-notice.store.ts:35), `const quietKeys = new Set<string>();` (S/lib/kept-refusal.store.ts:2), `appendByBatchAndSong` (S/lib/queries/entry-appends.store.ts:3) | Does a rule stated for the application rest on it? | No server process holds any of it. Each serves one tab. The defect of the first two is row A01 | PASS |

## Blocking findings

- A01 — A refusal said once by a form is silenced and deleted with the words typed, so nothing tells it after the form closes.
- A02 — The sentence of a refused inspiration leaves out the YouTube link the member pasted.
- D01 — No test of A01, and two tests assert the opposite of the spec.
- D03 — No test of A02.

## Non-blocking findings

- B03 — `findRow` answers the sentinels `'unread'` and `'gone'`, which 01-naming refuses and 06-data-fetching now prescribes.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- "is quiet about the read a screen says itself, through a retry too" (S/components/organisms/FailureNotice.test.tsx:125) also expects silence once the sentence is gone and the read has not answered. Can a real page drop its sentence while the read is still in error? If so it is A01 for reads.
- `appendByBatchAndSong` never drops an entry. Does it matter in a tab left open for days?
- Closing the setlist song sheet flushes the note, which by reading sends a refused note again. The second case of A01 therefore holds while the sheet stays open on another tab.

## Verdict: FAIL
