# Technical validation — pragma stays in place on a phone, calls less and goes back where it should

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none, a Tier 1 change
- Branch: claude/pensive-gates-gch1fz
- Base: a869d9efe0d362af632fbceb3031892efe7b0645
- Run at: 2026-12-23T22:00:00Z
- Round: 2
- Reviewed: a22c65717a713dbcb38c599f5bccafc40d151de4
- Touched workspaces: @borso-app/pragma (site, and one test helper in `test/`), docs, `scripts/vitest-jsdom-missing-apis.js`

1 use case routed to /visual-validation; out of scope for this report. It is a sentence said inside a sheet scrolling into the visible part.

**Scope.** Only `git diff 2d661db55cecd009c46a57358c23ec222d6b73ec..HEAD` was read. It holds no merge. No commit message after the reviewed SHA dismisses a round-1 finding. The range also amends behaviour 8 of the spec, so the added sentences get rows. The matching amendment of `writes-survive-the-network` is graded here only where the notice shows it.

`S` is `apps/pragma/site/src`. "Probe" means a temporary test, deleted since. It used the real API client and outbox with a signed-in member and a stubbed `fetch`, and rendered the real pages where a page is named.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 8 | "A failed change says it could not be saved, until ... the same change goes through" | S/lib/outbox-rows.core.ts:124 | `readRowFields(change),` is now part of what identifies a change, even when the path already names the row. It holds every text field that is not typed: `status`, `kind`, `dueDate`, `deezerTrackId`. **Failing case 1, by probe:** `PUT /api/songs/:id` with `{ title: 'A', deezerTrackId: '1' }` answers 409 `deezer-track-taken`. The member picks another track, or none, and the same song is saved with 200. The outbox still holds the refusal, where the spec wants none. **Failing case 2, by probe on the real improvements page:** edit "Dark mode" to "Darker", the save answers 400. Change a choice in the still open sheet and save again, it answers 200. The sheet closes and the notice still says "The server refused a change. Improvements Darker". With line 124 removed, both cases pass, so this branch introduced it with the fix of round-1 A03. Fix size: one line, using the body fields only when the path names no row | FAIL (blocking) |
| A02 | Behaviour 8, amended | "Once the sentence of a screen is gone, the one place says a change that was not saved" | S/lib/failure-notice.store.ts:81 | `for (const error of claim) saidChanges.add(error);` is never undone, so a failure the outbox does not keep stays silent. **Case, by probe:** on `/account`, a password change answers 401 and the page says "Wrong name or password.". Go to `/setlists`: no alert. The plan of `writes-survive-the-network` wants this ("a wrong password, is not said again once its form said it"), and nothing typed can be shown. The spec has no such exception. Fix size: one sentence in the spec | FAIL (non-blocking) |
| A03 | Behaviour 8, amended | "with the words typed and the reason when it is known" | S/components/molecules/RefusedChangeNotice.tsx:25 | `<RefusalReason answer={change.refusedWith} />`. By probe, the notice after leaving the add-song form reads "The server refused a change. This Deezer track already belongs to another song in the catalog: One More Time", then "My long typed song" | PASS |
| A04 | Behaviour 8, amended | "A calculation that rests on a read that failed ... is not shown as if it were whole" | S/components/organisms/FreeSlotsPanel.tsx:123 | `const reads = excludedMembers.length === 0 ? [freeSlotsQuery] : [freeSlotsQuery, membersQuery];` | PASS |
| A05 | Behaviour 8, amended | "After a refused save, the sheet stays open with the focus in it, and Escape still closes it" | S/lib/modal-dialog.adapter.ts:39-40 | `if (isFocusLost) dialog.focus(FOCUS_WITHOUT_SCROLLING);` | PASS |

## Round-1 findings (round 2 only)

All fixes are in `a22c65717`.

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A01, a refusal said once is never told again | S/lib/failure-notice.store.ts:85-86, `claims.delete(claim);` then `letRefusalBeTold(key)`. Probe: add-song form refused with 409, then left for `/setlists`. The notice tells it and the outbox holds 1 refusal | PASS |
| R02 | A02, the typed words are erased | `claimFailures` no longer dismisses the refusal. The same probe shows "My long typed song" after the form is gone. The song edit is held by S/routes/catalog/SongDetailPage.test.tsx, `toContain('Lucky')` | PASS |
| R03 | A03, another mastery score clears the message | S/lib/outbox-rows.core.ts:124. Probe on `PUT /api/mastery/defaults`: 1 refusal left after another instrument is saved, 0 after the same one is. The fix goes too far on other routes, see A01 | PASS |
| R04 | A04, the link of a song is missing | S/lib/typed-texts.core.ts:47, `return Object.entries(value)` reads every field but those hidden by name. The test at S/lib/typed-texts.core.test.ts:38 returns `https://x`, `live version`, `jazz` and `Cm` | PASS |
| R05 | D01, no test for the sentence that leaves | `leaves a refusal to the form that says it, with no flash, and tells its words once it closes` at S/components/organisms/refused-changes.test.tsx:102. Assertion: `expect(outbox.read().refused).toHaveLength(1)` after the form is gone | PASS |
| R06 | D02, no test for a form that said it, then closed | Same test, line 118: `expect(alert.textContent).toContain('Strings')` | PASS |
| R07 | D03, no test for two rows of one path | `tells two rows of $method $path apart by $name` at S/lib/kept-routes.test.ts:69. Assertion: `expect(selectReplacedRefusals([refused], otherRow)).toEqual([])` | PASS |
| R08 | D04, no test for the link of a song | S/lib/typed-texts.core.test.ts:38, and `shows a text a member types, unless it is hidden with a reason` at S/lib/kept-routes.test.ts:40, which walks the schema of every kept route | PASS |
| R09 | B05, `findRow` against the naming standard | docs/standards/01-naming.md:342, "except `findRow`, whose `'unread'` and `'gone'` are two absences" | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the changed code files of the range | exit 0, no output | PASS |
| B02 | No type assertion but `as const` and `as unknown`, no `any` | `grep -nP` for both on the same files | only words in test titles and `expect.any(String)` | PASS |
| B03 | Type check | `pnpm --filter @borso-app/pragma run typecheck` | exit 0 | PASS |
| B04 | Standards checklist | the diff of the range, as round 2 asks | no finding on the changed lines | PASS |

