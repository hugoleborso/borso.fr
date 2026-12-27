# Technical validation — An action made offline fails at once, and says so

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none
- Branch: claude/pensive-ptolemy-ardt4u
- Base: 8ace148d8e834a28f5ef78748f381242d0d1870d
- Run at: 2026-12-27T04:06:00Z
- Round: 1
- Reviewed: 1f8bb47012513a65d5d125496a44007a51033dc7
- Touched workspaces: `@borso-app/last-loop-lepin`, `@borso-app/skull-king`

The previous report, [`technical-validation-2026-12-27-0415.md`](technical-validation-2026-12-27-0415.md), was a round 1 that passed, so this is a round 1 on the revision made since. The revision is three commits: `4a94f8003` (fonts of Skull King), `eb4fbf595` (unread runners and punches, G14) and `1f8bb4701` (the refused password of a runner). Only the rows they bear on (G13, G14, O2, O3, O4) are here. Every other row stands in the earlier reports. No merge is in the range.

G14 is a new sentence of the spec, about runners and punches in Last Loop with no screen named. Categories A and D therefore walk it on every Last Loop screen that counts them, including files the revision did not touch.

1 use case routed to /visual-validation; out of scope for this report. It is the lettering and the cards of a Skull King screen first opened offline (G13), which only a browser with its service worker can show.

