# Technical validation — What a member enters in pragma survives the network

- Spec: [`../spec/spec.md`](../spec/spec.md), with behaviour 8 of [`december-quality-pass`](../../december-quality-pass/spec/spec.md), which it names
- Plan: [`../plan/plan.md`](../plan/plan.md)
- Branch: claude/pensive-gates-gch1fz
- Base: a869d9efe0d362af632fbceb3031892efe7b0645
- Run at: 2026-12-23T22:07:36Z
- Round: 2
- Reviewed: a22c65717a713dbcb38c599f5bccafc40d151de4
- Touched workspaces: @borso-app/pragma (site and test helpers), scripts, docs

`S/` stands for `apps/pragma/site/src/`. This round reads only `2d661db55cecd009c46a57358c23ec222d6b73ec..HEAD`. No commit message of that range dismisses a round-1 finding.

2 use cases routed to /visual-validation; out of scope for this report. They are a sentence scrolled into view inside a sheet, and the first press on a control while a field has the focus.

The values marked "probe" come from temporary test files, now deleted. `git status` is clean apart from this report.

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A01, a refusal said once by a form was silenced and deleted | `a22c65717` S/lib/failure-notice.store.ts:85-86: `claims.delete(claim);` then `for (const key of readKeptRefusals(listUnsaid(claim, claimed))) letRefusalBeTold(key);`. The claim ends with its sentence, and the change is no longer dismissed | PASS |
| R02 | A02, the pasted YouTube link was left out | `a22c65717` S/lib/typed-texts.core.ts:39: `if (name === VIDEO_FIELD && typeof value === 'string') return [buildYoutubeWatchUrl(value, 0)];`. Every other field is shown unless it is named as hidden | PASS |
| R03 | D01, no test of A01 and two tests asserting the opposite | `a22c65717` S/components/organisms/refused-changes.test.tsx:102, `expect(alert.textContent).toContain('Strings');` (:118) after the form closed, and S/components/organisms/FailureNotice.test.tsx:127, `expect(readAlerts()).toEqual([READ_FAILED]);` (:138). S/refused-forms.test.tsx:163 also opens each form, refuses it with 400 and 404, closes it, and asserts `expect([...words].filter((word) => !said.includes(word))).toEqual([]);` (:210) | PASS |
| R04 | D03, no test of A02 | `a22c65717` S/lib/kept-routes.test.ts:40 reads the texts of every kept route from its request schema and compares the hidden ones with a list that gives a reason for each (:43) | PASS |
| R05 | B03, `findRow` answers sentinels that 01-naming refused | `a22c65717` docs/standards/01-naming.md:342: "except `findRow`, whose `'unread'` and `'gone'` are two absences `06-data-fetching.md` tells apart" | PASS |

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 8 | "The refused change stays until the member drops it, sends it again, or changes the same thing with success" | S/lib/outbox-rows.core.ts:124 | The fix added `readRowFields(change)` to `identifySending`, which decides that an accepted change replaces a refused one. For every method but `POST` it holds the **values** of all fields that are not typed texts: status, kind, dates, colours, `deezerTrackId`, `youtubeVideoId`, `assigneeId`. **Failing case (probe, real `ImprovementsPage` and outbox):** open "Dark mode on stage", type the title "Louder", save, the server answers 400. In the same sheet set the status to `planned` and the title to "Quieter", save, the server answers 200 and the sheet closes. The notice still says "The server refused a change. Improvements Louder", and the outbox holds 1 refusal. The same steps without the status change leave 0 refusals and no alert. **Second case (probe on `selectReplacedRefusals`):** `PUT /api/songs/:id` refused with `deezerTrackId: '111'`, then accepted with `'222'` or `null`, replaces 0 refusals, against 1 with the same track. A member who corrects the track another song holds is still told the song was refused. By reading, the previous code compared only the method, the path, the created id and the field names, so both cases cleared. Introduced: this branch, in `a22c65717`. The value is needed only where the path names no row, such as `/api/mastery/defaults` and `/api/notifications/preferences` | FAIL (blocking) |
| A02 | Data shapes, "Note of what left" | `localStorage` keeps "the path, the member and the identifiers of the last change that left for each row" | S/lib/outbox-rows.core.ts:90 | `body: JSON.stringify({ id: readCreatedId(change), named, ...readRowFields(change) }),`. **Failing case (probe):** `PUT /api/songs/:id` sent with track `'111'`, then with `'222'`, leaves two notes for one row, `{"id":null,"named":[],"deezerTrackId":"111"}` and the one with `"222"`, where the spec keeps the last. Statuses, due dates and the id of a pasted video are written there too. No wrong screen was found. Same cause as A01 | FAIL (non-blocking) |
| A03 | Behaviour 8 | "Saving another row never clears it", for a row named in the body | S/lib/outbox-rows.core.ts:44 | `JSON.stringify(readRowFields(earlier)) === JSON.stringify(readRowFields(later));` | PASS |
| A04 | Behaviour 8 | "one refused change is never counted twice" | S/lib/outbox.store.ts, `keep` | `const sentAgain = isAtRisk ? [] : selectSentAgain(queue.changes(), change);` then each is dismissed. Leaving a field then closing the sheet no longer sends a refused text twice: `send(selectUntriedText(state.current));` in S/components/molecules/latest-text-save.hook.ts | PASS |
| A05 | Quality pass 8 | The one place says the change "with the words typed and the reason when it is known" | S/components/molecules/RefusedChangeNotice.tsx:25 | `<RefusalReason answer={change.refusedWith} />` | PASS |
| A06 | Quality pass 8 | "A calculation that rests on a read that failed … is not shown as if it were whole" | S/components/organisms/FreeSlotsPanel.tsx:123 | `const reads = excludedMembers.length === 0 ? [freeSlotsQuery] : [freeSlotsQuery, membersQuery];` | PASS |
| A07 | Quality pass 8 | "After a refused save, the sheet stays open with the focus in it, and Escape still closes it" | S/lib/modal-dialog.adapter.ts, `keepFocusInside` | `if (isFocusLost) dialog.focus(FOCUS_WITHOUT_SCROLLING);` | PASS |
| A08 | Behaviour 6, plan lines 11 and 12 | Nothing typed is lost while a save is on its way, or when another member removes the song | S/lib/sheet-draft.utils.ts, `settleDraft`; S/components/organisms/SetlistEditor.tsx | `return latest === sent ? clearDraft(drafts, key) : putDraft(drafts, key, latest);` and `findEntry(openEntry.entry.id) ?? openEntry` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on every changed `.ts`, `.tsx` and `.js` file | exit 0, no output | PASS |
| B02 | No type assertion but `as const` and `as unknown`, no `any` | grep on the same files | only prose, `expect.any`, and the strings `'any'` of `kept-routes-utils.ts` | PASS |
| B03 | Standards checklist: "a comment documents something the code cannot say" | changed code read | `// @FollowsBlueprint ref-callback-browser-api` at S/lib/modal-dialog.adapter.ts:24 marks `showNewAlert`, a plain helper. The ref callback is `keepFocusInside` at :33, which has no mark. Introduced: this branch; Fix size: one line | FAIL (non-blocking) |

