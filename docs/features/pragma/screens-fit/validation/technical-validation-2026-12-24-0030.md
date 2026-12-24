# Technical validation — Every pragma screen fits

- Spec: [`../spec/spec.md`](../spec/spec.md), and [`../../giveaway-winners/spec/spec.md`](../../giveaway-winners/spec/spec.md) for the removal of an entrant
- Plan: none
- Branch: claude/serene-ptolemy-trx06m
- Base: 9a413a278125f5e2d8f33c1dbddb5f7bc4e7a4ae
- Run at: 2026-12-24T00:20:44Z
- Round: 2
- Reviewed: c039cf1e8230c1fdd65048f2e3e6521ee55805de
- Touched workspaces: @borso-app/pragma (reviewed here). The merge of main and the other apps in the range were not reviewed

Scope. The Pragma part of `9a413a278..c039cf1e8`: commits `8c19dcf09` and `c039cf1e8`. The merge between them changes no file of `apps/pragma`.

1 use case routed to /visual-validation; out of scope for this report. It is the accepted cut of the model line in the "Relié à" list.

Paths are relative to `apps/pragma/site/src/`. `sign-ups test` is `components/organisms/ConcertRegistrationsCard.test.tsx`. The browser probe bundled the real `second-touch.adapter.ts` with the installed OrbitControls and a canvas moved to another parent on leaving, in Chrome. It is not the whole app. All probes were throwaway.