In the tables, `LL` is `apps/last-loop-lepin/site/src` and `SK` is `apps/skull-king/site`. The probes were temporary edits and a temporary test file, all put back or deleted after their run. In them, « unread » means that the request answers 503.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | G14 | Coureurs: unread runners are not announced as none, and the count reads « — » | LL/components/organisms/RunnerAdminPanel.tsx:80, :90 | `total: roster.isSuccess ? runners.length : t('common.empty-value')`, and the empty sentence needs `roster.isSuccess` | PASS |
| A02 | G14 | Corrections: no « Aucun pointage » while the runners, or the punches of the open runner, are unread | LL/components/organisms/CorrectionPanel.tsx:138, :207 | `punches.isSuccess && rows.length === 0` and `roster.isSuccess && runners.length === 0` | PASS |
| A03 | G14 | Corrections: the count of loops on each runner reads « — » while the punches are unread | LL/components/organisms/CorrectionPanel.tsx:200 | `const loopFinishes = events.data?.loopFinishes ?? [];`, then `t('admin.corrections.loop-count', { count: validLoopCount })`. **Case:** Alice has one loop, the roster is read, and `/api/standings/<slug>/events` is unread. Probe: `Alice` `0 boucle`, where the same screen with the events read prints `1 boucle`. In the admin page only this tab reads the events, so opening Coureurs online, losing the network, then opening Corrections leads there (inferred from the code). Introduced: pre-existing. Fix size: one file | FAIL (blocking) |
| A04 | G14 | Pointage and DNF: unread runners are not announced as none | LL/routes/AdminPage.tsx:119-120; LL/components/organisms/PunchPanel.tsx:255; LL/components/organisms/DidNotFinishPanel.tsx:213 | `standings.data?.standings.ranked ?? EMPTY_RANKED` reaches both panels, which cannot tell unread from none. **Case:** the edition is read and `/api/standings/<slug>` is unread, with one runner in the race. Probe, Pointage: `0/0`, `Personne en course.`, `À pointer · 0`, `Pointés · 0`. Probe, DNF: `À valider · 0`, `DNF · 0`, `En course · 0`, `Aucun DNF en attente`. Introduced: pre-existing. Fix size: three files | FAIL (blocking) |
| A05 | G14 | The public race page and the page of a runner: the same | LL/routes/SpectatorPage.tsx:90-91; LL/routes/RunnerProfilePage.tsx:67 | **Case 1:** `/` with the standings unread. Probe: `En course` `0`, `Tous · 0`, `Out · 0`, `Aucun coureur ici.` **Case 2:** `/r/alice` with her punches unread. Probe: `rang 1 · 0 validée`, from `punches.data?.punches ?? []`. Introduced: pre-existing. Fix size: two routes and the components they feed | FAIL (blocking) |
| A06 | O4, G14 | Runners already read keep their count | LL/components/organisms/RunnerAdminPanel.tsx:90 | `isSuccess` turns false when a later read fails, though the runners are still held. **Case:** open Coureurs with one runner read, then a second read of the roster is refused, as after « Ajouter » on a poor network. Probe: `Coureurs · —` above the row `#1 Alice`. The base printed `runners.length`. `roster.data === undefined` is the test that says never read. The two conditions of A02 only hide a sentence, so they cannot print a wrong count. Introduced: this branch. Fix size: one line | FAIL (blocking) |
| A07 | G13 | The site serves its own fonts, so no font host sees the players | SK/index.html; SK/src/styles/tokens.css:6-50 | The three `<link>` to Google are gone, and the four `@font-face` read `url('/fonts/…')`. `grep -rniE "googleapis\|gstatic" apps/skull-king` on code, styles, pages and documents prints nothing. The four files are valid WOFF2 (`file`) | PASS |
| A08 | G13 | The site keeps every card and both fonts from the first visit | SK/src/sw/main.worker.ts:23 | `await cache.addAll([...SHELL_PATHS, ...SHELL_FONTS, ...CARD_IMAGES]);`, and the `/fonts/` prefix is read cache first | PASS |
| A09 | O2 | The late refusal of Alice's new password stays out of the sheet of Bob (A06 of the last report) | LL/components/organisms/RegistrationsPanel.tsx:222-227 | `<AdminFailure failure={refusedRequestId === row.requestId ? failure : null} />`. The page still says it under its tabs | PASS |
| A10 | O2 | The sheet of a runner shows only what that sheet did | LL/components/organisms/RegistrationsPanel.tsx:223 | `setRefusedRequestId(row.requestId)` also runs when the form clears the message at the start of a try, so from then on the sheet shows any failure of the page. **Case:** press « Marquer remboursé » on Bob, open the sheet of Alice, press « Définir », then Bob's refund is refused while Alice's password is still pending. Probe, text of the sheet: `Alice Martin` `Définir` `Une erreur est survenue. Réessaie.` Non-blocking, as its twin was in the last report: no write or data is wrong. Introduced: this branch. Fix size: one file | FAIL (non-blocking) |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint and types | `pnpm exec oxlint --type-aware` on both sites, and `run typecheck` in both workspaces | all exit 0, oxlint prints nothing | PASS |
| B02 | Only `as const` and `as unknown`, no `any` | `grep -nwE "any\|as"` on the changed TypeScript files | only `as const`, and the word « any » in a test title | PASS |
| B03 | Standards checklist | the five changed source files read in full against the `reviewer` bullets | No finding beside the rows of category A. No `VOCABULARY.md` or `INVARIANTS.md` changed | PASS |

## C. Tests pass

