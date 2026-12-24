# Technical validation — Every pragma screen fits

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none
- Branch: claude/serene-ptolemy-trx06m
- Base: 534920d864a6283ca5fa120bb0301c15bc6ebe20
- Run at: 2026-12-23T18:15:00+00:00
- Round: 1
- Reviewed: c4a4b2bd58b791bd094dd37ab2dcaa4f07d6b9ea
- Touched workspaces: @borso-app/pragma (reviewed here), @borso-app/skull-king and @borso-app/talos (not reviewed here)

Scope. Since the base, this spec gains behaviour 49 (the stage in full screen) and changes behaviour 48 (a lone setlist with a long name is counted). The other behaviours have no change in the diff, and `technical-validation-2026-12-23-1646.md` ends on PASS for them. The draw of the winners has its own reviews up to `98eb2d6e9`, so only its later commit `c4a4b2bd5` is read here in detail, and its write paths are walked again in category E.

8 use cases routed to /visual-validation; out of scope for this report. They are: the expand icon at the top left, the notch covered, the framing seen in both orientations, the card under or beside the stage, "Relié à" as the one list that scrolls, the sheet drawn over the stage, the buttons that leave under 138 px, and the 667 x 375 size.

Paths are relative to `apps/pragma/site/src/`, unless they start with `apps/`. `full-screen test` is `routes/sessions/SessionGearPage.full-screen.test.tsx`. Each probe was a throwaway test or edit in this worktree, removed since.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 48 | Names written up to 60 characters, commas included, a lone setlist too | routes/catalog/song-page.core.ts:43 | `return names.length > LONGEST_NAMES_WRITTEN_ON_THE_PAGE ? { kind: 'counted', setlists: holding }` | PASS |
| A02 | 48 | "Dans 1 setlist", "Dans 5 setlists" | components/molecules/SongSetlistsLine.tsx:34; i18n/fr.json:247 | `t('catalog.inManySetlists', { count: line.setlists.length })`; `"inManySetlists_one": "Dans {{count}} setlist"` | PASS |
| A03 | 49 | An expand icon named "Plein écran" opens the full screen | components/organisms/ConcertStage.tsx:124-130 | `icon={isFullScreen ? 'close' : 'expand'}`, `label={t(isFullScreen ? 'scene.leave' : 'catalog.fullScreen')}` | PASS |
| A04 | 49 | The stage covers the screen; header, tabs, list and navigation leave | components/organisms/GearStageBoard.tsx:269-271 | `<SceneStage label={t('gear.stage.title')} onClose={fullScreen.leave}>`, a modal `dialog` holding the stage, the card and the sheet alone | PASS |
| A05 | 49 | Layers and the seven views stay | components/organisms/ConcertStage.tsx, `STAGE_LAYERS.map` and `STAGE_VIEW_KEYS.map` | Both groups are drawn with no condition on `isFullScreen` | PASS |
| A06 | 49 | The view chosen is framed again for the new shape | lib/stage-camera.adapter.ts:88, `controls.addEventListener('start', letGoOfAim);` | Failing case, measured with a probe on the real `OrbitControls`. Fly to a view and land, then press and release at the same point, so nothing turns. The eye has not moved (z is 3). Then change the frame to aspect 2: the eye stays at 3 where the view asks for 6. `start` fires on the press, before any move. On the page: pick "Public", tap an empty part of the stage, then tap "Plein écran" or turn the phone, and the view keeps the distance of the former shape. The same follows, by reading, from a second tap on the object already selected, because `selectObjectToVisit` then returns null. Only a press that really turns, moves or zooms the camera should let go. Introduced: this branch. Fix size: one file | FAIL (blocking) |
| A07 | 49 | A stage turned by hand stays as it was left | lib/stage-camera.adapter.ts:122-130 | `if (heldAim === null) return;` after `letGoOfAim` | PASS |
| A08 | 49 | A tapped object shows its card, and closing it stays on the stage | components/organisms/GearStageBoard.tsx:108-111, 273-278 | `if (!isFullScreen) setTab('gear'); select(null);` and `{card === null ? null : (<div className={FULL_SCREEN_CARD_CLASS}>` | PASS |
| A09 | 49 | The edit sheet opens over the stage | components/organisms/GearStageBoard.tsx:280 | `{props.sheet}` inside `SceneStage`, which hands its own dialog to the overlay as container | PASS |
| A10 | 49, Goal | The gear sheet keeps working as before ("It keeps every datum and every action") | routes/sessions/SessionGearPage.tsx:155 and :179 | `sheet={sheet}` and `{isStaged ? null : sheet}`. The sheet now has two places in the tree, and `isStaged` flips on the optimistic write while the sheet is open, so React throws the sheet away and mounts an empty one. Failing cases, measured with a server that answers 500 after 500 ms. (1) A concert with nothing on a channel: add "SM58" on a channel, press "Ajouter". The sheet ends open, its name field is `''` and no alert shows. (2) Delete the only item on a channel: the refusal is told nowhere. The same two probes pass with `SessionGearPage`, `GearStageBoard` and `ConcertStage` put back to the base. The existing test "keeps the sheet and its text open when the item cannot be saved" adds an item without a channel, so it does not see this. Introduced: this branch. Fix size: one or two files | FAIL (blocking) |
| A11 | 49 | Close icon, Escape and back gesture return to the Gear page | routes/sessions/stage-full-screen.hook.ts:33-39; components/atoms/SceneStage.tsx, `leaveOnOwnClose` | `if (isPageBehind) { void navigate(ONE_ENTRY_BACK); return; }`, else a `replace` on the same page | PASS |
| A12 | 49 | The page keeps the layers, the view and the object chosen | components/organisms/GearStageBoard.tsx:89-98, 263 | `layers` and `selectedKey` live in the board, which stays mounted, and `createPortal(stage, stageHost.element)` moves one canvas instead of opening a second | PASS |
| A13 | 49, 47 | The expand icon leaves with the layer buttons under 138 px | components/organisms/ConcertStage.tsx:122 | It is inside the group `[@container(height<8.625rem)]:hidden` | PASS |
| A14 | 49 | It is absent where the 3D cannot be drawn | routes/sessions/stage-full-screen.core.ts, `isFullScreenToggleShown`; ConcertStage.tsx:75 | `return isFullScreen \|\| !isStageFailed;` called with `load === 'failed'` | PASS |
| A15 | Winners 8 | The message comes first, then the winners are read again | lib/queries/concert-draw.queries.ts:35 | `onError: (_error, { sessionId }) => { void queryClient.invalidateQueries({`, no longer awaited. This closes A03 of `../../giveaway-winners/validation/technical-validation-2026-12-23-1746.md` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <changed .ts, .tsx and .js files of apps/pragma and scripts>` | exit 0, nothing printed | PASS |
| B02 | Only `as const` and `as unknown`, no `any` | `grep -nP` on the same files | Matches are English words in test titles and `expect.any(AbortSignal)` | PASS |
| B03 | Types | `pnpm --filter @borso-app/pragma run typecheck` | exit 0 | PASS |
| B04 | Standards checklist | The source files of behaviours 48 and 49, `concert-draw.queries.ts`, and the changed parts of `VOCABULARY.md` and `INVARIANTS.md`, read against the `reviewer` bullets | No finding beyond A06 and A10. The other winners files were read as a diff, on top of their own review | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm run test:core --changed 534920d864a6283ca5fa120bb0301c15bc6ebe20 --coverage --reporter=verbose` in `apps/pragma` | 0, 124 files, 949 tests, 100 % coverage. It ran the full-screen test, `stage-full-screen.core`, `stage-full-screen.hook` and `movable-host.adapter` | PASS |
| C02 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:e2e --changed 534920d864a6283ca5fa120bb0301c15bc6ebe20 --reporter=verbose` | 0, 58 files, 640 tests | PASS |
| C03 | @borso-app/pragma | `scripts/mutate-changed.sh 534920d864a6283ca5fa120bb0301c15bc6ebe20 apps/pragma` | 0, 13 files, 642 killed, 3 timed out, 0 survived | PASS |
| C04 | @borso-app/pragma | Every `*.utils.ts` has a sibling test | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 48: names on the page up to 60 characters, commas included | "names the setlists up to 60 characters in all, and lists them apart beyond", routes/catalog/song-page.core.test.ts; ``names: `${'a'.repeat(29)}, ${'b'.repeat(29)}` `` then `kind: 'counted'` | PASS |
| D02 | 48: "Setlist sans titre" | "gives a setlist without a name its stand-in", same file; `names: 'Concert, Untitled setlist'` | PASS |
| D03 | 48: a lone long name is counted in the singular | "counts a lone setlist in the singular when its name is too long for the page", components/molecules/SongSetlistsLine.test.tsx; `getByRole('button', { name: 'In 1 setlist' })` | PASS |
| D04 | 48: a tap lists them all by name | "counts setlists with long names, and names them all in a sheet on a tap", same file; `toEqual([LONG_NAME, 'Bars of the old town'])` | PASS |
| D05 | 49: a tap on "Plein écran" opens the stage | "shows the stage, its layers and its views, and nothing of the page", full-screen test:144; `expect(dialog.querySelector('canvas')).not.toBeNull()` | PASS |
| D06 | 49: header, tabs, list and navigation leave | Same test, :162-164; no `tab`, `link` or `heading` in the dialog | PASS |
| D07 | 49: layers and the seven views stay | Same test, :145; the button names are compared to the whole list | PASS |
| D08 | 49: the view is framed again | "frames what it flew to again when the frame changes", lib/stage-camera.adapter.test.ts:107; `toBeCloseTo(6)`. "frames the object and the view it shows again when its host changes shape", lib/stage-scene.adapter.test.ts:138. Neither taps first, which is A06 | PASS |
| D09 | 49: a stage turned by hand stays | "stays where a hand or the arrows left it when the frame changes", lib/stage-camera.adapter.test.ts:127; `toEqual([1, 2, 3])`. It presses without moving, so it also locks in the case of A06 | PASS |
| D10 | 49: a tap on an object shows its card, and its close stays on the stage | "shows the card of a tapped object, walks to its cable, and closes on the stage", full-screen test:195; `findByRole('article', { name: 'Micro voix' })` and :207 | PASS |
| D11 | 49: the edit sheet opens over the stage | "opens the edit sheet over the stage, and says there that a change failed", full-screen test:218 | PASS |
| D12 | 49: close icon, Escape and back gesture return | `it.each(CLOSINGS)` "closes with %s, and keeps the layers and the view", full-screen test:168; `expect(screen.queryByText('the schedule')).toBeNull()` :105 | PASS |
| D13 | 49: the page keeps the layers and the view | Same test, :175-183; `aria-pressed` is `'false'`, the same canvas, `scene.open` called once | PASS |
| D14 | 49: the page keeps the object chosen | None found. Probe: with `setSelectedKey(null)` added to both ways of leaving, every `SessionGearPage*` and `stage-full-screen*` test stays green. The code is right today (A12) | FAIL (blocking) |
| D15 | 49: no expand icon where the 3D cannot be drawn | The rule is covered, routes/sessions/stage-full-screen.core.test.ts, `[true, false, false]`. Its use is not: with `isFullScreenToggleShown(false, isFullScreen)` in ConcertStage.tsx:75, the `SessionGearPage*` and `ConcertStage` tests stay green. "keeps the list when the device cannot draw the stage", routes/sessions/SessionGearPage.test.tsx:588, already sets the case up and lacks the assertion | FAIL (non-blocking) |
| D16 | Winners 8: the message does not wait for the list | None found. The tests at components/organisms/ConcertRegistrationsCard.test.tsx:245 and :263 let the read answer at once, so by reading they pass with the `await` back too. A `GET` that never answers, then `findByRole('alert')`, would hold it | FAIL (non-blocking) |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `drawWinners` → `clearDrawWithin`, `markDrawnWithin` (apps/pragma/api/src/concert-registrations/concert-registration-draw.service.ts:28-46) | Check-then-write: `already-drawn` is decided from rows read | Held by a write to the concert's own row first, `await didClaimConcertWithin(executor, params.sessionId)`, in the same transaction, so two draws of one concert conflict. Concurrent test: "keeps the draw of one member when two draw at the same moment", concert-registration-draw.service.test.ts:218; `toEqual([200, 409])` :228. Unchanged since its review, which saw it red without the claim | PASS |
| E02 | A removal during a draw | Can one undo the other | "keeps every other winner when a sign-up is removed while the draw is being written, and draws nobody in its place", same file; `toEqual([200, 204])` :275 | PASS |
| E03 | The full screen and `c4a4b2bd5` | Any write or kept state on the server | None. Both change files under `site/` only, and add no module-level `let`, `Map` or `Set` | PASS |

## Blocking findings

- A06 — a tap that turns nothing makes the stage forget the chosen view, so full screen or a turned phone no longer frames it again.
- A10 — when the first item on a channel cannot be saved, the sheet loses what was typed and says nothing. A refused delete of the only item on a channel is not told either.
- D14 — no test holds that the object chosen is kept when the full screen closes.

## Non-blocking findings

- D15 — no test holds that a stage that cannot be drawn shows no expand icon on the page.
- D16 — no test holds that the message of a lost draw shows before the list is read again.

## Notes

- Talos has code no review read: `5079a6c82` came after the last Talos report, whose `Reviewed:` line is `a8cc25e89`. Does it get a review of its own? The last Skull King report covers the last Skull King code commit, `1b6f52d11`. Neither app's tests were run here.
- After a 409, the page now says "Here are the winners" before the list is read again. Is it acceptable that, if that read stalls, the whole list stays on screen with no winner tagged? It follows from reading the code and was not measured.
- A10 also acts when the save succeeds slowly: by reading, the sheet turns empty, with "Ajouter" enabled, until the server answers. The fix of A10 covers it.
- No browser was used. The probes ran in jsdom.

## Verdict: FAIL