## Round-1 findings

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A08, a removal that fails after another write says nothing | `8c19dcf09`, components/organisms/ConcertRegistrationsCard.tsx:123, 192, 227: `const isWriting = draw.isPending \|\| remove.isPending;` disables the draw and every removal. Neither measured case can start any more. A smaller case is left, A03 | PASS |
| R02 | A09, a second removal cancels the new read | `8c19dcf09`, lib/queries/concert-registrations.queries.ts:243: `onSuccess` starts a new read after `cancelQueries` | PASS |
| R03 | D11, no test of a write that follows a lost answer | "waits for the answer to a removal before it takes another one or a draw", sign-ups test:395, `expect(drawButton.hasAttribute('disabled')).toBe(true)`; "reads the list again after a removal, so an earlier one whose answer was lost shows", :409, `expect(listedEmails()).toEqual(['zoe@example.com'])` | PASS |
| R04 | A10, the table of texts | `8c19dcf09`: both rows of the spec now equal i18n/fr.json:733-734 | PASS |
| R05 | Note: the save of a closed gear sheet closes the one opened since | `8c19dcf09`, routes/sessions/SessionGearPage.tsx:91: `setOpenedSheet((current) => (current === openedSheet ? null : current))`; test SessionGearPage.test.tsx:513, `expect(typing.isConnected).toBe(true)` | PASS |

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 49 | "For half a second after leaving, no touch reaches the page behind." | lib/second-touch.adapter.ts:19 | `setTimeout(() => absorption.abort(), SECOND_TOUCH_MILLISECONDS);` ends the filter in the middle of a touch. A touch that starts inside the half second and ends after it has its `pointerdown` swallowed and its `click` delivered. Measured in Chrome with real touch events: a touch about 430 ms after leaving, held 120 ms, clicks the button behind at 559 ms. About 450 ms held 100 clicks at 561, and 480 held 60 at 551. On the Gear page in portrait that button is the back link to the concert (visual row D61). Touches at 200 and 400 ms, held 60, are stopped. Introduced: this branch. Fix size: one file. Drop the click of any touch whose `pointerdown` was dropped | FAIL (blocking) |
| A02 | 49 | "A stage turned by hand stays as it was left." | lib/second-touch.adapter.ts:4, 9-10 | `pointerup` is swallowed even when its `pointerdown` came before leaving. OrbitControls ends a drag on a `pointerup` heard on the document, so it never ends. Failing case, on a computer: drag the stage in full screen, press Escape with the button held, release within half a second. Then move the mouse with no button held: the stage keeps turning. Measured in Chrome, camera from (-2.034, 1, 4.568) to (-1.415, 4.83, -0.817). Without `absorbSecondTouch` it does not move. Introduced: this branch. Fix size: same file. Let through the end of a touch that began before leaving | FAIL (blocking) |
| A03 | Winners 7 | "their buttons are disabled until the answer comes" | components/organisms/ConcertRegistrationsCard.tsx:123 | `remove.isPending` lives in the mounted tab. Failing case, measured with a probe: remove Léa, go to another tab and come back before the answer. Remove Max and the draw are enabled, and when Léa's removal then fails there is no alert. Non-blocking: the shared write scope still queues the writes, and the list shown is the server's. `useIsMutating` on the existing `mutationKey` would hold the buttons. Fix size: one file | FAIL (non-blocking) |
| A04 | 49 | Same sentence as A01, when leaving by the back gesture | routes/sessions/stage-full-screen.hook.ts:42-43 | `absorbSecondTouch()` is called from `goBackToPage` alone. The browser's own back does not pass there, so a touch 100 ms after it acts on the page. Read in the code, not run. Non-blocking: that gesture is no double touch. The spec could say "after leaving by a button or Escape" | FAIL (non-blocking) |
| A05 | 49 | "Two quick touches count as one [...] to leave" | routes/sessions/stage-full-screen.hook.ts:43, 55 | `leave: () => moveOnce(goBackToPage)` and `absorbSecondTouch();` before the page moves, for Quitter, the card and Escape alike | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <the 10 changed Pragma files>` | exit 0, nothing printed | PASS |
| B02 | Only `as const` and `as unknown`, no `any` | `grep -nP` on the same files | Matches are English words in test titles | PASS |
| B03 | Types | `pnpm --filter @borso-app/pragma run typecheck` | exit 0 | PASS |
| B04 | "a mutation whose full result the client already holds reconciles from the response rather than refetching" | read in full | `void queryClient.invalidateQueries({ queryKey: key });` at lib/queries/concert-registrations.queries.ts:243, on every successful removal; Introduced: this branch; Fix size: one file. The lint rule misses it because the write goes through `writeKeepingStaleness`. Only a read cut short needs a new one. Non-blocking: no stale read was seen, and `docs/dantotsus/optimistic-reorder-reverted-by-stale-dsql-read.md` contests the read lag the standard fears | FAIL (non-blocking) |
| B05 | A file carrying `// @FollowsBlueprint <id>` copies it | `scripts/blueprint.sh show ref-callback-browser-api` | `// @FollowsBlueprint ref-callback-browser-api` at lib/second-touch.adapter.ts:13. That blueprint is "for calling an imperative DOM method when React attaches a node". `absorbSecondTouch` takes no node and is called from an event; Introduced: this branch; Fix size: one line | FAIL (non-blocking) |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm run test:core src/lib/second-touch.adapter.test.ts SessionGearPage stage-full-screen.hook ConcertRegistrationsCard --reporter=verbose`, only the test files the diff touches, as the brief asks, so without coverage | 0, 5 files, 90 tests | PASS |
| C02 | @borso-app/pragma | e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/pragma | `scripts/mutate-changed.sh 9a413a278125f5e2d8f33c1dbddb5f7bc4e7a4ae apps/pragma/site/src` | 0, 2 files, 43 killed, 0 survived | PASS |
| C04 | @borso-app/pragma | `*.utils.ts` changed | none | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 49: a touch wholly inside the half second does not reach the page | "keeps a %s from the page during half a second", lib/second-touch.adapter.test.ts:34, `expect(heard).not.toHaveBeenCalled()`; and through the hook, "keeps a second touch from the page behind once it has left", routes/sessions/stage-full-screen.hook.test.tsx:99, `expect(isTouchLetThrough).toBe(false)` | PASS |
| D02 | 49: a touch that crosses either end of the half second | None found. Each test sends one event alone, never a press and its release on two sides of a limit. The tests of A01 and A02 close this row | FAIL (blocking) |
| D03 | Winners 7: a removal holds the other removals and the draw | sign-ups test:395, as in R03 | PASS |
| D04 | Winners 7: a draw holds the removals and a second draw | None found. With `draw.isPending` taken out of `isWriting`, the whole sign-ups test still passes. Non-blocking: the code is right today | FAIL (non-blocking) |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | The Pragma part of the diff | Any write path or state kept on the server | None. The diff's Pragma files are all under `site/src`, and no added line is a module-level `let`, `Map` or `Set` | PASS |

## Blocking findings

- A01 — a second touch that starts before 500 ms and ends after still clicks the page behind.
- A02 — Escape during a drag of the stage leaves it turning with the mouse, no button held.
- D02 — no test sends a touch that crosses the start or the end of the half second.

One change closes the three: follow each touch from its press. Drop the whole touch when it was pressed inside the half second, and let it end when it was pressed before.

## Non-blocking findings

- A03 — leaving the sign-ups tab and coming back enables the buttons while a removal still waits.
- A04 — the back gesture does not start the half second.
- D04 — no test holds the removals while a draw waits.
- B04 — every successful removal reads the list again, which the data-fetching standard refuses.
- B05 — the blueprint marker of the new adapter names a pattern it does not follow.

## Notes

- `SessionGearPage.full-screen.test.tsx` replaces `absorbSecondTouch` with an empty function, so the filter is proved through the hook alone and never on the whole page.
- A click with `detail` 0 passes, which keeps Enter and Space working. Read in the code: it was not checked on a phone with a screen reader.

## Verdict: FAIL
