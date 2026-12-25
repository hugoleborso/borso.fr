# Technical validation — What a member enters in pragma survives the network

- Spec: [`../spec/spec.md`](../spec/spec.md), with behaviour 8 of [`december-quality-pass`](../../december-quality-pass/spec/spec.md), which it names
- Plan: [`../plan/plan.md`](../plan/plan.md)
- Branch: claude/pensive-gates-gch1fz
- Base: a22c65717a713dbcb38c599f5bccafc40d151de4
- Run at: 2026-12-23T22:59:00Z
- Round: 1
- Reviewed: 10f3f9a36779559b7fc60fb0d24f4b327e7ed9bc
- Touched workspaces: @borso-app/pragma (site and test helpers), docs

`S/` stands for `apps/pragma/site/src/`.

The base is the head of the previous review, so the diff is one commit, `10f3f9a36`. The rows below cover the claims that commit changes in the specs, the plan and the code. The other behaviours of the spec were not walked again here: earlier reports in this folder cover them.

1 use case routed to /visual-validation; out of scope for this report. It is the space between the taken-track box and the tabs of the song form (S/components/organisms/SongEditHeader.tsx:70).

The values marked "probe" come from temporary test files, now deleted. They ran the real `App`, outbox and forms against a stubbed `fetch`.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 8 | Once the form is closed, the sentence shows what was typed. "That covers every word, link, address and number typed" | S/lib/typed-texts.core.ts:52 | `TYPED_NUMBERS` leaves out `score`. S/lib/kept-routes.test.ts:35 excuses it as `'a level picked on a scale'`, but the mastery matrix takes it from a typed field: `<Input className={SCORE_INPUT_CLASS} onContextMenu={clearOnContextMenu} />` in S/components/atoms/ScoreInput.tsx:44, `inputMode` numeric. **Failing case (probe):** on `/members`, tab Mastery, type 9 in the empty cell "Bo Bass" and leave it. `PUT /api/mastery/defaults` leaves with `"score":9` and the server answers 404. The cell goes back to empty, and the notice says only "The server refused a change. Mastery". The 9 is nowhere on the screen, nor is the cell it was for. By reading, a score set aside or expired after 14 days is described by the same code | FAIL (blocking) |
| A02 | Behaviour 8 | The same sentence, for the numbers the commit does show | S/lib/typed-texts.core.ts:69 | `return isByMember ? Object.values(field).filter((value) => typeof value === 'number') : [];` drops whose number it is. **Failing case (probe):** in the concert form type capacity 2, 3 friends for Ada and 4 for Bo, and the server answers 404. The notice says "Capacity 2" and "Friends per member 3, 4", without saying who has 3. Every number is there, so this is not blocking | FAIL (non-blocking) |
| A03 | Behaviour 8 | "The refused change stays until the member … changes the same thing with success", when the correction also changes a choice or a track | S/lib/outbox-rows.core.ts:27 | `const isNamedByBody = change.method !== 'POST' && readRow(change).length === 0;`. Probe: a refused `PUT /api/songs/:id` with track `'111'` is replaced by an accepted one with `'222'` or `null`. The kept routes whose path names no row were listed: the only untyped texts in their bodies are identifiers and the notification category, which do name the row | PASS |
| A04 | Data shapes, "Note of what left" | It keeps the last change that left for each row | S/lib/outbox-rows.core.ts:91 | `body: JSON.stringify({ id: readCreatedId(change), named, ...readRowFields(change) }),`. Probe: two saves of one song with two tracks leave one note, where the previous review found two | PASS |
| A05 | Quality pass 8 | "When the server answers that the record does not exist, it says that the content cannot be found, and does not blame the connection" | S/lib/failure-notice.core.ts:85 | `return errors.every(isRecordGone) ? 'common.readGone' : 'common.readFailed';` | PASS |
| A06 | Quality pass 8 | It says it once, however many reads failed | S/lib/failure-notice.store.ts:142 | `selectFailedReadKey(client.getQueryCache().getAll().flatMap(listQueryFailures)),` gives one key for all reads | PASS |
| A07 | Quality pass 8 | The change is said with "the reason when it is known": a composition that is gone | S/components/molecules/RefusalReason.tsx:29 | `t(isGone ? 'sketch.notFound' : 'sketch.reloaded')` | PASS |
| A08 | Behaviour 6 | "While a new row waits for its answer, its form is locked, until the server answers or the phone keeps the row" | S/lib/outbox-saving.setup.ts:16 | `void outbox.whenAnsweredOrKept(creating).then(unlock, unlock);` | PASS |
| A09 | Quality pass 8 | "A failure that the application does not keep and that holds no text to give back, such as a wrong password, is said only by its form" | S/lib/failure-notice.core.ts:92 | `const untold = failed.findLast(({ error }) => !said.has(error));`, with `saidChanges` kept after the sentence leaves | PASS |
| A10 | Plan, line 4 | "The body is read only when the path names no row" | S/lib/outbox-rows.core.ts:28 | `return isNamedByBody ? selectNamingFields(readBody(change)) : {};` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on every changed `.ts` and `.tsx` file | exit 0, no output | PASS |
| B02 | No type assertion but `as const` and `as unknown`, no `any` | grep for `any` on the same files, and the diff read for assertions | only prose, `expect.any`, and the strings `'any'` of `kept-routes-utils.ts` | PASS |
| B03 | Standards checklist | every changed source file read in full against the `reviewer` bullets | no finding. The blueprint mark of `modal-dialog.adapter.ts` now sits on `keepFocusInside`, the ref callback | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed a22c65717a713dbcb38c599f5bccafc40d151de4 --coverage --reporter=verbose`: 168 files and 1644 tests passed, coverage 100%. `refused-forms.test.tsx` and the changed page tests are among them | 0 | PASS |
| C02 | @borso-app/pragma | e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/pragma | `scripts/mutate-changed.sh a22c65717a713dbcb38c599f5bccafc40d151de4 apps/pragma`: 795 mutants killed, 0 survived, score 100.00. The focus test that stopped this run in the previous review passed here and in C01 | 0 | PASS |
| C04 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run typecheck` | 0 | PASS |
| C05 | whole repository | `pnpm exec knip` | 0 | PASS |
| C06 | @borso-app/pragma | every `*.utils.ts` under `api`, `domain`, `site` and `cdk` has a sibling test | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Every number typed is given back | "shows a number a member types, unless it is hidden with a reason" at S/lib/kept-routes.test.ts:59 compares the names with a list that hides `score` for a reason that is not true (:35), so it passes while A01 fails. S/refused-forms.test.tsx skips numeric fields (`inputMode !== 'numeric'`) and does not open the mastery matrix | FAIL (blocking) |
| D02 | The numbers shown carry their label | "names each number typed, so it can be entered again" at S/components/molecules/RefusedChangeNotice.test.tsx:61, `toContain('Two sets\nCapacity 321\nFriends per member 2, 5')` (:73) | PASS |
| D03 | A refusal goes once the row is saved with another choice, date or track | "forgets the refusal of $method $path once the row is saved with another $name" at S/lib/kept-routes.test.ts:111, `expect(selectReplacedRefusals([refused], accepted)).toEqual([refused]);` (:118), over every kept route whose path names its row | PASS |
| D04 | The same for a creation | "goes once the same creation goes through, whatever was picked in between" at S/lib/outbox-rows.core.test.ts:325, `toEqual([refused])` (:338) | PASS |
| D05 | Saving another row never clears it | "tells two rows of $method $path apart by $name" in S/lib/kept-routes.test.ts, `expect(selectReplacedRefusals([refused], otherRow)).toEqual([]);` (:95) | PASS |
| D06 | A record that does not exist is said, without blaming the connection | "says that a deleted record cannot be found, without blaming the connection" at S/components/organisms/FailureNotice.test.tsx:125, `toEqual(['Something on this page cannot be found. Another member may have deleted it.'])` | PASS |
| D07 | One read gone and one that failed otherwise | "that the data is late as soon as one read may still come" in `selectFailedReadKey`, S/lib/failure-notice.core.test.ts, `expect(selectFailedReadKey(errors)).toBe(key);` | PASS |
| D08 | A deleted composition is the reason of the refusal | "gives the reason of %s, folded or not", case "a composition another member deleted", in S/components/molecules/RefusedChangeNotice.test.tsx, `toContain(reason)` | PASS |
| D09 | The form of a new row is locked | "locks the form while its row is created, until the answer, a refusal or the keeping" at S/lib/outbox-saving.setup.test.ts:47, `expect(isLocked()).toBe(true);`. "takes no text a creation on its way would lose, except the next comment of a take" at S/refused-forms.test.tsx:214 walks the creation forms | PASS |
| D10 | A failure that keeps nothing is said only by its form | "leaves a refusal to the sentence of its sheet, for good, and tells it when the sheet closed first" at S/components/organisms/FailureNotice.test.tsx:231, `expect(readAlerts()).toEqual([]);` after the sheet is gone | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Database writes and server state | Does the diff write to a database or keep state in a server process? | No. `git diff <base>...HEAD --name-status` lists no file under `apps/pragma/api` or `apps/pragma/domain`, and no `*.service.ts`, `*.repository.ts` or `*.controller.ts`. No mutable module-level variable is added | PASS |

## Blocking findings

- A01 — A mastery score typed in the matrix is lost when the server refuses it. Neither the cell nor the notice shows it.
- D01 — The test that should catch A01 excuses `score` with a reason the matrix contradicts.

## Non-blocking findings

- A02 — The notice gives the friends of each member without saying which member each number is for.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- "Another member may have deleted it" is also what a visitor with no account would read, since the notice covers the public pages. Should a public page use a sentence that names no member? No such screen was reproduced.
- The plan caps the texts of the notice at 80 characters. The French `common.readGone` holds 81. Does the cap still stand?
- The spec says the form of a new row is locked. The comment field of a take is not, and S/refused-forms.test.tsx:214 names it as the one exception. Should behaviour 6 name it too?

## Verdict: FAIL
