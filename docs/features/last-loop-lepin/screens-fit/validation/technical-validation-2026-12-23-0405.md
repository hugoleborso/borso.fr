# Technical validation — Every Last Loop screen fits the screen it opens on

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (passed as `none`)
- Branch: claude/serene-ptolemy-trx06m
- Base: 8311f3d8198ae730d1bfd69b508bb55fe5cd9e10
- Run at: 2026-12-23T04:24:21+00:00
- Round: 2
- Reviewed: 2111f7c1349eb784c3d4e7d249734a3be4d8d4aa
- Touched workspaces: @borso-app/last-loop-lepin (site only)

This round reads `git diff 8311f3d8..2111f7c1 -- apps/last-loop-lepin` and re-checks the FAIL rows of [round 1](./technical-validation-2026-12-23-0300.md). No commit message dismisses a finding. The spec changed since round 1 in its goal and in behaviours 2, 10, 11, 12 and 14, and category A takes its rows from those amendments.
Browser-only claims stay with /visual-validation, among them the fit of `/shotgun` before the opening, whose card this diff tightens. They are out of scope for this report.

`O/` is `apps/last-loop-lepin/site/src/components/organisms/`, `S/` is `apps/last-loop-lepin/site/src/`, and `T` is `S/screens-fit.test.tsx`.

"Probe" means the code was changed to break the claim, `T` and `S/App.test.tsx` were run (48 green unbroken), and the file was restored. Every probe of the first table turned exactly one test red, the one named.

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A13, never opens on "Dossard" or "Équipe" with a complete profile | `b4fe8780` O/form-gaps.core.ts drops the waiver from the gaps; O/ShotgunForm.tsx:89 and O/TeamJoinForm.tsx:51 choose the tab from the profile and the choice alone. Spec settled by behaviour 10: "never counts as a gap … and never chooses the opening tab". Seen by T:490 and T:587, `getAttribute('aria-selected')).toBe('true')` | PASS |
| R02 | D12, no screen test with a complete profile | T:490 and T:587. Probes: each form forced to open on "Mes infos" | PASS |
| R03 | D30, the button that claims a click | T:558 `toContain('POST /api/shotgun-requests/c1/claim')`. Probe: button removed | PASS |
| R04 | D31, a full team from its link | T:604 `findByTestId('team-full')` holds "Équipe complète". Probe: ticket never drawn | PASS |
| R05 | D32, "Se connecter" on a join link | T:614 finds `password-sign-in-submit`, then goes back. Probe: button does nothing | PASS |
| R06 | D33, solo or relay signed out | T:526 taps "Relais" signed out. Probe: choice hidden signed out | PASS |
| R07 | A07, blank "Coureur" tab | O/CourseCard.tsx:107 `<Show when={runner?.length === 0}>` with `course-card.no-runner`; T:430. Probe: message removed | PASS |
| R08 | A15, choice lost after "Se connecter" then "Retour" | S/routes/ShotgunPage.tsx:61 holds the choice above the form; T:526 reads the team name back and the payload sent. Probe: choice reset at sign-in | PASS |
| R09 | A17, a reference an unclaimed click does not have | Spec behaviour 12 now reads "the rank, the time left and « Se connecter »" | PASS |
| R10 | A27, a hidden photo still sent | O/RunnerAdminPanel.tsx:49 and 94 `emptyPhotoField()` on a change of segment; T:704 `toEqual(['POST /api/admin/runners'])`. Probe: call removed | PASS |
| R11 | B03, `h-dvh` on the page root | S/App.tsx:60 `flex h-svh flex-col`; T:360 | PASS |
| R12 | B04, `PaymentPage` owns layout | The quoted grid and the waiver section moved to O/PaymentActions.tsx and O/PaymentWaiverPanel.tsx, rendered at S/routes/PaymentPage.tsx:179 and 119 | PASS |
| R13 | B05, keys named after a deleted bar | O/OrganiserSignOutButton.tsx:26 `admin.lock.submit`; no `organiser-bar` left (`grep`) | PASS |
| R14 | B06, `isNotArchived` | S/routes/ArchivedRacePage.tsx:198 `isOutsideArchives` | PASS |
| R15 | D34, the actions of "À valider" and "DNF" | T:750 `toEqual(['POST /api/admin/dnfs'])`, then the two catch-ups. Probe: `confirmOut(entry)` removed | PASS |
| R16 | D35, fields two per row | T:509 `toContain('grid-cols-2')`. Probe: class removed | PASS |
| R17 | D36, seat line gone once full | T:874 `queryByText(/dossards solo/)).toBeNull()`. Probe: line always drawn | PASS |
| R18 | D37, the reference once on `/paiement` | T:880 `getAllByText('3L-7K2Q')).toHaveLength(1)`. Probe: eyebrow put back | PASS |

## A. Correctness vs spec

