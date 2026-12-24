# Technical validation — Every pragma screen fits

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none
- Branch: claude/serene-ptolemy-trx06m
- Base: c9af3b34ab381b9cd20cc383d0a4a6c04c36a6bf
- Run at: 2026-12-23T15:28:00Z
- Round: 1 (a revision made after round 2 of [the previous report](technical-validation-2026-12-23-1333.md))
- Reviewed: 5f37bbb2823043a665a83600dedd6d317624e7e8
- Touched workspaces: @borso-app/pragma (`site` only here, its `api` is reviewed apart)

This report reads `git diff c9af3b34..5f37bbb2 -- apps/pragma/site` and the same range of the spec. No merge sits in that range.

**Out of scope, by the brief.** `ConcertTicket.tsx`, `ConcertsLandingPage.tsx`, its test, `PreviewImage.tsx` and `TicketPerforation.tsx` went back to `origin/main`. The unhandled rejection of `mutateAsync` in five sheets belongs to another branch.

2 claims routed to /visual-validation; out of scope for this report. They are the drawn place of the pencil beside an empty lineup, and the room of the next song and the takes in practice mode at 375 x 667. I measured neither in a browser.

Paths are relative to `apps/pragma/site/src/`, and `organisms/` and `molecules/` stand for their folder under `components/`.

"Probe" means a throwaway test that drew the real page, held the answer of the write, then refused it with a 400. "Red probe" means one place of the source was changed, tests were run, and the file was restored.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Names, 33 | The next song of practice mode is written whole | routes/sessions/PracticeModePage.tsx:256 | `<p className="m-0 shrink-0 text-meta break-words text-ink-soft">`, no clamp and no `ReadableText` | PASS |
| A02 | Names, 45 | The two rules on a closed select agree | spec.md:87 and spec.md:235 | "on two lines at most (behaviour 45)" and "A closed select shows two lines at most" | PASS |
| A03 | 46 | A refusal that comes while its sheet is open stands in that sheet, near its button, in words | molecules/Sheet.tsx:71 | `{failure === null ? null : (<p … role="alert">{failure}</p>)}`, between the body and the footer. Probe on bars, members, tasks, instruments, improvements and a setlist entry: one alert, inside the sheet | PASS |
| A04 | 46 | A settled refusal is not shown again when the sheet is opened on another item | routes/bars/BarsPage.tsx:144, routes/members/MembersPage.tsx:67, organisms/SetlistEditor.tsx:157, organisms/task-sheet.hook.ts:77, routes/instruments/InstrumentsPage.tsx:75, routes/improvements/ImprovementsPage.tsx:88, organisms/OutreachTemplateAction.tsx:20 | Each opener clears the last failure, as `setWriteFailure(null)` or `update.reset()`. Probe on the six pages of A03: no alert after reopening on a second item | PASS |
| A05 | 46 | The refusal is said in the sheet of the item it concerns | BarsPage.tsx:140 and :156, MembersPage.tsx:104, SetlistEditor.tsx:154 | The failure is one text for the page, with no item id: `setWriteFailure(t('gear.writeFailed'))`. **Failing case:** open bar "Le Klub", press Save, close the sheet before the answer, open "Zed Bar", then the server answers 400. The sheet "Zed Bar" says "The change could not be saved. Try again." although nothing of it was sent. Probe: same result for a member, and for the energy of setlist entry 1 shown in the sheet of entry 2 | FAIL (blocking) |
| A06 | 46 | A refusal is not lost when its sheet was closed before the answer | task-sheet.hook.ts:78, InstrumentsPage.tsx:75, ImprovementsPage.tsx:88, OutreachTemplateAction.tsx:28 | `reset()` detaches the page from a write still on its way. **Failing case 1:** save the task "Book the room", close, open "Zip the bags", then the server answers 400. No alert is drawn, then or after closing. Probe: same for an instrument and an improvement. **Failing case 2:** save the outreach message, close, then a 400. Nothing is drawn, because the failure lives only inside `isOpen`. No second sheet is needed. The base drew these on the page as a status code (read, not run), so this revision turned them into silence | FAIL (blocking) |
| A07 | 46 | A refused save says so, for the sheets that close on Save | routes/compos/SketchPage.tsx:91, organisms/SketchEditor.tsx:98 to :107 | `rename.mutate({ id: composition.id, title }); setIsRenaming(false);` and nothing reads `rename.error`. **Failing case:** rename a composition to "New title", the server answers 400. The sheet is gone, the title goes back to "Old title", and no alert is drawn. Probe confirms. By reading, a lane refused for a reason `readSketchRefusal` does not know, such as a 500, is lost the same way. Pre-existing code, but behaviour 46 covers every sheet | FAIL (blocking) |
| A08 | 46 | Same, for a key or a capo typed just before closing | organisms/SetlistEntrySheet.tsx:133 to :144 | `close` flushes the pending text, then unmounts the only reader of `capoSave.status`. **Failing case:** type capo 4, press Close within 600 ms, the server answers 400. One write is sent and refused, and no alert is drawn. Probe confirms. The loss is pre-existing | FAIL (blocking) |
| A09 | 46 | A refused energy is said when another field is saved right after it | SetlistEditor.tsx:170 to :175, `saveSetlistEntry` | `updateEntry.mutate` and `updateEntry.mutateAsync` share one observer, and TanStack Query calls the `onError` given to `mutate` for the latest write only. **Failing case:** change the energy, type a capo while that write is on its way, the energy is refused and the capo accepted. No alert is drawn. Probe confirms. It takes an answer slower than 600 ms and a refusal of one field only | FAIL (non-blocking) |
| A10 | 46 | A failure is drawn once | BarsPage.tsx:107, SetlistEditor.tsx:234, task-sheet.hook.ts:91, organisms/ConcertPublicPagePanel.tsx:158 | The page line is held back while the sheet is open: `pageFailure: openSheet === null ? failure : null`. Probe: one alert in every settled case | PASS |
| A11 | 47 | Two controls give way on a phone | organisms/SongDetail.tsx:175, organisms/ConcertStage.tsx:101 | `labelDisplay="wide-only"`, and `[@container(height<8.625rem)]:hidden`, which is 138 px | PASS |

