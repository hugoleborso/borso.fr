# Technical validation — Every pragma screen fits

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none
- Branch: claude/serene-ptolemy-trx06m
- Base: c4a4b2bd58b791bd094dd37ab2dcaa4f07d6b9ea
- Run at: 2026-12-23T20:41:33Z
- Round: 2
- Reviewed: 9fb08d85169a14e5fffecfd0125b11f87982057d
- Touched workspaces: @borso-app/pragma (reviewed here), @borso-app/archipel, @borso-app/talos and packages/shared (not reviewed here)

Scope. The diff is `c4a4b2bd5..9fb08d851`, Pragma only, plus `scripts/vitest-jsdom-missing-apis.js`, which the Pragma tests load. It carries new scope beside the fixes: behaviour 49 is rewritten (picking on a phone, the card, the views, the names), behaviours 15 and 47 change, and the draw of the winners changes its removal question and three texts. Those are walked in A and D. Rows marked "Winners" refer to `../../giveaway-winners/spec/spec.md`. No commit message after the first review dismisses a finding.

8 use cases routed to /visual-validation; out of scope for this report. They are: the notch covered, the card under or beside the stage, the card that never scrolls, the one whole row of "Relié à", the note and the model at one line on a low screen, the edit sheet without scroll, the picked name on several lines, and the two buttons with their icon alone (47).