## C. Tests pass

`<reviewed-sha>` is `2d661db55cecd009c46a57358c23ec222d6b73ec`. Node here is v22.24.0, where the repository asks for 24 or more.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed <reviewed-sha> --coverage --reporter=verbose`: 1 failed, 1609 passed, 172 files. `refused-forms.test.tsx`, `kept-routes.test.ts`, `refused-changes.test.tsx` and `FailureNotice.test.tsx` ran and passed. The failure is `keepFocusInside > stops once the sheet is gone, and does nothing on the detach call React makes`, S/lib/modal-dialog.adapter.test.ts:151: `expect(document.activeElement).toBe(save)` received `<body>`. The test is unstable. Alone it passed 6 times out of 6. With two other files and coverage, at a load average near 28, it failed 11 times out of 12. Inferred cause, from reading jsdom 31.3.0: `focusFixup` in `focusing.js` moves the focus off a disabled button at the next animation frame, and the test expects it to stay there after a `setTimeout(0)` | 1 | FAIL (blocking) |
| C02 | @borso-app/pragma | e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/pragma | `scripts/mutate-changed.sh <reviewed-sha> apps/pragma`: 17 files, score 100 | 0 | PASS |
| C04 | @borso-app/pragma | Every `*.utils.ts` has a sibling `*.utils.test.ts` | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 8: the same change goes through, with another choice in it | None. `drops the sentence once the same change goes through` at S/components/organisms/refused-changes.test.tsx:122 sends a title only. The kept-routes test leaves out every path that names its row: `!path.includes(':')`. See A01 | FAIL (blocking) |
| D02 | 8: the words typed show, on every form, open then closed | `keeps every word of $address $open after a $status, open then closed` at S/refused-forms.test.tsx:163. Assertion, line 210: `expect([...words].filter((word) => !said.includes(word))).toEqual([])` | PASS |
| D03 | 8: the reason when it is known | `gives the reason of %s, folded or not` at S/components/molecules/RefusedChangeNotice.test.tsx:81. Assertion: `expect(screen.getByRole('alert').textContent).toContain(reason)` | PASS |
| D04 | 8: a failed read is told again once the sentence of the screen is gone | `is quiet about the read a screen says itself, only while its sentence is there` at S/components/organisms/FailureNotice.test.tsx:127. Assertion: `expect(readAlerts()).toEqual([READ_FAILED])` | PASS |
| D05 | 8: free slots are not shown as whole | `shows no slot as free while it cannot say who was left out` at S/routes/sessions/FindSlotPage.test.tsx:93. Assertion: `expect(screen.queryByRole('list', { name: 'Next free slots' })).toBeNull()` | PASS |
| D06 | 8: the focus stays in the sheet, and Escape closes it | `keeps the focus while its Save button is busy, so Escape still closes it after a refusal` at S/components/molecules/Sheet.test.tsx:318. Assertions: `toBe('dialog')`, then `expect(onClose).toHaveBeenCalledOnce()` | PASS |
| D07 | 8: the first press reaches its control while a field has the focus | `holds the layout of typing from the press to the click, though the field lost the focus` at S/lib/press-while-typing.adapter.test.ts:32. Assertion: `expect(isHeld()).toBe(true)` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None | Does the range write to a database or keep server state? | The list of changed files names nothing under `apps/pragma/api` or `apps/pragma/domain`. The state added, such as `const claims = new Set<readonly unknown[]>();` in S/lib/failure-notice.store.ts, lives in one browser tab | PASS |

## Blocking findings

- A01 — a refused edit stays in the notice after the member corrects it and saves, when the correction changes a choice such as the Deezer track or the status.
- C01 — a new focus test is unstable, and it failed the core run.
- D01 — no test saves a refused row again with another choice in it.

## Non-blocking findings

- A02 — a failure the outbox does not keep, such as a wrong password, is not told again once its form is left. The plan wants that and the spec does not say it.

## Notes

- The failed core run printed no coverage result that I could use, so coverage of this range is not confirmed. The mutation score is.
- Numbers a member types, such as a capacity, are not among the words the notice shows, because `listTypedTexts` reads texts only. Does "every word, link and address typed" cover them?
- `readShownScreen` adds an `input` listener to `document` when a page without a sheet saves, and nothing removes it. Should it go once the save is answered?

## Verdict: FAIL
