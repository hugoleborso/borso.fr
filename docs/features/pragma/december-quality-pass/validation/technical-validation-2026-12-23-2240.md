# Technical validation — pragma stays in place on a phone, calls less and goes back where it should

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none, a Tier 1 change
- Branch: claude/pensive-gates-gch1fz
- Base: a22c65717a713dbcb38c599f5bccafc40d151de4
- Run at: 2026-12-23T22:55:45Z
- Round: 1
- Reviewed: 10f3f9a36779559b7fc60fb0d24f4b327e7ed9bc
- Touched workspaces: @borso-app/pragma (site, and one test helper in `test/`), docs

1 use case routed to /visual-validation; out of scope for this report. It is the distance between the taken-track box and the tabs in `SongEditHeader`.

**Scope.** The diff from the base is one commit, with no merge. It touches behaviour 8 only, so categories A and D hold its claims. Behaviours 1 to 7 and 9 have no changed line here and were not read again. Files are taken from the diff.

`S` is `apps/pragma/site/src`. "Probe" means a temporary test, deleted since, that rendered the real page or component with a stubbed `fetch`.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 8 | "A failed change says it could not be saved, until ... the same change goes through", for an edit whose path names its row | S/lib/outbox-rows.core.ts:27 | `const isNamedByBody = change.method !== 'POST' && readRow(change).length === 0;` so a corrected status or track no longer changes what identifies the edit | PASS |
| A02 | Behaviour 8 | The same claim, for a creation | S/lib/outbox-rows.core.ts, `identifySending` | `readFieldNames(change),` is part of the identity, even when the creation carries its own `id`. **Failing case, by probe on the real `/catalog/add` page:** pick the Deezer track "Get Lucky" and press Add a song. The POST answers 409 `deezer-track-taken`. Change the title to "Get Lucky live", which unpicks the track, and press Add a song. The second POST has the same `id` and answers 201. The song page opens, the outbox still holds 1 refusal and the notice still says "A change was not saved. What you typed is kept here." The second body has no `album`, `deezerTrackId`, `deezerAlbumId`, `durationSeconds` or `isrcs`, because `buildNewSongPayload` (S/routes/catalog/add-song.core.ts:58) leaves them undefined and JSON drops them. With only the status changed, the refusal goes. Introduced: pre-existing, but the commit claims this case in `goes once the same creation goes through, whatever was picked in between`. Fix size: one line, leaving the field names out when the creation names its `id` | FAIL (blocking) |
| A03 | Behaviour 8, amended | "When the server answers that the record does not exist, it says that the content cannot be found, and does not blame the connection" | S/lib/failure-notice.core.ts, `selectFailedReadKey` | `return errors.every(isRecordGone) ? 'common.readGone' : 'common.readFailed';` | PASS |
| A04 | Behaviour 8, amended | The same sentence, on a public page | S/i18n/en.json:265 | `"readGone": "Something on this page cannot be found. Another member may have deleted it."` **Case, by probe:** a visitor with no account opens `/vote/<id>` of a deleted concert. They read "Another member may have deleted it", though they are not a member. The content claim of the spec holds. Fix size: one line per locale | FAIL (non-blocking) |
| A05 | Behaviour 8, amended | "A failure that the application does not keep and that holds no text to give back, such as a wrong password, is said only by its form" | S/lib/failure-notice.store.ts, `claimFailures` | `for (const error of claim) saidChanges.add(error);` is never undone, and `readFailedChange` skips what it holds | PASS |
| A06 | Behaviour 8 | "with the words typed and the reason when it is known", for a deleted composition | S/components/molecules/RefusalReason.tsx:28 | `const isGone = sketchRefusal === 'composition-not-found';` then `t(isGone ? 'sketch.notFound' : 'sketch.reloaded')` | PASS |
| A07 | Behaviour 8, through behaviour 8 of `writes-survive-the-network`, amended | "every word, link, address and number typed" | S/lib/typed-texts.core.ts, `listTypedNumbers` | `return values.length === 0 ? [] : [{ name, values }];` over `TYPED_NUMBERS`. The number inputs of the site (`grep 'type="number"\|inputMode="numeric"'`) are capacity, friends per member, passage start and end, target song count and capo, and all are listed. The mastery score has its own field and is hidden with a reason | PASS |
| A08 | Same | The label of a number is the one the member saw | S/components/molecules/refused-change.core.ts:42 | `capacity: 'sessions.capacity',` is used for every root. **Case, by probe in French:** a refused bar shows "Jauge 80", while the form of the bar labels that field "Capacité" (`bars.capacity`). English is the same in both. Fix size: one file | FAIL (non-blocking) |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the changed `.ts` and `.tsx` files | exit 0, no output | PASS |
| B02 | No type assertion but `as const` and `as unknown`, no `any` | `grep -nP` for both on the same files | only words in test titles, `expect.any(Function)`, and the strings `'any'` in `test/kept-routes-utils.ts` | PASS |
| B03 | Type check | `pnpm --filter @borso-app/pragma run typecheck` | exit 0 | PASS |
| B04 | Standards checklist | changed source files read against every `reviewer` bullet; `outbox.core.ts` read only around its changed lines | no finding | PASS |