Paths are relative to `apps/pragma/site/src/`, unless they start with `apps/`. `full-screen test` is `routes/sessions/SessionGearPage.full-screen.test.tsx`. The one probe was a throwaway test in this worktree, removed since.

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A06, a tap that turns nothing lets go of the view | `9fb08d851` lib/stage-camera.adapter.ts:62-68. The view is let go on the `change` event of the controls, not on `start`, and `applySight` takes that listener off while the camera moves itself. Test on the real `OrbitControls`: "frames the view again after a press that turned nothing", lib/stage-camera.adapter.test.ts:90; `expect(stage.camera.position.z).toBeCloseTo(6)` | PASS |
| R02 | A10, a refused save empties the sheet or is told nowhere | `9fb08d851` routes/sessions/SessionGearPage.tsx:183-184. The sheet has one place in the React tree, and only its DOM host moves. Tests: routes/sessions/SessionGearPage.test.tsx:311 (`toBe(sheet)`, the alert, `'SM58'` kept) and :523 (refused delete); full-screen test:249 and :269 for the same in full screen | PASS |
| R03 | D14, no test keeps the object chosen | `9fb08d851` full-screen test:204, "closes with %s, and keeps the object chosen", for each way of closing; `expect(screen.getByRole('article', { name: 'Micro voix' })).toBeTruthy()` | PASS |
| R04 | D15, no test on the absent expand icon | `9fb08d851` routes/sessions/SessionGearPage.test.tsx:630; `queryByRole('button', { name: 'Full screen' })).toBeNull()` | PASS |
| R05 | D16, no test that the message precedes the list | `9fb08d851` components/organisms/ConcertRegistrationsCard.test.tsx:272, "says a draw was %s before the list is read again", for a lost and a refused draw, with a read that never answers | PASS |

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 49, 15 | On a phone, in both orientations, picking on the stage or in a list opens the full screen with its card | routes/sessions/stage-full-screen.core.ts:46 | `return place.isCardOnlyFullScreen && !place.isFullScreen ? 'enter' : 'choose';`, where `isCardOnlyFullScreen` is the width under 1024 px, whatever the orientation. The stage, the gear list and the channel list all call `selection.pick` | PASS |
| A02 | 49 | The close icon of the stage, that of the card, Escape and the back gesture return to the page | routes/sessions/stage-selection.hook.ts:42 | `if (isPickVisit) fullScreen.leave();`. The other three use the same `leave` or the browser entry | PASS |
| A03 | 49 | After a pick, the page is "as it was": the tab, the object chosen and the view | routes/sessions/stage-selection.hook.ts:31; lib/stage-scene.adapter.ts:177-178 | `selectedKey: isPickVisit ? visitedKey : chosenKey`; `aimBeforeVisit = scenery.isBriefVisit ? (aimBeforeVisit ?? stageCamera.readAim()) : null;` | PASS |
| A04 | 49 | After a pick, the page is "as it was": the layers | components/organisms/GearStageBoard.tsx:98 | `const [layers, setLayers] = useState<StageLayers>(EVERY_LAYER);`, one state for the page and the visit. Failing case, measured with a probe. On a phone, "Noms" is on. Open Matériel, pick "Micro voix", tap "Noms" in the full screen, close the card, open Scène. "Noms" has `aria-pressed="false"` where the page had `"true"`. The spec keeps the layers on leaving only "when the icon opened the full screen". The view changed during the same visit does come back. Introduced: this branch. Fix size: one or two files. If keeping the layers is wanted, the spec sentence is what must change | FAIL (blocking) |
| A05 | 49 | When the icon opened it, closing the card stays there, and leaving keeps the layers, the view and the object | routes/sessions/stage-selection.hook.ts, `closeCard` | `else choose(null);`, and `isBriefVisit` is false, so the scene restores nothing | PASS |
| A06 | 49, 15 | On a wide screen the card stays beside the stage, on the page | components/organisms/GearStageBoard.tsx:214, 283-284 | `const isCardOnPage = selectedItem !== null && !isCardOnlyFullScreen;` | PASS |
| A07 | 49 | Only "Relié à" scrolls in the card | components/organisms/StageItemCard.tsx:184 | `className="m-0 min-h-0 list-none overflow-y-auto p-0"` on the `ul`. The `overflow-y-auto` of the full-screen card is gone | PASS |
| A08 | 49 | On a low screen the note and the model stop at one line, and an eye opens them | components/organisms/StageItemCard.tsx:70, 98 | `fit="one-line-when-short"` on both | PASS |
| A09 | 49 | Each view keeps its subject whole at any shape; the camera backs off | lib/stage-geometry.core.ts:130 | `const retreat = Math.max(1, stageRetreat, ...listNeededRetreats(sight, subject, aspect));` | PASS |
| A10 | 49 | A stage turned by hand stays as it was left | lib/stage-camera.adapter.ts, `resize` | `if (heldAim === null) return;` after the `change` of a hand, a wheel or an arrow | PASS |
| A11 | 49 | The picked name is whole, inside the frame, never under a button | lib/stage-label-placement.core.ts:78-80 | `places.find((place) => isBoxWithin(place, frame) && isClearOf(place, controls)) ?? placeAt(top)`. See Notes for the fallback | PASS |
| A12 | 49 | Any other name under a button is not drawn | lib/stage-label-placement.core.ts:112 | `const isFree = isBoxWithin(box, frame) && isClearOf(box, taken);`, with `taken` starting from the buttons | PASS |
| A13 | 49 | The icon is absent where the 3D cannot be drawn | components/organisms/ConcertStage.tsx:79 | `isFullScreenToggleShown(load === 'failed', isFullScreen)` | PASS |
| A14 | 47 | Câbles, Noms and Musiciens no longer leave a low stage | components/organisms/ConcertStage.tsx, the layers group | `className="relative z-30 flex justify-end gap-1.5 px-2 pt-2"`. No `@container(height` is left in `site/src` | PASS |
| A15 | Texts | "Son morceau reste" only when there is a song | components/organisms/registration-search.core.ts:70 | `return registration.wishedSong === null ? 'sessions.registrationRemoveConfirm' : 'sessions.registrationWithSongRemoveConfirm'`. Both texts match the table in French and exist in English | PASS |
| A16 | Winners 5 | The confirmation says the current winners lose their place | i18n/fr.json, `drawAgainConfirm` | `"Les gagnants actuels perdent leur place."` | PASS |
| A17 | Winners 6 | A refused draw says it was already made | i18n/fr.json, `drawAlreadyMade` | `"Le tirage était déjà fait."` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <changed Pragma .ts and .tsx files, and scripts/vitest-jsdom-missing-apis.js>` | exit 0, nothing printed | PASS |
| B02 | Only `as const` and `as unknown`, no `any` | `grep -nP` on the stage, gear and registration files | Matches are English words in test titles and `expect.any(...)` | PASS |
| B03 | Types | `pnpm --filter @borso-app/pragma run typecheck` | exit 0 | PASS |
| B04 | A file carrying `// @FollowsBlueprint <id>` copies it | `scripts/blueprint.sh show hook-stateless-callback` | The blueprint is for "a hook that holds no state of its own", with "no `useState`". `useStageSelection` carries that marker and holds two: `const [chosenKey, setChosenKey] = useState<string \| null>(null);` and `visitedKey`, at routes/sessions/stage-selection.hook.ts:21-27. Introduced: this branch. Fix size: one line | FAIL (non-blocking) |
| B05 | Standards checklist | The changed source files read against the `reviewer` bullets | No other finding. `VOCABULARY.md` *Stage* and the *Giveaway winner* invariants are still true | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm run test:core --changed c4a4b2bd58b791bd094dd37ab2dcaa4f07d6b9ea --coverage --reporter=verbose` in `apps/pragma` | 0 on the second run, 995 tests, 100 % coverage. It ran the full-screen test, `stage-selection.hook`, every changed `stage-*` test and `ConcertRegistrationsCard`. The first run failed one test of 995, see Notes | PASS |
| C02 | @borso-app/pragma | e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/pragma | `scripts/mutate-changed.sh c4a4b2bd58b791bd094dd37ab2dcaa4f07d6b9ea apps/pragma` | 0, 13 files, 919 killed, 0 survived | PASS |
| C04 | @borso-app/pragma | `*.utils.ts` changed by this diff | none | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 49: picking in a list opens the full screen with its card | "goes back with %s to the page as it was", full-screen test:302-309; `pickInTheList` awaits `findByRole('article', { name: 'Micro voix' })` in the dialog, and the page holds one `article` | PASS |
| D02 | 49: picking on the stage, or in the channels, does too | "opens from the stage of the page, and from its channels, which stay open behind", full-screen test:325; `getByRole('tab', { name: 'Channels', selected: true })` | PASS |
| D03 | 49: in landscape too | "opens one full screen for a pick on a phone, and leaves the page where it was", routes/sessions/stage-selection.hook.test.tsx:45. Only the width query matches there, as in landscape; `expect(PAGE.enterByPicking).toHaveBeenCalledOnce()` | PASS |
| D04 | 49: the four ways to close return to the page | D01's test, run for each of the four; `expect(screen.queryByRole('dialog')).toBeNull()`, then one back gesture reaches the schedule | PASS |
| D05 | 49: the page as it was, for the tab and the object | Same test; `tab … selected: true` and `toMatchObject({ selected: null, isBriefVisit: false })` | PASS |
| D06 | 49: the page as it was, for the view | "comes back from a brief visit to the view it had, and to no other visit", lib/stage-scene.adapter.test.ts:236; `expect(readEye()).toEqual(before)` | PASS |
| D07 | 49: the page as it was, for the layers | None found. D01's test toggles no layer. This is A04, and one test closes both | FAIL (blocking) |
| D08 | 49: opened by the icon, closing the card stays there | "shows the card of a tapped object, walks to its cable, and closes on the stage", full-screen test:223 | PASS |
| D09 | 49: opened by the icon, leaving keeps the layers and the view | full-screen test:184; `aria-pressed` is `'false'`, `scene.fly` called once with `'drums'` | PASS |
| D10 | 49: opened by the icon, leaving keeps the object, on a phone too | full-screen test:204, and :345 on a phone; `toMatchObject({ selected: 'lead-voice-mic' })` | PASS |
| D11 | 49, 15: on a wide screen the card stays on the page | "keeps the card beside the stage on a wide page, its links the one list that scrolls", routes/sessions/SessionGearPage.test.tsx:457; no `dialog`, and `toEqual(['UL'])` | PASS |
| D12 | 49: an eye opens the whole text | "opens a note cut at two lines whole in the text viewer", components/organisms/StageItemCard.test.tsx:48 | PASS |
| D13 | 49: the edit sheet opens over the stage | full-screen test:238; `within(dialog).findByRole('dialog', { name: 'Edit the item' })` | PASS |
| D14 | 49: each view keeps its subject whole | "keeps the subject of the view named %s whole at any shape of the frame", lib/stage-model.adapter.test.ts:78, on the real model at five shapes; `isWholeInFrame(box, sight, aspect)`. Public and Dessus: "steps back on a narrow frame for %s", lib/stage-geometry.core.test.ts:66 | PASS |
| D15 | 49: a stage turned by hand stays | "stays where %s left it when the frame changes", lib/stage-camera.adapter.test.ts:175, for a hand, a wheel and the arrows | PASS |
| D16 | 49: the picked name stays in the frame and off the buttons | "brings a pinned label whole inside the %s edge" and "moves a pinned label past every button, never out of the frame", lib/stage-label-placement.core.test.ts:90, :106; on the drawn stage, lib/stage-scene.adapter.test.ts:201 | PASS |
| D17 | 49: another name under a button is not drawn | "draws no name under a button, but the pinned one beside it", lib/stage-label-placement.core.test.ts:95; `toEqual([null])` | PASS |
| D18 | Texts: the removal question with and without a song | components/organisms/ConcertRegistrationsCard.test.tsx:337, "says the song stays when the person to remove wished for one", and the exact sentence without a song in the test that removes Léa | PASS |
| D19 | Winners 5 and 6: the two shorter texts | Same file; `'The current winners lose their place.'` and `toBe('The draw was already made.')` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | The Pragma part of the diff | Any write path or state kept on the server | None. `git diff <base>..HEAD --name-only -- apps/pragma` lists files under `site/` only, and no added line is a module-level `let`, `Map` or `Set`. The draw's write paths are unchanged since the first review, which walked them | PASS |

## Blocking findings

- A04 — a layer turned off during a full screen opened by picking stays off on the page, where the spec returns the page as it was.
- D07 — no test turns a layer off during such a visit.

## Non-blocking findings

- B04 — `useStageSelection` is marked as a stateless hook and holds two states.

## Notes

- `placePinnedLabel` moves the picked name up or down only, and falls back to its first place, under a button, when no free band is tall enough. "keeps a pinned label on a stage its buttons fill" holds that choice. Does a real phone size reach it, such as the page at 375 x 667 with the install banner and an object chosen? Only a browser can tell, and none was used here.
- The first run of C01 failed "prefills one past the highest composition number" in `routes/compos/CompositionsPage.test.tsx`, a file this diff does not touch, with a machine load near 40. It passed three times alone and in the second whole run. That the load caused it is inferred.
- Archipel, Talos and `packages/shared` changed in the same range and were not read or tested here.

## Verdict: FAIL
