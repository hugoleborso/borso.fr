# Technical validation — An action made offline fails at once, and says so

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none
- Branch: claude/pensive-ptolemy-ardt4u
- Base: 3757d9b398fd3884e00629abe6e303d5b8296cc1
- Run at: 2026-12-27T03:44:24Z
- Round: 1
- Reviewed: 4b6b6b7e5982f75784de5370850235ba3a351876
- Touched workspaces: `@borso-app/last-loop-lepin`, `@borso-app/skull-king`, `@borso-app/borsouvertures`

This is the first round on the revision made since [`technical-validation-2026-12-27-0255.md`](technical-validation-2026-12-27-0255.md), which was a second round. The rows that revision does not touch stand in the earlier reports and are left out. No commit message dismisses a finding.

`main` was merged in at `658095c75`. The files of the feature come from the first-parent commits. What the merge brought to Pragma, Mois des darons, `docs/` and `scripts/` is not reviewed here.

4 use cases routed to /visual-validation; out of scope for this report. They are the absence of scroll at 375 x 553 with a name of 120 characters (G4), the sideways French settings (G7), the finish prompt and the keypad on a short phone (G4), and the cards of a screen first opened offline in a real browser (G13).

In the tables, `BO` is `apps/borsouvertures/site/src`, `LL` is `apps/last-loop-lepin/site/src` and `SK` is `apps/skull-king/site/src`. The probes were one temporary test file, removed after its run.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | G4 | The page of the organisers shows the latest failure alone (A04 of the last report) | LL/routes/AdminPage.tsx:130-131 | `latestFailure?.place === 'prompt' ? latestFailure.message : null` and the same for `'panel'`. One state holds the failure. The DNF, runner, registration, settings and creation panels no longer hold their own, they take `failure` and `onFailureChange` | PASS |
| A02 | O2, G3 | A withdrawal refused after a change to « Configuration » says so (A05 of the last report) | LL/components/organisms/DidNotFinishPanel.tsx:67-85 | `.mutateAsync({…}).then(…, (error: unknown) => { reportFailure(error, entry.runner.displayName); })` outlives the panel | PASS |
| A03 | O2, G3 | A refused action says that it failed on **whichever** tab was opened since | LL/routes/AdminPage.tsx:204-236 | The page no longer draws the failure itself. It relies on the open panel, and three screens draw no panel failure. **Case 1**, LL/components/organisms/RegistrationConfigPanel.tsx:24, `listPresent(settings.data?.settings).map(…)`: the organiser never opened « Inscriptions », loses the network, withdraws Alice on « DNF », then opens « Inscriptions » before the answer. The settings cannot load, and **no message shows**. Probe: `[]`, against `["Pas de connexion. Réessaie."]` with the settings already read. Starting the race then opening « Inscriptions » also gives `[]`. **Case 2**, LL/components/organisms/PunchPanel.tsx:105, `if (hasEditionEnded(…)) return <RaceOverBanner …/>`: the end time of the race has passed, a withdrawal is pressed on « DNF », then « Pointage » is opened. Probe: `[]`. **Case 3**, AdminPage.tsx:213-217: with no edition yet, « Créer l'édition » is pressed, then « Coureurs » is opened. Probe: `[]`, against the message when the tab does not change. Introduced: case 1 is a regression of `213aefd18` for the start of a race and for a punch, read from the code, because the page drew `<AdminFailure failure={failureOnTab} />` above every tab but « Configuration ». Cases 2 and 3 are older | FAIL (blocking) |
| A04 | G4 | The name is whole, and written smaller past 40 characters | LL/components/organisms/AdminFailure.tsx:7-10, :21-25 | `selectNameSize(failure.parameters.name)`, and `long: 'font-display! text-[11px]! leading-none!'`. Nothing truncates the text | PASS |
| A05 | G8 | A refused move of the table leaves when the table moves, and does not come back (A08 of the last report) | SK/routes/RootPage.tsx:81-84 | `if (isRefusalOver) setOvertakenRefusal(movePhase.error);` then `overtakenRefusal === movePhase.error ? null : movePhase.error`. Each refusal is a new error object, so the next one shows | PASS |
| A06 | G13 | The site keeps every card from the first visit | SK/sw/main.worker.ts:22, :82 | `await cache.addAll([...SHELL_PATHS, ...CARD_IMAGES]);` on `install`, and `isFingerprintedAssetPath(url.pathname) \|\| isCardImagePath(url.pathname)` is answered from the cache first | PASS |
| A07 | G7 | On a phone held sideways, each setting stays beside its label | BO/components/organisms/SettingsSheet.tsx:46 and the three setting molecules | `sideways:gap-x-3`, `sideways:gap-2` and `sideways:px-2.5` give width back. The drawing is routed to /visual-validation | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint and types | `pnpm exec oxlint --type-aware` on the touched folders, and `pnpm --filter <workspace> run typecheck` for the three applications | oxlint prints nothing; the three type checks exit 0 | PASS |
| B02 | Only `as const` and `as unknown`, no `any` | `grep -nwE "any\|as"` on the changed logic files | `as const` only | PASS |
| B03 | Standards checklist | the changed source files read against every `reviewer` bullet | No finding. The blueprint text of `PunchPanel`, B03 of the last report, now says `mutateAsync`, "whose refusal puts the overlay back with `withoutPendingPunch` and reaches the page even once the panel is gone". No `VOCABULARY.md` or `INVARIANTS.md` of these applications changed | PASS |