## C. Tests pass

`<base>` is 2d661db55cecd009c46a57358c23ec222d6b73ec.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed <base> --coverage --reporter=verbose`, run twice. First run: 1 failed, 1609 passed. Second run: 172 files and 1610 tests passed, coverage 100%, among them `refused-forms.test.tsx`, `kept-routes.test.ts`, `refused-changes.test.tsx`, `outbox-rows.core.test.ts` | 1, then 0 | FAIL (blocking) |
| C02 | @borso-app/pragma | e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/pragma | `scripts/mutate-changed.sh <base> apps/pragma`: Stryker stopped before testing any mutant, on the same failing test | 1 | FAIL (blocking) |
| C04 | @borso-app/pragma | The same command with that one assertion loosened in this worktree, then restored: 1022 mutants killed, 0 survived, score 100.00 | 0 | PASS |
| C05 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run typecheck` | 0 | PASS |
| C06 | whole repository | `pnpm exec knip` | 0 | PASS |
| C07 | @borso-app/pragma | every `*.utils.ts` has a sibling test | none missing | PASS |

C01 and C03 are one defect. The test is `keepFocusInside > stops once the sheet is gone, and does nothing on the detach call React makes` (S/lib/modal-dialog.adapter.test.ts:144). It disables the focused button, waits one `setTimeout(0)`, and expects `expect(document.activeElement).toBe(save);` (:151). It received `<body>`.