## Findings of the previous report

| # | Previous row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A01, the next song was cut | `5f37bbb28` PracticeModePage.tsx:256 | PASS |
| R02 | D06, no test could see a name given to `ReadableText` | `5f37bbb28` screens-fit.test.tsx:102 lists every text given to `ReadableText`, all 14 uses. PracticeModePage.test.tsx:187 now asserts the line is whole. Two red probes red | PASS |
| R03 | A03, two rules on a closed select | `e8ce558a9` spec.md:87 | PASS |
| R04 | B03, the pencil floated in the middle of its row | `5f37bbb28` molecules/SongLineupChips.tsx:40, `max-sm:row-start-2`, on the row of the pencil in the first column of the grid. Red probe red. The drawn place is routed to /visual-validation | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the changed `.ts` and `.tsx` files | exit 0 | PASS |
| B02 | No type assertion but `as const` and `as unknown`, no `any` | grep on the same files | Matches are words in a comment and a test title, an import alias and `expect.any` | PASS |
| B03 | "a key's dotted path names the screen and the element" (09) | read in full | `t('gear.writeFailed')` at BarsPage.tsx:141, and also for members, instruments, tasks, transitions, sessions and the outreach message. The text is generic and the key names the gear screen. Introduced: this branch; Fix size: one key and its call sites | FAIL (non-blocking) |
| B04 | The other `reviewer` bullets | Changed source files in scope read against each | No other finding | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed c9af3b34ab381b9cd20cc383d0a4a6c04c36a6bf --coverage --reporter=verbose --maxWorkers=1` | 0. 103 files, 746 tests, `sheet-refused-save.test.tsx` among them, coverage 100 % | PASS |
| C02 | @borso-app/pragma | `test:e2e` | not run: the api is reviewed apart, by the brief | not run |
| C03 | @borso-app/pragma | `scripts/mutate-changed.sh c9af3b34ab381b9cd20cc383d0a4a6c04c36a6bf apps/pragma/site` | 1. `latest-text-save.utils.ts` 67 of 67 killed. `organisms/task-sheet.hook.ts` 0 killed and 52 without coverage, "Final mutation score 56.30 under breaking threshold 100". This revision is the branch's only commit on that hook, and it has no `task-sheet.hook.test.tsx`. The `mutation` job of `ci.yml` runs the same script on the pull request, `.hook` files included, so it is expected to fail the same way | FAIL (blocking) |
| C04 | @borso-app/pragma | Every `*.utils.ts` of the site has a sibling test | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Names. The next song is whole | "writes the next song whole, under the takes" at PracticeModePage.test.tsx:187, `expect(next.className).not.toContain('line-clamp')`. Red probe red | PASS |
| D02 | Names. No name goes through a clamped text | "cuts free texts only where a tap reads the rest, never a name" at screens-fit.test.tsx:102, `expect(listTextsCutUntilRead()).toEqual(FREE_TEXTS_CUT_UNTIL_READ)`. Red probe red | PASS |
| D03 | 46. The message is in the open sheet, once | "says so in words inside the sheet of $sheet" at sheet-refused-save.test.tsx:294, 13 sheets, `toHaveLength(1)` at :304 and `expect(screen.getByRole('dialog').contains(message)).toBe(true)` at :308. Three red probes red | PASS |
| D04 | 46. Near its button | "says a refused save between its body and its footer, out of what scrolls" at Sheet.test.tsx:307, `expect(failure?.nextElementSibling?.textContent).toBe('Save')` | PASS |
| D05 | 46. Never a method and a status | sheet-refused-save.test.tsx:309, `expect(message?.textContent).not.toMatch(STATUS_CODE_PATTERN)` | PASS |
| D06 | 46. Not shown again on another item | (none found). Seven red probes stayed green: removing the clearing in each of the seven openers of A04 fails no test that reaches the file. **Failing case:** drop `setWriteFailure(null)` from `openForm`, and a refusal on "Le Klub" is shown in "Zed Bar" with every test passing | FAIL (non-blocking) |
| D07 | 46. A refusal that comes after its sheet closed | (none found), the cases of A05 to A08. Every case of the test keeps its sheet open | FAIL (blocking) |
| D08 | 47. The two controls of the song page | SongDetailHeader.test.tsx:77 and SongDetailPage.test.tsx:327, `toContain('max-sm:sr-only')` | PASS |
| D09 | 47. The buttons of a low stage | No test names the class of ConcertStage.tsx:101. The code predates this revision. Hiding by height only shows in a browser: routed to /visual-validation | routed |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None in `apps/pragma/site` | Does the diff write to a database or keep state per process? | The site diff adds no repository, no service and no module-level `Map`, `Set` or `let`. Its new module constant is a class string at PracticeCurrentSong.tsx:26 | PASS |

## Blocking findings

- A05 — a late refusal is shown in the sheet of another bar, member or setlist entry.
- A06 — a late refusal of a task, an instrument, an improvement or the outreach message is never shown.
- A07 — a refused rename of a composition is never shown.
- A08 — a refused key or capo typed just before closing is never shown.
- C03 — `task-sheet.hook.ts` has no test of its own, so the mutation gate fails.
- D07 — no test closes a sheet before the refusal comes.

A05 to A08 share one cause: the failure is held by the sheet or the page, not by the item that was saved.

## Non-blocking findings

- A09 — a refused energy is lost when a capo saved right after it is accepted.
- B03 — a generic text has a key named after the gear screen.
- D06 — nothing tests that reopening a sheet clears the last refusal.

## Notes

- Behaviour 46 says where the message stands while the sheet is open, not where it goes once the sheet is closed. Bars, members and setlist entries already draw it on the page. Should the spec say the page does, naming the item?
- `HomePage` uses the same task sheet and never reads `pageFailure`. By reading, a task saved from Home whose sheet is closed before a refusal is lost there even without opening another one. A fix of A06 in the hook alone would not reach it.
- By reading, a save accepted late closes the sheet open at that moment, whatever its item (`setFormInitial(null)` in BarsPage.tsx, `close()` in task-sheet.hook.ts). It is pre-existing and not a refusal. Should the same fix cover it?
- The concert edit form (organisms/SessionDetail.tsx:166) and the mastery table (organisms/MasteryMatrix.tsx:104 and :118) still show `error.message`, such as "update 400". They are not sheets, so behaviour 46 does not name them. Is it meant for them too?
- The spec does not say that the two notes of practice mode stand side by side under 720 px. The code and its test do.

## Verdict: FAIL
