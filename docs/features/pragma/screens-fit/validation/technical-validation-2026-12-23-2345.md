# Technical validation — Every pragma screen fits

- Spec: [`../spec/spec.md`](../spec/spec.md), and [`../../giveaway-winners/spec/spec.md`](../../giveaway-winners/spec/spec.md) for the removal of an entrant
- Plan: none
- Branch: claude/serene-ptolemy-trx06m
- Base: 9fb08d85169a14e5fffecfd0125b11f87982057d
- Run at: 2026-12-23T22:59:41Z
- Round: 1
- Reviewed: 9a413a278125f5e2d8f33c1dbddb5f7bc4e7a4ae
- Touched workspaces: @borso-app/pragma (reviewed here), @borso-app/archipel and packages/shared (not reviewed here)

Scope. The diff is `9fb08d851..9a413a278`, Pragma only: commits `f475bc7bc` and `9a413a278`. The base is the SHA the previous report reviewed, so rows cover only the claims these commits changed: behaviour 49 of this spec, its table of texts, and behaviour 7 of the winners spec ("Winners 7"). The three findings of the previous report are settled. A04 and D07 are A01 and D01 here, and B04 is B04 here.

6 use cases routed to /visual-validation; out of scope for this report. They are: the layer buttons on a second row, the one whole row of "Relié à" and its accepted exception, the note and the model on one line, the model under the name on a low screen, the edit sheet without scroll, and the picked name on several lines.