`scripts/pre-push-passed.sh 8ace148d8e834a28f5ef78748f381242d0d1870d` printed no gate, so the runs are mine.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:core --changed 8ace148d8e834a28f5ef78748f381242d0d1870d --coverage --reporter=verbose`; 6 files, 147 tests, `offline-writes.test.tsx`, `RegistrationsPanel.test.tsx` and `CorrectionPanel.test.tsx` among them. No file under the coverage gate changed | 0 | PASS |
| C02 | @borso-app/skull-king | the same for `@borso-app/skull-king`; 1 file, 12 tests, `sw-cache.utils.test.ts`, coverage 100 | 0 | PASS |
| C03 | both | e2e | not run: no api/ or domain/ file changed | PASS |
| C04 | both | a sibling test for every `*.utils.ts` | none missing | PASS |

## D. Test coverage of spec

Each PASS below was seen red with the line it covers taken out.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | G14, Coureurs, sentence and count | `it('does not say that nobody runs while the runners are not read')` at LL/offline-writes.test.tsx:459; `expect(await screen.findByText('Coureurs · —')).toBeDefined()` and `expect(screen.queryByText(french.admin.runners.empty)).toBeNull()` | PASS |
| D02 | G14, Corrections, runners unread | the same test; `expect(screen.queryByText(french.admin.corrections.empty)).toBeNull()` | PASS |
| D03 | G14, Corrections, punches of a runner unread | `it('does not say that a runner has no punch while the punches are not read')` at :468; `expect(screen.queryByText(french.admin.corrections['no-punch'])).toBeNull()` | PASS |
| D04 | G14, the count of loops in Corrections (A03) | (none). The test D03 already draws « 0 boucle », since its world never answers `/events`, and does not look at it | FAIL (blocking) |
| D05 | G14, Pointage, DNF, the public page and the page of a runner (A04, A05) | (none) | FAIL (blocking) |
| D06 | O4, a refused second read keeps the count (A06) | (none) | FAIL (blocking) |
| D07 | G13, the fonts kept are the fonts served | `it('names the served file of each lettering for the languages of the site')` at SK/src/sw/sw-cache.utils.test.ts:46; `expect(SHELL_FONTS.toSorted()).toEqual(lettersOfTheSite.toSorted())` | PASS |
| D08 | G13, a screen first opened offline shows its cards and lettering | Service worker in a browser. The 12 tests still pass without `...SHELL_FONTS` in `main.worker.ts`, so only the browser holds this | routed to /visual-validation |
| D09 | O2, the refused password of a runner stays out of the sheet of another | `it('keeps the refused password of a runner out of the sheet of another')` at LL/components/organisms/RegistrationsPanel.test.tsx:150; `expect(within(screen.getByRole('dialog')).queryByRole('alert')).toBeNull()` | PASS |
| D10 | O3, the message leaves when the sheet opens again (D05 of the last report) | `it('says inside the sheet that a new password was not set')`; after « Fermer » and a new opening, `expect(screen.queryByRole('alert')).toBeNull()` | PASS |
| D11 | G4 and O3, a refused password with no edition, until the next try (D04 and D05 of the last report) | `it('says without an edition that a new password was not set, until the next try')` at LL/offline-writes.test.tsx:434; `expect(await readAlert()).toBe(french.admin['password-reset'].failed)`, then `expect(screen.queryByRole('alert')).toBeNull()` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None on the server | Does the diff write to a database or keep state per process? | `git diff 8ace148d8e834a28f5ef78748f381242d0d1870d...HEAD --stat` lists files under the two `site` folders, `apps/skull-king/CREDITS.md` and `docs` only | PASS |

## Blocking findings

- A03, D04 — Last Loop, Corrections: a runner whose punches were never read shows « 0 boucle », in place of « — ».
- A04, D05 — Last Loop, Pointage and DNF: runners never read show as « Personne en course. », « 0/0 » and « En course · 0 ».
- A05, D05 — Last Loop, public page and page of a runner: runners never read show as « Aucun coureur ici. » and « En course 0 », and punches never read as « 0 validée ».
- A06, D06 — Last Loop, Coureurs: when a second read fails, the count turns to « — » above the runners still listed.

## Non-blocking findings

- A10 — Last Loop: once « Définir » was pressed in the sheet of Alice, the refused refund of Bob shows inside it.

## Notes

- G14 names no screen. If only the page of the organisers was meant, A05 falls once the spec says so, and A03, A04 and A06 stay.
- Inscrits prints « 0 confirmés · 0 à payer (0 déclarés) · 0 en attente » while the registrations are unread (probe, LL/components/organisms/RegistrationsPanel.tsx:94). G14 speaks of runners and punches, not of registrations. Should it cover them too?
- The `latin-ext` files are served and not kept from the first visit. Would a player named « Łukasz », first drawn offline, matter in a plain letter? The spec speaks of titles, and French and English need only the files kept.

## Verdict: FAIL
