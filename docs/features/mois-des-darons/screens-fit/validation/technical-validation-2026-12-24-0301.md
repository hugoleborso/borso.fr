# Technical validation — Every screen of Mois des darons fits

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (passed as `none`)
- Branch: claude/mois-des-darons-screens-fit
- Base: 001fb2786a1648d961fd123fda8b724a04d83674
- Run at: 2026-12-24T03:06:13Z
- Round: 2
- Reviewed: 5ec60e70dc2bd8f503f84774ac10b8a03c1f02da
- Touched workspaces: @borso-app/mois-des-darons (site only)

This round reads `7bcbb1c062320282340bbc69d5add63abfb5b05c..HEAD`, one commit. It touches five source files and two test files, all of them read in round 1. No commit message dismisses a finding. 2 use cases of this diff routed to `/visual-validation`; out of scope for this report.

Paths are relative to `apps/mois-des-darons/site/src/`. "Probe" is a Chromium run of this branch's site with every `/api` answer stubbed in the browser, reduced motion. "Doc" is `documentElement.scrollHeight`.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 2 | Sign-up and sign-in fit on a phone with every error they can show, two field errors at once included | components/organisms/EntranceForm.tsx:45-49, 61, 64 | The fix clears the refusal on submit only: `if (submission === null) { signUp.reset(); signIn.reset(); return; }`. After a first submit the field errors follow each keystroke: `const errorKeys = selectEntranceErrorKeys(values, submittedMode);`. **Failing case:** 375x667, `Se connecter`, type `Moustache` and `faux`, tap `Entrer`, the network fails, then empty both fields without tapping `Entrer`. Both field errors and `Pas de réseau. Vérifie ta connexion et réessaie.` show together. Probe: doc **688** in 667, the button ends at 664. Sign-up gives the same 688. With a tap on `Entrer` after emptying, doc is 667 | FAIL (blocking) |
| A02 | 5 | The invitation takes the room the page reserves for it, border included | components/organisms/InstallInvitation.tsx:20 | `h-(--install-height) … border-b-4 border-butter … [&>button]:size-11`: a 44 px button and a 4 px border in 48 px. Probe: doc 667 on nine other views, before, during and after January, with and without the invitation | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A05, `Moi` scrolls with the invitation for a two-line pseudo | `5ec60e70d` components/organisms/OwnPoster.tsx:37, `gap-[calc(1rem-var(--install-height)/4)] … pt-[calc(1.5rem-var(--install-height)/8)]`. Probe at 375x667, iPhone, `MAMMOUTH MOQUEUR` and `Moustache`, admin and member, with and without a goal, three phases: doc 667 in all 24 cases, invited and dismissed. `Se déconnecter` is whole above the bar | PASS |
| R02 | A11, the limit panel hides the description | `5ec60e70d` components/organisms/TaskDetailSheet.tsx:113-117, `fit={isChangingLimit ? 'beside-a-choice' : 'by-height'}`. Probe at 375x667: the short description stays whole with nothing to open, the 500-character one shows one line and `Tout lire` opens it. Sheet 434 in 434, and 498 in 498 with the limit and the vote both failing under an 80-character title | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <7 changed .ts/.tsx files>` | exit 0, no output | PASS |
| B02 | Only `as const` and `as unknown`, no `any` | `grep -nP` over the changed files | No match | PASS |
| B03 | Standards checklist, every `reviewer` bullet | The changed hunks read against the bullets | No finding beyond A01. The three line variants stay in the lookup record `LINES_CLASS` | PASS |
| B04 | Types | `pnpm --filter @borso-app/mois-des-darons run typecheck` | exit 0 | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/mois-des-darons | `pnpm --filter @borso-app/mois-des-darons run test:core --changed 7bcbb1c062320282340bbc69d5add63abfb5b05c --coverage --reporter=verbose` | 0. 9 files, 64 tests, `EntranceForm.test.tsx`, `screens-fit.test.tsx` and `LongText.test.tsx` included. The coverage table is empty because no gated file changed | PASS |
| C02 | @borso-app/mois-des-darons | e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/mois-des-darons | `scripts/mutate-changed.sh` | not run: no `.core`, `.utils` or `.adapter` file changed since round 1 | PASS |
| C04 | @borso-app/mois-des-darons | Every `*.utils.ts` has its `*.utils.test.ts` | 0 missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 2. A sign-in refusal leaves when the next attempt fails on its fields | `drops the last refusal once the next attempt is refused on its fields`, components/organisms/EntranceForm.test.tsx:106; `expect(screen.queryByText('Pseudo ou mot de passe incorrect.')).toBeNull()` at :117. Red without `signIn.reset()` (probed) | PASS |
| D02 | 2. The same for a sign-up refusal | None. With `signUp.reset()` removed from EntranceForm.tsx:46, the 18 tests of `EntranceForm.test.tsx` and `screens-fit.test.tsx` stay green (probed). The code is right today | FAIL (non-blocking) |
| D03 | 2. A refusal and two field errors never show together while the member edits | None, and the behaviour is wrong (A01) | FAIL (blocking) |
| D04 | 9 and Goal. The description stays while the limit is chosen | `keeps the description of a task in the sheet while its limit is chosen`, screens-fit.test.tsx:141; `expect(description.className).toContain('line-clamp-1')` at :153. Red when the fit stays `by-height` (probed) | PASS |
| D05 | 5. `Moi` fits with the invitation and a two-line pseudo | routed to /visual-validation. Measured in R01 | routed to /visual-validation |
| D06 | 5. The invitation keeps clear of the mark of the current screen | routed to /visual-validation | routed to /visual-validation |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None | Does the diff write or keep server state? | `git diff 7bcbb1c06..HEAD --stat` lists files under `site/` and `docs/` only, and no hunk adds a module-level `Map`, `Set` or `let` | PASS |

## Blocking findings

- A01 — Sign-in and sign-up still scroll 21 px at 375x667 when a refused member empties both fields before the next tap on the button.
- D03 — No test holds that a refusal and two field errors never show together during editing.

## Non-blocking findings

- D02 — No test goes red when the sign-up refusal is kept.

## Notes

- At 375x667 a description of 57 characters shows whole on two lines, then takes one line and `Tout lire` while the limit is open. Nothing is lost, and the fullest state needs the room (498 in 498). Is that reading of *"A short one shows whole and offers nothing to open"* the intended one?
- The API was stubbed, so the refusal in the A01 probe is the network failure. A server refusal draws the same `FailureNote`.

## Verdict: FAIL