Only the claims the spec amended or the new diff touches. Files are taken from the diff.

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 10, 14 | The waiver sits on one row right above one button, in "Dossard" and in "Équipe" | O/RegistrationFormTabs.tsx, panel `main` | `{main}`, then `<WaiverConsent id={`${idPrefix}-waiver`}`, then the button; both forms dropped it from their `details` | PASS |
| A02 | 10 | While it is unticked, the button says so | O/RegistrationFormTabs.tsx:70 | `disabled={!isSubmittable \|\| !hasAcceptedWaiver}`, `{t('waiver.to-sign')}` | PASS |
| A03 | 10 | The waiver never counts as a gap | O/form-gaps.core.ts | `FormGapKey` has no waiver member; `deriveShotgunFormGaps` returns the click and profile checks alone | PASS |
| A04 | 11 | The back button returns to the choice and the team name typed | S/routes/ShotgunPage.tsx:61 | `const [choice, setChoice] = useState(OPENING_SHOTGUN_CHOICE);`, passed as `choice` and `onChoiceChange` | PASS |
| A05 | 28 | The seat line still goes once every seat is taken | O/ShotgunCard.tsx | `<Show when={!isFull}>` around one `span` per kind | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 18 changed `.ts` and `.tsx` files | exit 0, nothing printed | PASS |
| B02 | No `any`, no type assertion | `grep -nP` on the same files | Only the word "as" in test titles | PASS |
| B03 | Types | `pnpm --filter @borso-app/last-loop-lepin run typecheck` | exit 0 | PASS |
| B04 | Standards checklist, on the lines this diff changes and on the two new files | Read against the `reviewer` bullets that apply to a site | No finding. Both new files carry `organism-presentational` and hold no state | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin exec vitest run --project core --changed 8311f3d8198ae730d1bfd69b508bb55fe5cd9e10 --coverage --reporter=verbose --maxWorkers=2` | 0. 14 files, 184 tests, coverage 100 %. Ran: screens-fit (42 tests), App, form-gaps.core, shotgun-card.core, PunchPanel, CorrectionPanel, i18n-parity.core | PASS |
| C02 | @borso-app/last-loop-lepin | `test:e2e` | not run: no `api/` or `domain/` file changed | PASS |
| C03 | @borso-app/last-loop-lepin | `scripts/mutate-changed.sh 8311f3d8198ae730d1bfd69b508bb55fe5cd9e10 apps/last-loop-lepin` | 0. `form-gaps.core.ts` and `shotgun-card.core.ts`, 211 mutants of 211 killed | PASS |
| C04 | @borso-app/last-loop-lepin | Each `*.utils.ts` has a sibling test | none missing (`find`) | PASS |

## D. Test coverage of spec

Only the claims the spec amended. The round-1 coverage rows are in the first table.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 10. The waiver is right above the button, which says it is missing | T:490; `getByRole('button', { name: 'Signe la décharge' })`, `expect(unsigned.disabled).toBe(true)`, `expect(unsigned.previousElementSibling?.contains(waiver)).toBe(true)` | PASS |
| D02 | 10. One tick and one tap send the click | T:490; `toEqual(['PUT /api/me/profile', 'POST /api/shotgun-requests'])` | PASS |
| D03 | 10. The count leaves the waiver out | T:474; `tap('button', 'Compléter mes infos · 3')` with the waiver unticked, then `· 2` after one field | PASS |
| D04 | 10. The waiver has left "Mes infos" | T:474; `queryByRole('checkbox', { name: 'Je signe la décharge' })).toBeNull()` on that tab | PASS |
| D05 | 14. "Équipe" holds the waiver and "Mes infos" does not | T:575; the checkbox is found on "Équipe" and null on "Mes infos" | PASS |
| D06 | 2. A typed contact survives reading the waiver from "Dossard" | T:367; `getByLabelText("Nom du contact d'urgence").value).toBe('Dominique')` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None in this diff | Does it write to a database or keep shared state? | `git diff --name-status` lists only files of `apps/last-loop-lepin/site/`. The state added is `useState` in mounted components, such as S/routes/ShotgunPage.tsx:61 | PASS |

## Blocking findings

None.

## Non-blocking findings

None.

## Notes

- Should a site test show that the ticked waiver is recorded? With the `acceptWaiver` call removed from `ShotgunForm` or from `TeamJoinForm`, the 48 tests of `T` and `App.test.tsx` stay green. The call predates this diff and the spec does not state the claim, so it is no finding.
- *Product choices* still says a runner who filled the form earlier "keeps one tap", where behaviour 10 says he "ticks and taps, as before". The code follows behaviour 10.
- The spec does not name the message "Aucun coureur ici." of an empty "Coureur" tab, nor the photo emptied on a change of segment in "Coureurs". Both answer round-1 findings.

## Verdict: PASS