Paths are relative to `apps/pragma/site/src/`. `full-screen test` is `routes/sessions/SessionGearPage.full-screen.test.tsx`, and `sign-ups test` is `components/organisms/ConcertRegistrationsCard.test.tsx`. The four probes were throwaway tests in this worktree, removed since.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 49 | After a pick, the page is as it was, "except that a layer turned on or off there stays so" | components/organisms/GearStageBoard.tsx | `const [layers, setLayers] = useState<StageLayers>(EVERY_LAYER);`, one state for the page and the visit. The spec now says what the code does | PASS |
| A02 | 49 | "Two quick touches count as one, to open as to leave" | routes/sessions/stage-full-screen.hook.ts:33-40, 53 | `const isAlreadyMoving = movedFrom.current === location; if (isAlreadyMoving) return;`, around `enter`, `enterByPicking` and `leave` | PASS |
| A03 | 49 | "Escape closes the sheet alone, also while a save runs" | lib/modal-dialog.adapter.ts:25-29; components/molecules/Sheet.tsx | `if (isFocusAboutToDrop) sheet.focus(FOCUS_WITHOUT_SCROLLING);`, watched on `disabled`. The focus stays in the sheet, which handles Escape. The gear sheet never sets `isCloseDisabled` | PASS |
| A04 | 49 | "Nothing on the stage stands between the eye and the guitar in the view Guitare" | lib/stage-geometry.core.ts:18 | `guitar: { eye: { x: -2.9, y: 1.9, z: 3.2 }, …`. A probe cast a ray to 6415 points of the guitar's meshes at 11 shapes from 0.4 to 2.6. Nothing was hit | PASS |
| A05 | 49 | Where the buttons leave no room for the picked name, it is not drawn, and the card says it | lib/stage-label-placement.core.ts:83; lib/stage-scene.adapter.ts:103; components/organisms/StageItemCard.tsx | `places.find(…) ?? null`, then `visibility = box === null ? 'hidden' : 'visible'`. The card's `h2` holds `{item.label}` | PASS |
| A06 | 49 | Câbles, Noms and Musiciens wrap on a narrow stage | components/organisms/ConcertStage.tsx:136 | `relative z-30 flex flex-wrap justify-end gap-1.5 px-2 pt-2`. The drawing is routed | PASS |
| A07 | Winners 7 | "A sign-up already gone counts as removed" | lib/queries/concert-registrations.queries.ts:229 | `const isRemoved = response.ok \|\| isRegistrationGone(response.status);` | PASS |
| A08 | Winners 7 | "A removal without an answer says, beside the search, that it is not confirmed" | components/organisms/ConcertRegistrationsCard.tsx:142, 191, 202 | True for one removal alone. The message reads `remove.isError`, which follows only the last removal, and `remove.reset()` at line 142 drops a removal still running, while the draw button is disabled by `draw.isPending` alone. Two failing cases, both measured with a probe. (1) Remove Léa, then tap the draw while her removal is pending, then her answer is lost: Léa is back in the list and there is no alert. (2) Remove Léa, then Max before her answer, then hers is lost and his is a 204: Léa is back and there is no alert. Introduced: this branch for (1); the single error state of (2) is older, the spec sentence is new. Fix size: one or two files | FAIL (blocking) |
| A09 | Winners 7 | "and the page reads the list again" | lib/queries/concert-registrations.queries.ts:241, 248 | `onError` starts the read with `invalidateQueries`, but the `onSuccess` of the next removal runs `await queryClient.cancelQueries({ queryKey: key });` and starts no other. Failing case, measured with a probe. The server removes Léa and her answer is lost. Max's removal, queued behind, succeeds before the new read answers. The page then lists Léa and Zoé, the server holds Zoé alone, and no third read had left 1.5 s later. No alert shows either (A08). Introduced: this branch, both lines. Fix size: one file | FAIL (blocking) |
| A10 | 32, table of texts | The French of the two removal questions is the table's | i18n/fr.json, `registrationRemoveConfirm` | The table (spec.md:271-272) reads "Retirer {{name}} ({{email}}) du concert et du tirage ?". The page reads "Retirer {{name}} ({{email}}) ?", on purpose per `f475bc7bc`, so that it fits two lines. The table is what is out of date. Fix size: two lines of the spec | FAIL (non-blocking) |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <the 17 changed Pragma .ts and .tsx files>` | exit 0, nothing printed | PASS |
| B02 | Only `as const` and `as unknown`, no `any` | `grep -nP` on the changed components, stage files and dialog adapter | Matches are English words in test titles | PASS |
| B03 | Types | `pnpm --filter @borso-app/pragma run typecheck` | exit 0 | PASS |
| B04 | A file carrying `// @FollowsBlueprint <id>` copies it | `scripts/blueprint.sh show hook-stateful-helper` | `useStageSelection` now names the blueprint of a hook that "owns two `useState` values and returns them beside the callbacks that write them", which it does | PASS |
| B05 | Standards checklist | The changed source files read against the `reviewer` bullets | No other finding. No `VOCABULARY.md` or `INVARIANTS.md` changed, and *Stage* and *Giveaway winner* are still true | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm run test:core --changed 9fb08d85169a14e5fffecfd0125b11f87982057d --coverage --reporter=verbose` in `apps/pragma` | 0, 117 files, 949 tests, 100 % coverage | PASS |
| C02 | @borso-app/pragma | e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/pragma | `scripts/mutate-changed.sh 9fb08d85169a14e5fffecfd0125b11f87982057d apps/pragma` | 0, 6 files, 390 killed, 0 survived | PASS |
| C04 | @borso-app/pragma | `*.utils.ts` changed by the Pragma diff | none | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 49: a layer turned off during a visit opened by picking stays off | full-screen test:355-360, in the test of :344; `getByRole('button', { name: 'Names' }).getAttribute('aria-pressed')).toBe('false')` after the close | PASS |
| D02 | 49: two quick touches count as one, to open | "adds one entry for two quick touches on %s", routes/sessions/stage-full-screen.hook.test.tsx:84, for the icon and a pick; one `leave` then gives `` toBe(`false POP ${GEAR}`) `` | PASS |
| D03 | 49: two quick touches count as one, to leave | "goes back once for two quick touches on leave", same file:92; `` expect(readAddress()).toBe(`false POP ${GEAR}`) `` | PASS |
| D04 | 49: Escape closes the sheet alone while a save runs | "gives Escape to the sheet while a save runs, never to the full screen under it", full-screen test:249; `expect(isLeftToTheBrowser).toBe(false)`, the sheet leaves and `getByRole('dialog', { name: 'Stage in 3D' })` stays | PASS |
| D05 | 49: nothing stands before the guitar | "lets nothing stand between the eye and the guitar at %s", lib/stage-model.adapter.test.ts:110, on the real model at six shapes; `expect(listNamesInFront(model, guitar, sight)).toEqual([])` | PASS |
| D06 | 49: the picked name is not drawn where the buttons leave no room | "draws no pinned label under the buttons of a stage they fill, and gives its place to no one", lib/stage-label-placement.core.test.ts:114; `toEqual([null, …])` | PASS |
| D07 | 49: the card says the name | "shows the card of a tapped object, walks to its cable, and closes on the stage", full-screen test:223. **structural:** the card's `h2` holds `{item.label}` whatever the stage draws | PASS |
| D08 | Winners 7: a removal without an answer says so beside the search | "takes a sign-up off the list when it was removed and only the answer was lost", sign-ups test:355; `within(pinnedArea).findByRole('alert')` holds the text | PASS |
| D09 | Winners 7: the page then reads the list again | Same test; `expect(listedEmails()).toEqual(['max@example.com'])` | PASS |
| D10 | Winners 7: a sign-up already gone counts as removed | "counts a sign-up already gone from the server as removed", sign-ups test:377; `expect(screen.queryByRole('alert')).toBeNull()` | PASS |
| D11 | Winners 7: the same two claims with another removal or a draw started before the answer | None found. "keeps a registration out of the list when its removal succeeds after an earlier one failed", sign-ups test:384, sets up the two removals and asserts neither the alert nor the new read. These are A08 and A09, and their tests close this row | FAIL (blocking) |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | The Pragma part of the diff | Any write path or state kept on the server | None. `git diff <base>...HEAD --name-only -- apps/pragma/api apps/pragma/domain` prints nothing, and no added line is a module-level `let`, `Map` or `Set`. The page's own overlapping writes are A08 and A09 | PASS |

## Blocking findings

- A08 — a removal that fails after a draw or a second removal was started says nothing.
- A09 — a second removal that succeeds cancels the new read, so a person already removed stays on the page.
- D11 — no test covers a removal without an answer while another write follows it.

## Non-blocking findings

- A10 — the table of texts still holds the two older removal questions.

## Notes

- Escape during a save closes the sheet while the save goes on. `saveDraft` then calls `setIsSheetOpen(false)` when it ends (routes/sessions/SessionGearPage.tsx). Read in the code and not run: would a second sheet, opened before that, close with what was typed in it? A save refused after the sheet closed also has no place left to say so. Closing with the button already allowed both before this diff.
- The test of D05 casts rays to the eight corners of the guitar's box only, so an object before its middle would pass it. The probe of A04 found none today.
- Archipel and `packages/shared` changed in the same range and were not read or tested here.

## Verdict: FAIL
