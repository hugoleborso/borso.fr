# Technical validation — Every screen fits in Safari on a small phone

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none
- Branch: claude/screens-fit-safari-1798221087
- Base: 6d0c7063f62c0de1d439ca60e52de1a7f9a891fd
- Run at: 2026-12-26T07:09:33+00:00
- Round: 2
- Reviewed: c265076f38d5cf99975e37e27890570bfd7ebf94
- Touched workspaces: @borso-app/banana-rush, @borso-app/last-loop-lepin, @borso-app/pragma, @borso-app/skull-king

This round reads only `1ef0423bf..c265076f3`. The other rows stand in [the round 1 report](./technical-validation-2026-12-26-0343.md).

The fix commits carry new scope. Commit `93a3adf8f` makes one list scroll alone on Pragma's home, line-up, order, setlist tab and gear screens, and `c265076f3` amends the spec for it. Categories A and D walk that amendment. No commit message dismisses a round 1 finding.

1 use case routed to /visual-validation; out of scope for this report.

Browser evidence was taken in Chromium against the local Pragma server and its seed, with an iPhone Safari user agent, so the install banner shows. I added rows to the seed: 12 songs, 14 gear items, 12 tasks and 6 guests. Paths are relative to `apps/`.

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A01, names of 48 characters or fewer cut in Pragma | `8ba0ae9a1` fixes the names shown alone, at pragma/site/src/components/atoms/RecordName.tsx:32. It does not fix a name inside a translated sentence. `hasExtremeName` splits only on " · ", so the words of the sentence count as part of the name. **Case 1**, pragma/site/src/components/organisms/ConcertRegistrationsCard.tsx:100: a guest wishes for "I Still Haven't Found What I'm Looking For" (42 characters) by U2. The "Signed up" tab of the concert shows "Would love to hear I Still Haven't Found What…" on one line, and the artist is gone. Measured 20 px shown of 40 at 375x540 and 375x553, and 20 of 60 at 375x667. The French text is cut the same way. On `main` this text is a plain wrapping `span`. **Case 2**, pragma/site/src/components/organisms/SetlistSongPicker.tsx:246: a setlist name of exactly 48 characters is cut in the title of the "Add songs" sheet, 56 px shown of 84, at 375x540 and 375x667, in both languages. | FAIL (blocking) |
| R02 | D06, no test fails on such a cut | `8ba0ae9a1` pragma/site/src/screens-fit-safari.test.tsx:171, `'never cuts a name of 48 characters or fewer, at any height'`, `expect(cutClasses).toEqual([]);` holds names shown alone. It renders no name inside a sentence, so both cases of R01 ship with every test green. | FAIL (blocking) |
| R03 | C08, a note timer outlives `PracticeModePage.test.tsx` | `8ba0ae9a1` pragma/site/src/components/molecules/latest-text-save.hook.ts:75-81, the unsubscribe runs `flushPending.current?.()`. Held by latest-text-save.hook.test.tsx:190, `expect(vi.getTimerCount()).toBe(0);`. Two tests of that file fail when I remove the call. The full core run and three runs of the two files all exited 0. | PASS |
| R04 | A16, Skull King bonuses at 667 | `5754f629f` skull-king/site/src/components/molecules/BonusStrip.tsx:25, `gap-1.5 short:gap-1`. Held by small-window.test.tsx:266, `expect(measureClassLength(strip, 'gap', isShort(PHONE))).toBe(USUAL_BONUS_GAP);` | PASS |
| R05 | B03, Banana Rush shell on `dvh` | `94d055f7e` banana-rush/site/src/components/organisms/AppShell.tsx:17, `min-h-svh`. Held by narrow-window.test.tsx:17 | PASS |
| R06 | B04, a test named after a behaviour 11 | `05f8c7f1e` last-loop-lepin/site/src/screens-fit-safari.test.tsx:220, `'7. scrolls the page under a floor …'` | PASS |

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Table and changes, Pragma | On the home, the header stays and the list alone scrolls | pragma/site/src/routes/home/HomePage.tsx:185 and :194 | `className="relative min-h-15 overflow-y-auto overscroll-contain"` under `data-fits-screen`. Page overflow measured 0 px at 375x540, 375x553 and 375x667 | PASS |
| A02 | Same | The line-up | pragma/site/src/components/organisms/SetlistLineupGrid.tsx:49 | `'relative min-h-15 overflow-y-auto overscroll-contain cramped-room:overflow-visible …'`. Overflow 0 px, 4 whole rows at 375x540 | PASS |
| A03 | Same | The order | pragma/site/src/components/organisms/SetlistOrderList.tsx:139 | `relative m-0 flex min-h-11 list-none flex-col overflow-y-auto …`. Overflow 0 px, 4 whole rows at 375x540 | PASS |
| A04 | Same | The setlist tab of a session | pragma/site/src/components/organisms/SessionDetail.tsx:139; SessionSetlistPreviews.tsx:52 | `isFriendsListAlone \|\| view === 'setlist' \|\| …`. Overflow 0 px at 375x540, two whole songs in sight | PASS |
| A05 | Same | On a phone, the gear and channel lists | pragma/site/src/components/organisms/GearStageBoard.tsx:80; pragma/site/src/components/molecules/StageChannelList.tsx:30 | `in-data-fits-screen:overflow-y-auto`. Overflow 0 px at 375x540, 2 whole gear rows and all 5 channels | PASS |
| A06 | Behaviour 7, on these screens | Everything reachable at 320x568 and 667x375 | pragma/site/src/components/organisms/AppShell.tsx:49 | `cramped-room:h-auto!`. The page scrolls there and no list is locked with rows hidden | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <61 changed ts and tsx files>` | exit 0, no output | PASS |
| B02 | No type assertion but `as const` and `as unknown`, no `any` | grep of the added lines | Only two test titles match | PASS |
| B03 | Standards checklist, every `reviewer` bullet | changed source files read against it | No finding. Each new disable comment names the one list that scrolls | PASS |

## C. Tests pass

`<reviewed-sha>` is 1ef0423bf48a352c4f0d265d5227f92bb41ab212. Each command is `pnpm --filter <pkg> run test:core --changed <reviewed-sha> --coverage --reporter=verbose`.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/banana-rush | core, 4 files, 20 tests | 0 | PASS |
| C02 | @borso-app/last-loop-lepin | core, 4 files, 103 tests | 0 | PASS |
| C03 | @borso-app/skull-king | core, 4 files, 22 tests | 0 | PASS |
| C04 | @borso-app/pragma | core, 101 files, 1028 tests | 0 | PASS |
| C05 | all four | e2e | not run: no api/ or domain/ file changed | PASS |
| C06 | all four | each `*.utils.ts` has a sibling test | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Pragma home: the list alone scrolls, on both tabs | pragma/site/src/routes/home/HomePage.test.tsx:211 and :215; `expect(tasks.classList.contains('overflow-y-auto')).toBe(true);` | PASS |
| D02 | Pragma line-up | pragma/site/src/components/organisms/SetlistLineupGrid.test.tsx:109; `expect(grid?.classList.contains('overflow-y-auto')).toBe(true);`, and SetlistEditorPage.test.tsx:123 | PASS |
| D03 | Pragma order | pragma/site/src/routes/setlists/SetlistOrderPage.test.tsx:118; `expect(list?.classList.contains('overflow-y-auto')).toBe(true);` | PASS |
| D04 | Pragma setlist tab | pragma/site/src/routes/sessions/SessionDetailPage.test.tsx:257; `expect(list.classList.contains('overflow-y-auto')).toBe(true);` | PASS |
| D05 | Pragma gear and channel lists | SessionGearPage.test.tsx:413 checks only that the page is locked. I removed `in-data-fits-screen:overflow-y-auto` from GearStageBoard.tsx:80, then from StageChannelList.tsx:30. Both times the 244 tests of the Pragma screens passed, while the rows under the fold of a locked page would lose their scroller. The shipped code is right (A05). | FAIL (non-blocking) |
| D06 | The pixel layout of these five screens | layout | routed to /visual-validation |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep state in an API? | `git diff --stat 1ef0423bf..HEAD` lists no file under `api/` or `domain/`, and no service, repository or controller | PASS |

## Blocking findings

- R01: Pragma still cuts names of 48 characters or fewer when they sit inside a sentence. Seen on a guest's wished song and on the title of the "Add songs" sheet, at 375x540 and also at 375x667.
- R02: no test renders a name inside a sentence, so that cut is green.

## Non-blocking findings

- D05: no test fails when the gear list or the channel list stops scrolling.

## Notes

- `comingFor` at ConcertRegistrationsCard.tsx:94 passes a sentence to `RecordName` the same way. By reading, a first name past 37 characters would be cut in French. I did not render it.
- PracticeModePage.tsx:268 does too, but it keeps two lines, so I expect no visible cut. I did not render it.
- On the setlist tab, the element that scrolls is the list of setlists, whose one row is a card of 255 px. At 375x540 the list is 231 px high, or 244 with the install banner, so the card is never whole. I counted the songs inside it as the rows of behaviour 2, and two are whole. Is that the reading the spec wants?
- With the install banner at 375x540, the task list of the home is 118 to 123 px high and shows one whole task of 84 to 110 px. Behaviour 2 allows it, because a row is taller than half the list.

## Verdict: FAIL
