# Technical validation — Every screen of Mois des darons fits

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (passed as `none`)
- Branch: claude/mois-des-darons-screens-fit
- Base: 001fb2786a1648d961fd123fda8b724a04d83674
- Run at: 2026-12-24T02:40:52Z
- Round: 1
- Reviewed: 7bcbb1c062320282340bbc69d5add63abfb5b05c
- Touched workspaces: @borso-app/mois-des-darons (site only)

The spec is in the short form, so the rows of A and D come from its *Behaviour* bullets and the files from the diff. 8 use cases routed to `/visual-validation`; out of scope for this report.

Paths are relative to `apps/mois-des-darons/site/src/`. Rows that say "probe" cite a Chromium run of this branch's site with every `/api` answer stubbed in the browser, French, reduced motion. "Doc" is `documentElement.scrollHeight`.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 1 | `Jours` fits on a computer, during and after January | styles/tokens.css:140 | `--day-height: clamp(3.5rem, (var(--screen-height) - 23.625rem) / 5, 6rem);` Probe at 1280x720 with 31 days: doc 720, running and over | PASS |
| A02 | 2 | Sign-up fits with two field errors; the poster gives the room and keeps title, dates, icons | styles/tokens.css:100-106; components/atoms/Starburst.tsx:10 | `max(36svh, var(--screen-height) - var(--entrance-form-height)) / 39.8`; `text-[max(1.2em,0.5625rem)]`. `EntrancePoster.tsx` is unchanged, so nothing left it. Probe: doc 667 before and after an empty submit | PASS |
| A03 | 3 | `Ton objectif` fits, offline message included | styles/tokens.css:119 | `--entrance-form-height: 25.25rem;` (404 px) for a form of 730 - 327 = 403 px | PASS |
| A04 | 4 | The authorisation screens fit, expired request included | components/organisms/ConsentPoster.tsx:27; styles/tokens.css:100 | Same `text-poster-phone` utility; 682 - 327 = 355 px of content under the poster | PASS |
| A05 | 5 | While the invitation shows on an iPhone, no screen that fits without it scrolls, and it covers nothing | styles/tokens.css:147; components/organisms/OwnPoster.tsx:46-60 | `:root:has([data-install-invitation]) { --install-height: 3rem; }` is read by the score, the days and the records only. **Failing case:** 375x667, iPhone user agent, admin with the pseudo `MAMMOUTH MOQUEUR` (16 letters, two lines), `?ecran=moi`, before or during January. Probe: doc **679** in 667 with the invitation, 667 once it is dismissed. The page scrolls and the bar covers the bottom of `Se déconnecter`. A one-line pseudo (`Grand Daron`, `Moustache`) gives 667 | FAIL (blocking) |
| A06 | 5 | On `Jours`, the successes of the chosen day stay readable with the invitation | styles/tokens.css:120-124; components/organisms/OwnScore.tsx:26 | `min(var(--screen-height) * 0.2 + 2.6rem, var(--screen-height) - 30.6875rem)`. Probe: doc 667, three successes in view above the bar | PASS |
| A07 | 6 | Refusing with a photo fits on a computer, empty reason and failed network | components/organisms/ProofSheet.tsx:35 | `min-h-28 w-[calc(100%+2.5rem)] max-w-none shrink`. Probe at 1280x720: sheet 421 in 421 (empty), 431 in 431 (failed). The stubbed photo did not load | PASS |
| A08 | 7 | Declaring with a photo fits on a phone, network failed, 80-character title | components/organisms/DeclareSuccessForm.tsx:96 | `min-h-120 min-w-0 flex-[1_1_0] flex-col`; `long: 'text-xl leading-tight …'`. Probe: doc 667 at 375, with and without the invitation, and 720 at 1280 | PASS |
| A09 | 8 | Points won and photo sheet fit with an 80-character title | components/organisms/WonPointsPanel.tsx:30-39; components/molecules/Sheet.tsx:14-17 | `<div className="flex min-h-120 flex-[1_1_0] flex-col">`; `long: 'text-xl leading-tight'` | PASS |
| A10 | 9 | A long description shows its first lines and opens whole on a tap, whatever its line breaks | components/molecules/LongText.tsx:8-11, 36-60 | `'by-height': 'line-clamp-2 [@media(height>=48rem)]:line-clamp-4 lg:line-clamp-3'`; `<Sheet isTextViewer …>`. Probe: 500 characters in 31 lines, viewer opens, Escape closes it and leaves the task sheet open | PASS |
| A11 | 9 and Goal | A short description shows whole; nothing a member reads disappears | components/organisms/TaskDetailSheet.tsx:114 | `<div className={clsx(isChangingLimit ? 'max-lg:[@media(height<48rem)]:hidden' : null)}>`. **Failing case:** 375x667, admin, task under vote with the detail `Même ceux du garage.`, tap the pencil `tasks.limit.change`. The description becomes `display: none` while the limit panel is open, with no sign that it exists and no way to open it. Same for a long one. The room is there: with the description forced back, the sheet measures 436 in 436, and 500 in 500 with both the limit and the vote failing. Only a long one with both failures overflows (524 in 498). `05-frontend-architecture.md` also says dropping data to make room is the operator's decision | FAIL (blocking) |
| A12 | 9 | The vote and its form stay in view | components/organisms/TaskDetailSheet.tsx:118-120 | `<VotePanel …/>` after the clamped text. Probe at 375x667: sheet 348 in 348 with 500 characters | PASS |
| A13 | 10 | A long refusal reason in `Fil` shows its first lines and opens whole | components/molecules/SuccessRow.tsx:111-113 | `<LongText title={t('feed.reason')} text={refusalReason} fit="two-lines" />`. Probe: one `Tout lire` for a long and a short reason, viewer opens | PASS |
| A14 | 11 | An assistant name takes two lines at most, in the list and the sheet, whole for a screen reader | components/organisms/AssistantConnections.tsx:47, 75 | `<span className="line-clamp-2 wrap-anywhere">{grant.clientName}</span>`; `titleLines="two"`; `aria-label={title}` holds the whole name | PASS |
| A15 | 12 | A day total of four or five digits is whole and in its cell | components/organisms/DayCalendar.tsx:30-34 | `medium: 'text-base', small: 'text-[0.8125rem]'`. Probe: widest figure `28888` is 32.1 px in a 45.6 px cell, 7.5 px from its left edge | PASS |
| A16 | 13 | In `Course`, 16 capitals are never cut without a sign, never under 11 px | lib/name-fit.core.ts:14; components/atoms/FittedName.tsx:15 | `Math.max(SMALLEST_READABLE_PIXELS, fontPixels * scale)`; `min-w-0 truncate`. Probe: 11 px and `text-overflow: ellipsis` for `MAMMOUTH MOQUEUR` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <36 changed .ts/.tsx files>` | exit 0, no output | PASS |
| B02 | Only `as const` and `as unknown`, no `any` | `grep -nP` over the changed files | The only `any` is `expect.any(Function)` at lib/cut-text.hook.test.tsx:88; no other assertion | PASS |
| B03 | Standards checklist, every `reviewer` bullet | Changed source files read in full against the bullets | One finding, on the product invariants, is A05 and A11. No other finding: sizes in the flow use `svh`, variants go through lookup records, no comment restates code, `common.read-all` names its element | PASS |
| B04 | Types | `pnpm --filter @borso-app/mois-des-darons run typecheck` | exit 0 | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/mois-des-darons | `pnpm --filter @borso-app/mois-des-darons run test:core --changed 001fb2786a1648d961fd123fda8b724a04d83674 --coverage --reporter=verbose` | 0. 27 files, 164 tests, coverage 100 %. Includes `screens-fit.test.tsx`, `styles/screen-room.test.ts`, `LongText.test.tsx`, `cut-text.hook.test.tsx`, `task-title.core.test.ts` | PASS |
| C02 | @borso-app/mois-des-darons | e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/mois-des-darons | `scripts/mutate-changed.sh 001fb2786a1648d961fd123fda8b724a04d83674 apps/mois-des-darons` | 0. 121 mutants killed, 0 survived | PASS |
| C04 | @borso-app/mois-des-darons | Every `*.utils.ts` has its `*.utils.test.ts` | 0 missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 1. `Jours` fits on a computer | `holds the five weeks of January and the shown day on a computer`, styles/screen-room.test.ts:46; `expect(COMPUTER_AROUND_THE_WEEKS + weeks).toBeLessThanOrEqual(COMPUTER.height)` | PASS |
| D02 | 2. Two field errors fit on a phone | `leaves %s whole under the poster of a phone`, styles/screen-room.test.ts:55; `expect(measurePoster(PHONE) + contentHeight).toBeLessThanOrEqual(PHONE.height)` with `TWO_FIELD_ERRORS_FORM` | PASS |
| D03 | 2. The poster keeps its title, dates and icons | routed to /visual-validation | routed to /visual-validation |
| D04 | 3. The goal fits offline | Same test, `OFFLINE_GOAL_FORM` | PASS |
| D05 | 4. An expired authorisation fits | Same test, `EXPIRED_REQUEST` | PASS |
| D06 | 5. `Jours` fits with the invitation | `holds the days and the install invitation on an iPhone of $height pixels`, styles/screen-room.test.ts:67; `expect(measureDaysOnPhone(invited)).toBeLessThanOrEqual(phone.height)` | PASS |
| D07 | 5. Every other screen fits with the invitation, and nothing is covered | routed to /visual-validation; it must include `Moi` for an admin with a two-line pseudo (A05) | routed to /visual-validation |
| D08 | 6. Refusing with a photo fits on a computer | routed to /visual-validation. `lets the photo give its room to the refusal under it`, screens-fit.test.tsx:83, holds the class only | routed to /visual-validation |
| D09 | 7. Declaring with a photo fits, failure and 80 characters | routed to /visual-validation. `lets the poster give its room to the photo and the button of a declaration`, screens-fit.test.tsx:93, holds the classes only | routed to /visual-validation |
| D10 | 8. Points won fit, 80 characters, both sizes | routed to /visual-validation. Classes held at screens-fit.test.tsx:113 | routed to /visual-validation |
| D11 | 8. The photo sheet fits, 80 characters, both sizes | routed to /visual-validation. Title size held at screens-fit.test.tsx:90 | routed to /visual-validation |
| D12 | 9. A long description opens whole | `opens a long task description whole, with the vote still in the sheet`, screens-fit.test.tsx:121; `expect(document.querySelector('[data-text-viewer]')?.textContent).toBe(LONG_TEXT)` | PASS |
| D13 | 9. A short one shows whole and offers nothing | `shows a short text whole and offers nothing to open`, components/molecules/LongText.test.tsx:20; `expect(screen.queryByRole('button')).toBeNull()`. The limit panel case is A11 | PASS |
| D14 | 9. The vote and its form stay in view | routed to /visual-validation. Presence held at screens-fit.test.tsx:135 | routed to /visual-validation |
| D15 | 9. Closing the viewer leaves the task open | `leaves the sheet under it open when Escape closes the one on top`, components/molecules/Sheet.test.tsx:59; `expect(closeUnder).not.toHaveBeenCalled()`. Goes red without `event.stopPropagation()` (probed) | PASS |
| D16 | 10. A long refusal reason opens whole | `opens a long refusal reason whole from its first two lines`, screens-fit.test.tsx:141; `.textContent).toBe(LONG_TEXT)` | PASS |
| D17 | 11. Two lines at most, list and sheet | `holds the name of an assistant in two lines, whole for a screen reader`, screens-fit.test.tsx:156; `expect(name.className).toContain('line-clamp-2')` and the same on the title | PASS |
| D18 | 11. The whole name is readable to a screen reader | Same test; `getByRole('dialog', { name: new RegExp(ASSISTANT_NAME, 'u') })` and `expect(title.textContent).toContain(ASSISTANT_NAME)` | PASS |
| D19 | 12. Figure size follows the digits | `sets a day of %i points in the %s figure, so it stays in its cell`, components/organisms/day-calendar.core.test.ts:87; `expect(selectDayFigureSize(points)).toBe(size)` | PASS |
| D20 | 12. The total is whole and inside its cell | routed to /visual-validation | routed to /visual-validation |
| D21 | 13. Never cut without a sign | `ends a pseudo too wide for the race with an ellipsis, in readable letters`, screens-fit.test.tsx:180; `expect(name.className).toContain('truncate')` | PASS |
| D22 | 13. Never under 11 px | `never goes under 11 pixels, where a name stops being readable`, lib/name-fit.core.test.ts:18; `toBe(11)` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None | Does the diff write or keep server state? | `git diff <base>...HEAD --stat` lists files under `site/` and `docs/` only: no service, repository or controller, and no module-level `Map`, `Set` or `let` in the changed source | PASS |

## Blocking findings

- A05 — `Moi` scrolls 12 px on an iPhone at 375x667 while the install invitation shows, for an admin whose pseudo takes two lines.
- A11 — Opening the limit panel of a task on a 667 px phone hides its description, short ones included, though the sheet has room for it.

## Non-blocking findings

- None.

## Notes

- `styles/screen-room.test.ts` adds measured constants (`COMPUTER_AROUND_THE_WEEKS`, `PHONE_SHOWN_DAY`, `TWO_FIELD_ERRORS_FORM`) to the evaluated CSS. It holds the CSS tokens, and would stay green if a form or a panel grew. Is that the intended guard?
- Not probed in a browser here: `Ton objectif`, the authorisation screens, the points won, sign-in errors, and a refusal whose photo loads. A03, A04 and A09 rest on the code and the arithmetic test.

## Verdict: FAIL
