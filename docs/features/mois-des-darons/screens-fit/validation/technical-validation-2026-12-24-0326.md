# Technical validation — Every screen of Mois des darons fits

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (passed as `none`)
- Branch: claude/mois-des-darons-screens-fit
- Base: 5ec60e70dc2bd8f503f84774ac10b8a03c1f02da
- Run at: 2026-12-24T03:31:18Z
- Round: 1
- Reviewed: c00878e589d8b346a459768ee03aefb0d3012ba5
- Touched workspaces: @borso-app/mois-des-darons (site only)

The diff `5ec60e70d...HEAD` is one commit, with six source files and two test files. It touches Behaviours 2, 5, 7 and 9. The code of Behaviours 1, 3, 4, 6, 8, 10, 11, 12 and 13 is at or below the base, so category A has no row for them. 10 use cases routed to `/visual-validation`; out of scope for this report.

Paths are relative to `apps/mois-des-darons/site/src/`. "Probe" is a Chromium run of this branch's site with every `/api` answer stubbed in the browser and reduced motion. "Doc" is `documentElement.scrollHeight`.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 2 | Sign-up and sign-in fit on a phone with every error they can show, two field errors at once included. The button stays whole | components/organisms/EntranceForm.tsx:60-61 | `const areFieldsRefused = Object.keys(errorKeys).length > 0;` `const failure = areFieldsRefused ? null : (signUp.error ?? signIn.error);`. Probe at 375x667: sign-up refused 409 and offline, sign-in refused 401 and offline, then one and two fields emptied without a new submit. Doc 667 in all 12 states, button ends at 643 | PASS |
| A02 | 5 | `Moi` does not scroll with the invitation, and the pseudo stays apart from the portrait | components/organisms/OwnPoster.tsx:37 | `gap-4 … pt-[calc(1.5rem-var(--install-height)/4)] pb-[calc(1.25rem-var(--install-height)/6)]`. Probe on an iPhone at 375x667, three phases, admin and member, `Élégant Éléphant`, `MAMMOUTH MOQUEUR` and `Étienne`: doc 667 in all 18 states, portrait ends at 156 and the name box starts at 172 or lower | PASS |
| A03 | 7 | Declaring with a photo fits on a phone when the network fails and the title has 80 characters. The button stays whole | components/atoms/PosterBand.tsx:6 | `box: 'h-54 min-h-20 lg:h-60'`. Probe at 375x667 with a title of words and a title of 80 `W`: doc 667. `Réessayer` ends at 584, and at 537 with the invitation, which starts at 547. At 1280x720, doc 720 | PASS |
| A04 | 9 | The vote and its form stay in view | components/organisms/TaskDetailSheet.tsx:83, components/molecules/Sheet.tsx:21-22 | `spacing={isChangingLimit ? 'tight' : 'regular'}`. Probe with a 500-character description, three titles (80 characters, 80 `W`, short), three pseudos, at 375x667 and 1280x720, limit and vote both failed, then `Points` emptied: sheet content equals its room in all 72 states, at most 470 in 470 on the phone and 547 in 547 on the computer. `Voter` ends at 643 of 667 | PASS |
| A05 | Goal, 9 | Nothing a member reads or does disappears | components/organisms/VotePanel.tsx:77, 82-84 | `<FailureNote failure={isRefused ? null : castVote.error} />`, while the `Refuser` button calls `castVote.mutate({ kind: 'refusal' })` and never clears `isRefused`. **Failing case:** an admin opens a task at the vote, leaves `Points` empty and taps `Voter`, then taps `Refuser` while the network is down or the API answers an error such as 409 `vote-closed`. The refusal is not recorded and the sheet says only `Un nombre entier de 1 à 100`. Probe: no alert on the sheet. A component probe of the offline case is red here, and green with the base's `VotePanel.tsx`, so this commit introduced it | FAIL (blocking) |
| A06 | 9 | Dismissal in `c00878e58`: a 57-character description that folds to one line while the limit is chosen *"opens whole on a tap"* | components/molecules/LongText.tsx:12-13 | `'line-clamp-1 leading-snug …'`. Probe at 375x667: whole with no `Tout lire` while the limit is closed, one line with `Tout lire` while it is open, and the viewer holds the 57 characters. See Notes for the second half of the reason | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <8 changed .ts/.tsx files>` | exit 0, no output | PASS |
| B02 | Only `as const` and `as unknown`, no `any` | `grep -nP '\bany\b\|\bas (?!const\|unknown)'` over the 8 files | No match | PASS |
| B03 | Standards checklist, every `reviewer` bullet | The six source files read in full | No finding. The two spacings sit in a lookup record, `SPACING_CLASS`. No `VOCABULARY.md` or `INVARIANTS.md` changed | PASS |
| B04 | Types | `pnpm --filter @borso-app/mois-des-darons run typecheck` | exit 0 | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/mois-des-darons | `pnpm --filter @borso-app/mois-des-darons run test:core --changed 5ec60e70dc2bd8f503f84774ac10b8a03c1f02da --coverage --reporter=verbose` | 0. 11 files, 74 tests, `EntranceForm.test.tsx` and `screens-fit.test.tsx` included. The coverage table is empty because no gated file changed | PASS |
| C02 | @borso-app/mois-des-darons | e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/mois-des-darons | `scripts/mutate-changed.sh` | not run: no `.core`, `.utils` or `.adapter` file changed | PASS |
| C04 | @borso-app/mois-des-darons | Every `*.utils.ts` has its `*.utils.test.ts` | 0 missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 1. `Jours` fits on a computer | routed to /visual-validation | routed to /visual-validation |
| D02 | 2. A sign-up refusal never shows beside a refused field | `hides the last refusal while a field is refused: $mode`, components/organisms/EntranceForm.test.tsx:106; `expect(screen.queryByText('Pseudo ou mot de passe incorrect.')).toBeNull()` at :118. The `Créer mon compte` case is red when the sign-up error leaks (probed) | PASS |
| D03 | 2. The same for sign-in | Same test, `Se connecter` case, red when the sign-in error leaks (probed) | PASS |
| D04 | 2. Both forms fit, and the button stays whole | routed to /visual-validation. Measured in A01 | routed to /visual-validation |
| D05 | 3. `Ton objectif` fits | routed to /visual-validation | routed to /visual-validation |
| D06 | 4. The authorisation screens fit | routed to /visual-validation | routed to /visual-validation |
| D07 | 5. The invitation reserves its room | `reserves the room of the install invitation on the screen it shows on`, screens-fit.test.tsx:75; `expect(classList.contains('h-(--install-height)')).toBe(true)` at :80 | PASS |
| D08 | 5. No screen scrolls with it, it covers nothing, and the successes of the day stay readable | routed to /visual-validation. `Moi` measured in A02 | routed to /visual-validation |
| D09 | 6. The photo gives its room to the refusal | `lets the photo give its room to the refusal under it`, screens-fit.test.tsx:83; `expect(classList.contains('shrink')).toBe(true)` at :88 | PASS |
| D10 | 6. The refusal fits with an empty reason and a failed network | routed to /visual-validation | routed to /visual-validation |
| D11 | 7. The poster gives its room to the photo and the button | `lets the poster give its room to the photo and the button of a declaration`, screens-fit.test.tsx:93; `…classList).toContain('shrink')` at :109 | PASS |
| D12 | 7. The screen fits and the button stays whole | routed to /visual-validation. Measured in A03 | routed to /visual-validation |
| D13 | 8. The poster of the points won gives its room | `lets the poster of the points won give its room to the title and the button`, screens-fit.test.tsx:113; `expect(findShrinkingBand('+100')?.classList).toContain('shrink')` at :115 | PASS |
| D14 | 8. The points won and the photo sheet fit | routed to /visual-validation | routed to /visual-validation |
| D15 | 9. A long description shows its first lines and opens whole | `opens a long task description whole, with the vote still in the sheet`, screens-fit.test.tsx:121; `…('[data-text-viewer]')?.textContent).toBe(LONG_TEXT)` at :137 | PASS |
| D16 | 9. A short one shows whole and offers nothing to open | `shows a short text whole and offers nothing to open`, components/molecules/LongText.test.tsx:20; `expect(screen.queryByRole('button')).toBeNull()` at :24 | PASS |
| D17 | 9. The vote and its form stay in view | routed to /visual-validation. Measured in A04 | routed to /visual-validation |
| D18 | 9. The refused number hides the failure of the attempt before it | `says one thing about a vote, the refused number before the last failure`, screens-fit.test.tsx:157; `expect(screen.queryByText(/Pas de réseau/u)).toBeNull()` at :173. Red with the base's `VotePanel.tsx` (probed) | PASS |
| D19 | Goal, 9. A refusal that fails after a refused number says so | None, and the behaviour is wrong (A05) | FAIL (blocking) |
| D20 | 10. A long refusal reason opens whole from its first lines | `opens a long refusal reason whole from its first two lines`, screens-fit.test.tsx:177; `…textContent).toBe(LONG_TEXT)` at :189 | PASS |
| D21 | 11. An assistant name takes two lines, in the list and in the sheet | `holds the name of an assistant in two lines, whole for a screen reader`, screens-fit.test.tsx:192; `toContain('line-clamp-2')` at :197 and :203 | PASS |
| D22 | 11. The whole name stays readable to a screen reader | Same test; `screen.getByRole('dialog', { name: new RegExp(ASSISTANT_NAME, 'u') })` finds the sheet by its whole name, and `expect(title.textContent).toContain(ASSISTANT_NAME)` at :202 | PASS |
| D23 | 12. A day total of four or five digits takes a smaller size | `writes a day of %i points small enough for its cell`, screens-fit.test.tsx:206; `…classList.contains(sizeClass)).toBe(true)` at :213 | PASS |
| D24 | 12. The total is whole and stays in its cell | routed to /visual-validation | routed to /visual-validation |
| D25 | 13. A cut pseudo shows a sign, and is never under 11 px | `ends a pseudo too wide for the race with an ellipsis, in readable letters`, screens-fit.test.tsx:216; `toContain('truncate')` at :222 and `toBeGreaterThanOrEqual(11)` at :223 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None | Does the diff write to a database or keep server state? | `git diff 5ec60e70d...HEAD --name-status` lists files under `site/` and `docs/` only, and no hunk adds a module-level `Map`, `Set` or `let` | PASS |

## Blocking findings

- A05 — When `Refuser` fails after a refused number, the sheet no longer says so, and the admin believes the refusal counted. Introduced by `c00878e58`.
- D19 — No test fires `Refuser` with a failing answer while the number is refused.

## Non-blocking findings

- None.

## Notes

- This is the third technical review of the branch. The base is the `Reviewed:` SHA of [`technical-validation-2026-12-24-0301.md`](technical-validation-2026-12-24-0301.md), which was round 2, and two rounds is the limit of the definition. The brief says round 1, so the diff was read as one. The blocking findings A01 and D03 of that report, and its non-blocking D02, are fixed (A01, D02 and D03 here).
- The dismissal in `c00878e58` also says Behaviour 9 asks for *"exactly that"*. The spec sets no length for "short", and the 57 characters show whole until the limit opens. Should the spec say that a description may fold to one line while the limit is chosen?
- With the limit and the vote both failed, the sheet shows the same network sentence twice. Both fit. Is one enough?
- The API was stubbed, and the browser probe of A05 cut the network. That a server refusal such as 409 is hidden too is inferred from the code, since it goes through the same `castVote.error`.

## Verdict: FAIL