## C. Tests pass

Node here is v22.24.0, where the repository asks for 24 or more.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed a22c65717a713dbcb38c599f5bccafc40d151de4 --coverage --reporter=verbose`: 168 files, 1644 tests, all passed, coverage 100 on each gated file. `kept-routes.test.ts`, `outbox-rows.core.test.ts`, `FailureNotice.test.tsx`, `RefusedChangeNotice.test.tsx`, `refused-forms.test.tsx` and `modal-dialog.adapter.test.ts` ran | 0 | PASS |
| C02 | @borso-app/pragma | e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/pragma | `scripts/mutate-changed.sh a22c65717a713dbcb38c599f5bccafc40d151de4 apps/pragma`: 795 mutants killed, 0 survived, score 100 | 0 | PASS |
| C04 | @borso-app/pragma | Every `*.utils.ts` has a sibling `*.utils.test.ts` | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 8: an edit saved again with another choice drops its refusal | `forgets the refusal of $method $path once the row is saved with another $name` at S/lib/kept-routes.test.ts:111. Assertion: `expect(selectReplacedRefusals([refused], accepted)).toEqual([refused])` | PASS |
| D02 | 8: a creation saved again without the track it had drops its refusal | None. `goes once the same creation goes through, whatever was picked in between` at S/lib/outbox-rows.core.test.ts:325 gives both bodies the same field names (`id`, `status`), so it never sets up a field that leaves. See A02 | FAIL (blocking) |
| D03 | 8: a deleted record is said as not found | `says that a deleted record cannot be found, without blaming the connection` at S/components/organisms/FailureNotice.test.tsx:125. Assertion: `expect(readAlerts()).toEqual(['Something on this page cannot be found. Another member may have deleted it.'])` | PASS |
| D04 | 8: one read gone and one failed | `selectFailedReadKey > says that the data is late as soon as one read may still come` in S/lib/failure-notice.core.test.ts. Assertion: `expect(selectFailedReadKey(errors)).toBe(key)` | PASS |
| D05 | 8: a failure not kept is said only by its form | `leaves a refusal to the sentence of its sheet, for good, and tells it when the sheet closed first` at S/components/organisms/FailureNotice.test.tsx:231. Assertion, once the sheet is gone: `expect(readAlerts()).toEqual([])` | PASS |
| D06 | 8: the reason of a deleted composition | `gives the reason of %s, folded or not`, case `a composition another member deleted`, in S/components/molecules/RefusedChangeNotice.test.tsx. Expected text: `'This composition cannot be found.'` | PASS |
| D07 | 8: the numbers typed are shown, each with its label | `names each number typed, so it can be entered again` at S/components/molecules/RefusedChangeNotice.test.tsx:61. Assertion: `toContain('Two sets\nCapacity 321\nFriends per member 2, 5')` | PASS |
| D08 | 8: a new number on a route is shown or hidden with a reason | `shows a number a member types, unless it is hidden with a reason` in S/lib/kept-routes.test.ts. Assertion: `toEqual([...TYPED_NUMBERS, ...Object.keys(NUMBERS_NEVER_SHOWN)].toSorted())` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None | Does the diff write to a database or keep server state? | `git diff <base>...HEAD --stat` names no file under `apps/pragma/api` or `apps/pragma/domain`, and the diff adds no module-level state | PASS |

## Blocking findings

- A02 — a song refused for its taken Deezer track, then added without that track, leaves "A change was not saved" on the screen after it was saved.
- D02 — no test saves a refused creation again with a field gone from it.

## Non-blocking findings

- A04 — a visitor on a public page reads "Another member may have deleted it".
- A08 — a refused bar names its capacity "Jauge" in French, where its form says "Capacité".

## Notes

- Behaviour 6 of `writes-survive-the-network` gains a sentence on the locked form of a new row. No code of this diff implements it, so it is not graded here.
- The focus test that failed in the previous report, `stops once the sheet is gone`, now asserts `expect(focus).not.toHaveBeenCalled()`. It passed in the one core run made here. It was not repeated under load.
- An edit whose payload leaves out optional fields would meet the same rule as A02. `useSaveConcertAnnouncement` builds such payloads, but each of its three callers always sends the same fields, so no failing case was found.

## Verdict: FAIL
