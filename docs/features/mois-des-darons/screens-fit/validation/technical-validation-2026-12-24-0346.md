# Technical validation — Every screen of Mois des darons fits

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (passed as `none`)
- Branch: claude/mois-des-darons-screens-fit
- Base: c00878e589d8b346a459768ee03aefb0d3012ba5
- Run at: 2026-12-24T03:52:00Z
- Round: 2
- Previous report: [`technical-validation-2026-12-24-0326.md`](technical-validation-2026-12-24-0326.md)
- Reviewed: 637260f75a06defe97bb0da0508d4470c2a2a2b0
- Touched workspaces: @borso-app/mois-des-darons (site only)

This round reads `c00878e58..637260f75` only, one commit. It touches Behaviours 2, 5, 7 and 9. No commit message in the range dismisses a finding. 4 use cases routed to `/visual-validation`; out of scope for this report.

Paths are relative to `apps/mois-des-darons/site/src/`. "Probe" is a Chromium run of this branch's site with every `/api` answer stubbed in the browser and reduced motion. "Doc" is `documentElement.scrollHeight`.

## Round-1 findings

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A05. `Refuser` fails after a refused number and the sheet does not say so | `637260f75` components/organisms/VotePanel.tsx:83, `setIsRefused(false);` before `castVote.mutate({ kind: 'refusal' })`. Probe at 375x667 and 1280x720, `Voter` with an empty number then `Refuser`: the alert shows when the network is cut and when the API answers 409. The sheet does not scroll | PASS |
| R02 | D19. No test fires `Refuser` with a failing answer while the number is refused | `637260f75` screens-fit.test.tsx:175-176, `expect(await screen.findByText(/Pas de réseau/u)).toBeTruthy()`. Red at :176 when `setIsRefused(false)` is taken out of the `Refuser` button (probed) | PASS |

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 2 | Sign-up and sign-in fit with every error, and a refusal shows only beside the values it answers | components/organisms/EntranceForm.tsx:61-62, entrance-form.core.ts:50-54 | `const failure = isAttemptOf(attempt.variables, values) ? attempt.error : null;`. Probe at 375x667, sign-up refused 409 and offline, sign-in refused 401 and offline: the message shows after the submit, a pseudo typed with extra spaces included, and leaves once the pseudo changes or the fields are emptied. Doc 667 in all 12 states, button ends at 643 | PASS |
| A02 | 5, 7 | Declaring with a photo fits, the button stays whole, and the invitation covers nothing | components/organisms/DeclareSuccessForm.tsx:96-98, 117 | `values.photo === null ? 'min-h-120' : 'min-h-126'` and `line-clamp-3 … lg:line-clamp-none`. Probe with seven titles, with and without a photo, before and after a failed send. At 375x667, doc 667 in all 56 states. The button ends at 584 with the bar at 595, and at 537 with the invitation at 547. This includes the title of five lines that visual row 11 failed on. At 1280x720, doc 720 in all 28 states | PASS |
| A03 | Goal, 7 | Nothing a member reads disappears | components/organisms/DeclareSuccessForm.tsx:117 | `line-clamp-3`. **Failing case:** at 375x667, pick the task `WWWWWWW WWWWWWW WWWWWWW WWWWWWW WWWWWWW` (39 characters). The declaration shows three lines and an ellipsis where the title needs five, and nothing there opens the rest. 80 `W` show three lines of four. Not blocking: nine titles of real words, 37 to 80 characters, all show whole, the row tapped just before shows every title whole, and the full text stays in the `h2` | FAIL (non-blocking) |
| A04 | 9 | The vote and its form stay in view after a failed `Refuser` | components/organisms/VotePanel.tsx:77-85 | `<FailureNote failure={isRefused ? null : castVote.error} />`. Probe: sheet content 396 in 396 on the phone and 413 in 413 on the computer, `Voter` ends at 643 of 667 and 576 of 720 | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <7 changed files>` | exit 0, no output | PASS |
| B02 | Only `as const` and `as unknown`, no `any` | `grep -nP '\bany\b\|\bas (?!const\|unknown)'` over the 7 files | No match | PASS |
| B03 | Standards checklist, every `reviewer` bullet | The four changed source files read in full | No finding on the changed lines. `EntranceAttempt` is derived with `Pick<EntranceSubmission, …>`, and the new decision sits in the `.core.ts` file | PASS |
| B04 | Types | `pnpm --filter @borso-app/mois-des-darons run typecheck` | No error printed | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/mois-des-darons | `pnpm --filter @borso-app/mois-des-darons run test:core --changed c00878e589d8b346a459768ee03aefb0d3012ba5 --coverage --reporter=verbose` | 0. 7 files, 65 tests, `EntranceForm.test.tsx`, `entrance-form.core.test.ts` and `screens-fit.test.tsx` included. `entrance-form.core.ts` covered at 100 % | PASS |
| C02 | @borso-app/mois-des-darons | e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/mois-des-darons | `scripts/mutate-changed.sh c00878e589d8b346a459768ee03aefb0d3012ba5 apps/mois-des-darons` | Passed. `entrance-form.core.ts` scores 100, 26 killed, 0 survived | PASS |
| C04 | @borso-app/mois-des-darons | Every `*.utils.ts` has its `*.utils.test.ts` | 0 missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 2. A refusal leaves with a refused field, and does not come back beside another password, in both modes | `hides the last refusal while a field is refused: $mode`, components/organisms/EntranceForm.test.tsx; `expect(screen.queryByText('Pseudo ou mot de passe incorrect.')).toBeNull()` at :118 and :120. Both cases are red at :120 with the earlier rule, which hid the message only while a field was refused (probed) | PASS |
| D02 | 2. A refusal does not stay beside another pseudo | `forgets it after $change`, case `another pseudo`, components/organisms/entrance-form.core.test.ts; `expect(isAttemptOf(attempted, values)).toBe(false)` | PASS |
| D03 | 2. The refusal of the values on screen shows | `signs in, and keeps what was typed when the API refuses`, EntranceForm.test.tsx, which reads `'Pseudo ou mot de passe incorrect.'` at :97 | PASS |
| D04 | 2. Both forms fit | routed to /visual-validation. Measured in A01 | routed to /visual-validation |
| D05 | 5. The invitation covers nothing on the declaration | routed to /visual-validation. Measured in A02 | routed to /visual-validation |
| D06 | 7. The declaration fits and its button stays whole | routed to /visual-validation. Measured in A02 | routed to /visual-validation |
| D07 | 9. The refused number hides the failure before it, and a failed `Refuser` shows its own | `says one thing about a vote, the refused number before the last failure`, screens-fit.test.tsx; `…queryByText(/Pas de réseau/u)).toBeNull()` at :173 and `…findByText(/Pas de réseau/u)).toBeTruthy()` at :176 | PASS |
| D08 | 9. The vote and its form stay in view | routed to /visual-validation. Measured in A04 | routed to /visual-validation |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None | Does the diff write to a database or keep server state? | `git diff c00878e58..HEAD --name-status` lists files under `site/` and `docs/` only, and no hunk adds a module-level `Map`, `Set` or `let` | PASS |

## Blocking findings

- None.

## Non-blocking findings

- A03 — On a phone, the declaration cuts a title of very wide letters after three lines, with an ellipsis and no way to open it there. No title of real words tried was cut.

## Notes

- The commit says the button is *"always reachable"*. At 375 px wide that held at each height probed, from 430 to 667, by scrolling when the window is short. At 320x560 with a photo and a three-line title such as `Débarrasser complètement la bibliothèque`, the bar still covers 15 of the 60 px after a full scroll. The spec names 375 only, so this breaks no line of it.
- Below 667 px high the page scrolls, for example by 16 px at 375x560 with a photo. The spec names 667 only.
- The API was stubbed, so the 409 of R01 carried a sign-up code. It shows that a server refusal reaches the sheet, not the wording of a vote refusal. `TasksPage.test.tsx` covers that wording.

## Verdict: PASS