## C. Tests pass

`scripts/pre-push-passed.sh 3757d9b398fd3884e00629abe6e303d5b8296cc1` printed no gate, so each run is mine. The command of an application is `pnpm --filter <workspace> run test:core --changed 3757d9b398fd3884e00629abe6e303d5b8296cc1 --coverage --reporter=verbose`.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | as above; 9 files, 199 tests, `offline-writes.test.tsx` and `screens-fit-safari.test.tsx` among them | 0 | PASS |
| C02 | @borso-app/skull-king | as above; 8 files, 58 tests, `RootPage.test.tsx` and `sw-cache.utils.test.ts` among them | 0 | PASS |
| C03 | @borso-app/borsouvertures | as above; 32 files, 177 tests | 0 | PASS |
| C04 | scripts | `pnpm exec vitest run scripts/hooks/checks/screenshot-page-health.core.test.ts --reporter=verbose`; 33 tests | 0 | PASS |
| C05 | the three applications | e2e | not run: no api/ or domain/ file changed | PASS |
| C06 | the three applications | a sibling test for every `*.utils.ts` | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | G4, the latest failure alone, a tab then the sign-out | `it('says the latest failure alone when an action of a tab, then the sign-out, fail')` at LL/offline-writes.test.tsx:346; `expect(await readAlert()).toBe(GENERIC_FAILURE)` :355, where `findByRole` throws on two alerts | PASS |
| D02 | O2, a withdrawal refused after a change to « Configuration » | `it.each` `'says that %s failed on the tab opened since'`, case `'a withdrawal'` at :333; `expect(await readAlert()).toBe(NO_CONNECTION)` :343 | PASS |
| D03 | O2, G3, the same on a tab that draws no failure | (none) Every case of that `it.each` opens « Configuration », and the test at :235 opens « Pointage » before the end time. The failing cases are in A03 | FAIL (blocking) |
| D04 | O2, a refused creation of an edition, addition of a runner, action on a registration or save of the settings | (none) No test refuses one of these four writes. `RegistrationsPanel.test.tsx` and `screens-fit-safari.test.tsx` pass `onFailureChange={vi.fn()}` and never read it. **Failing case:** without `onFailureChange(SETTINGS_SAVE_FAILURE)` at RegistrationSettingsForm.tsx:82, a refused save says nothing, and no assertion sees it. The code is right today | FAIL (non-blocking) |
| D05 | G4, the name whole, smaller past 40 characters | `it.each` `'writes a name of %i characters whole, smaller past forty'` at LL/screens-fit-safari.test.tsx:325; `expect(alert.textContent).toContain(name)` :331 and `.toBe(isSmaller)` :332 | PASS |
| D06 | G4, no scroll at 375 x 553 | Browser layout | routed to /visual-validation |
| D07 | G8, the table moves on and comes back | `it('takes the message away for good when another phone closes the round, until the next refusal')` at SK/routes/RootPage.test.tsx:102; `expect(readFailure('footer')).toBeNull()` :117, then `.toBe(FAILURE)` :120 | PASS |
| D08 | G13, every card is kept | `it('recognises every card the site serves, so the results open offline with their cards')` at SK/sw/sw-cache.utils.test.ts:43; `expect(CARD_IMAGES.toSorted()).toEqual(SERVED_CARDS.toSorted())` :44 | PASS |
| D09 | G13, a screen first opened offline | Service worker in a real browser | routed to /visual-validation |
| D10 | G7, the French settings held sideways | Browser layout | routed to /visual-validation |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None on the server | Does the diff write to a database or keep state per process? | `git diff --name-only 3757d9b398fd3884e00629abe6e303d5b8296cc1..HEAD`, limited to the three applications, `packages` and `infra`, lists files under `apps/*/site` only. The new module-level values, `CARD_IMAGES` and `SETTINGS_SAVE_FAILURE`, are constants | PASS |

## Blocking findings

- A03 — Last Loop: a refused action says nothing when the tab opened since is « Inscriptions » with its settings not loaded, « Pointage » after the end time, or any tab while no edition exists.
- D03 — No test opens one of those tabs before the refusal.

## Non-blocking findings

- D04 — No test refuses a creation of an edition, an addition of a runner, an action on a registration or a save of the settings.

## Notes

- Skull King: the cards have no fingerprint in their address and are now answered from the cache first. If a card is redrawn under the same file name, does anything refresh it on a phone that already has it? From the code, only a change to the worker file runs `install` again, and nothing says so.

## Verdict: FAIL
