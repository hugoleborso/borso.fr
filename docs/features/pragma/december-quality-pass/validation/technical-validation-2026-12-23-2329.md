# Technical validation — pragma stays in place on a phone, calls less and goes back where it should

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none, a Tier 1 change
- Branch: claude/pensive-gates-gch1fz
- Base: a22c65717a713dbcb38c599f5bccafc40d151de4
- Run at: 2026-12-23T23:43:22Z
- Round: 2
- Previous report: [`technical-validation-2026-12-23-2240.md`](technical-validation-2026-12-23-2240.md)
- Reviewed: ec35a7580e782e1da41051d803848cd0e321e9f2
- Touched workspaces: @borso-app/pragma (site only), docs

0 use cases routed to /visual-validation; out of scope for this report.

**Scope.** The diff is `10f3f9a36779559b7fc60fb0d24f4b327e7ed9bc..HEAD`, one commit and no merge. Categories A and D hold only the claims that commit adds to behaviour 8. Nothing else was read again.

`S` is `apps/pragma/site/src`. "Red probe" means a source line was changed, the named test was run, and the file was restored.

## Round-1 findings

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A02, a creation saved without its taken track kept its refusal | `ec35a7580` S/lib/outbox-rows.core.ts:119. A creation is now identified by `readCreatedId(change) ?? change.body`, without its field names. Probe on `selectReplacedRefusals` with the two bodies of the round-1 case: the song saved with no `deezerTrackId`, `album` or `isrcs` clears the refusal, and a song with another `id` does not. The `/catalog/add` page itself was not driven again | PASS |
| R02 | D02, no test for a creation that loses a field | `goes once the same creation goes through, whatever was picked or left out in between` at S/lib/outbox-rows.core.test.ts:325. The refused body now has a `dueDate` that the accepted one lacks. Assertion: `expect(selectReplacedRefusals([refused], accepted)).toEqual([refused])`. Red probe: it fails when the field names are put back in the identity | PASS |
| R03 | A04, "Another member" said to a visitor (non-blocking) | S/i18n/en.json:265 `"Something on this page cannot be found. It may have been deleted."`, and S/i18n/fr.json:265 `"Un élément de cette page est introuvable. Il a peut-être été supprimé."` | PASS |
| R04 | A08, "Jauge" for a bar (non-blocking) | S/components/molecules/refused-change.core.ts:60 `const isBarCapacity = root === 'bars' && name === 'capacity';` gives `bars.capacity`, the key BarForm.tsx:202 uses. Test: `names a number as its own form does` at S/components/molecules/refused-change.core.test.ts:21 | PASS |
| R05 | Dismissal in the commit message: "A02 of the 2240 review of the writes", the friends of a concert without names. That row is in the report of `writes-survive-the-network`, not the A02 above | The reason holds. No file of the notice reads the members (`grep members` on FailureNotice.tsx, RefusedChange*.tsx, failure-notice.store.ts and typed-texts.core.ts finds only a reason string). The spec asks for "every word, link, address and number typed", and each number is shown | PASS |

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 8 | "A failed read says the latest data could not be loaded ... for as long as a read of the shown screen is in error", also after a change is written over the saved copy (D11 of the visual report) | S/lib/failure-notice.core.ts:86, S/lib/failure-notice.store.ts:125 | `const isFailing = read.isLastAnswerFailed \|\| isReadUnanswered(read);` and `if (isAnswered) lastErrors.delete(query);`. Only a success that is not `manual` counts as an answer, and `setQueryData` is manual. No read of the site gets its answer through `setQueryData`: its two callers are cache-write.queries.ts:20 and songs.queries.ts:141, which both follow a change | PASS |
| A02 | Behaviour 8, through behaviour 8 of `writes-survive-the-network` | "every ... number typed", for a mastery score | S/lib/typed-texts.core.ts:59 | `'score',` in `TYPED_NUMBERS`, labelled `mastery.score` in both locales | PASS |
| A03 | Behaviour 6 of `writes-survive-the-network`, amended | "The comment field of a take stays open, because each comment is a row of its own" | S/refused-forms.test.tsx:214 | The test names `comments` as the only field left open. `POST /api/takes/:id/comments` carries its own `id` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 16 changed `.ts` and `.tsx` files | exit 0, no output | PASS |
| B02 | No type assertion but `as const` and `as unknown`, no `any` | the diff read for both | none added | PASS |
| B03 | Type check and unused code | `pnpm --filter @borso-app/pragma run typecheck`, `pnpm exec knip` | exit 0 for both | PASS |
| B04 | Standards checklist, `10-testing.md`: "a test name states the behaviour and the condition" | read in full | S/lib/queries/cache-write.queries.ts:19 `\|\| query?.state.status === 'error'` changes nothing. The query library already sets `isInvalidated: true` when a read fails, measured by probe on the installed version. So `leaves an entry whose last read failed to be read again` (cache-write.queries.test.ts:46) still passes with the clause removed, by red probe. The behaviour is right, with or without the clause. Introduced: this branch. Fix size: one line, plus the words added to the blueprint description | FAIL (non-blocking) |

## C. Tests pass

Node here is v22.24.0, where the repository asks for 24 or more.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed 10f3f9a36779559b7fc60fb0d24f4b327e7ed9bc --coverage --reporter=verbose`: 164 files, 1618 tests, all passed, coverage 100. Each of the 8 changed test files ran, and `refused-forms.test.tsx` too | 0 | PASS |
| C02 | @borso-app/pragma | e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/pragma | `scripts/mutate-changed.sh 10f3f9a36779559b7fc60fb0d24f4b327e7ed9bc apps/pragma`: 498 mutants killed, 0 survived, score 100 | 0 | PASS |
| C04 | @borso-app/pragma | Every `*.utils.ts` has a sibling test | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 8: the sentence of a failed read stays after a change | `keeps telling a failed read when a change is written over the saved copy, until a read is answered` at S/components/organisms/FailureNotice.test.tsx:125. Assertion after the write: `expect(readAlerts()).toEqual([READ_FAILED])`. Red probe: it fails with `isLastAnswerFailed: false` | PASS |
| D02 | 8: that sentence leaves once a read is answered | Same test. Assertion after the refetch: `await waitFor(() => expect(readAlerts()).toEqual([]))`. Red probe: it fails when the last error is never forgotten | PASS |
| D03 | 8: a typed score is shown | `shows a number a member types, unless it is hidden with a reason` at S/lib/kept-routes.test.ts:58. Assertion: `toEqual([...TYPED_NUMBERS, ...Object.keys(NUMBERS_NEVER_SHOWN)].toSorted())`. Red probe: it fails when `score` leaves the list | PASS |
| D04 | 8: a deleted record is said without naming a member | `says that a deleted record cannot be found, without blaming the connection` at S/components/organisms/FailureNotice.test.tsx:137. Expected text: `'Something on this page cannot be found. It may have been deleted.'` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None | Does the diff write to a database or keep server state? | `git diff 10f3f9a36779559b7fc60fb0d24f4b327e7ed9bc..HEAD --stat` names no file under `apps/pragma/api` or `apps/pragma/domain`. `lastErrors` lives in the browser and existed before | PASS |

## Blocking findings

None.

## Non-blocking findings

- B04 — the clause added to `writeKeepingStaleness` has no effect, and its test passes without it.

## Notes

- A refused mastery score is now said as "Mastery score 9", without the member or the instrument of its cell. The spec asks for the number, so this is a question: should the notice name the cell?

## Verdict: PASS