- Frequency, on this file alone: 0 failures in 8 runs without added load, 9 in 10 with twelve busy loops on this 4-core machine.
- Cause, read in the code of jsdom and not traced at run time: jsdom moves the focus off a disabled element at its next rendering frame (`focusFixup`, called from `_finishRenderingUpdate` in `Window.js`). The test passes only when it reads the focus before that frame. A slow CI runner can fail it.
- `expect(document.activeElement).not.toBe(dialog)` states what the test is about, and it is the loosened form C04 ran with.

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | A refusal goes once the same thing is changed with success, when the correction also changes a choice, a date or a track | None. "drops a refusal once the same change goes through" at S/lib/outbox.store.test.ts:299 and "names the refusal of the same fields of the same row" at S/lib/outbox-rows.core.test.ts:382 change only a title. S/lib/kept-routes.test.ts:69 covers only the routes whose path names no row | FAIL (blocking) |
| D02 | Saving another row never clears it | "tells two rows of $method $path apart by $name" at S/lib/kept-routes.test.ts:69, `expect(selectReplacedRefusals([refused], otherRow)).toEqual([]);` (:76) | PASS |
| D03 | One refused change is never counted twice | "counts a change sent again and refused again once, and other words apart" at S/lib/outbox.store.test.ts:288, `toEqual([['A'], ['B']])` (:296), and "does not send a refused text again when flushed, and does when asked to retry" at S/components/molecules/latest-text-save.hook.test.tsx:160, `expect(save).toHaveBeenCalledTimes(1);` | PASS |
| D04 | The reason is said when it is known | "gives the reason of %s, folded or not" at S/components/molecules/RefusedChangeNotice.test.tsx:81, `toContain(reason)` (:92) | PASS |
| D05 | The reason survives a restart | "keeps what the server answered with the refusal, through a restart" at S/lib/outbox.store.test.ts:274, `{ refusedWith: { error: 'deezer-track-taken' } }` (:284) | PASS |
| D06 | Free slots are not shown whole without the members | "shows no slot as free while it cannot say who was left out" at S/routes/sessions/FindSlotPage.test.tsx:93, `expect(screen.queryByRole('list', { name: 'Next free slots' })).toBeNull();` (:104) | PASS |
| D07 | Focus stays in the sheet after a refusal, and Escape closes it | "keeps the focus while its Save button is busy, so Escape still closes it after a refusal" at S/components/molecules/Sheet.test.tsx:318, `expect(onClose).toHaveBeenCalledOnce();` (:346) | PASS |
| D08 | What is typed during a save stays | "keeps what is typed while the save is on its way, closed before or after the answer" at S/components/organisms/TaskForm.test.tsx:153, `expect(readTitle()).toBe('Sent, and more');` | PASS |
| D09 | A song removed by another member does not lose the note being typed | "keeps the song sheet open over a note not saved when another member removes the song" at S/routes/setlists/SetlistEditorPage.test.tsx:201, `toHaveProperty('value', 'Slow intro')` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Database writes | Does the fix write to a database? | No. `git diff <base>..HEAD --stat` lists no file under `apps/pragma/api` or `apps/pragma/domain`, and no `*.service.ts`, `*.repository.ts` or `*.controller.ts` | PASS |
| E02 | Module state added in the browser: `const claims = new Set<readonly unknown[]>();`, `const saidChanges = new WeakSet<object>();` and `claimBySentence` (S/lib/failure-notice.store.ts) | Does a rule stated for the application rest on it? | No server process holds it. Each serves one tab, about sentences mounted in that tab | PASS |

## Blocking findings

- A01 — A refused change stays in the notice after the member corrected it with success, as soon as the correction changes a status, a date or a track. The fix commit introduced it.
- D01 — No test of A01.
- C01 — `modal-dialog.adapter.test.ts:151` is a race with jsdom, and failed one of the two full runs.
- C03 — The same test stops `mutate-changed.sh`, so the mutation gate can fail on it too.

## Non-blocking findings

- A02 — The notes of what left keep one entry per value instead of the last per row, and hold more than identifiers.
- B03 — The blueprint mark sits on the helper instead of the ref callback.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- `readShownScreen('sheet')` adds an `input` listener to the sheet, or to `document` when none is open, and never removes it (S/lib/shown-screen.adapter.ts:25). Does one small listener per save matter in a tab left open for days?
- The spec does not say that a form is locked while its new row is being created (`lockFormDuring`). Should behaviour 6 say so, since a member sees it on a slow network?

## Verdict: FAIL
