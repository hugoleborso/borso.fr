# Technical validation — A crowded Archipel table never draws two parts over each other

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1)
- Branch: claude/lessons-from-pr-616
- Base: 7b00ef8f7c096d8473af9f6679101a285896ee50
- Run at: 2026-12-27T11:21:00Z
- Round: 1
- Reviewed: fb24e1ebbeeb951de46a919fd5b6fcb5384eacb0
- Touched workspaces: @borso-app/archipel, repository tooling (`scripts/`, `.husky/`, `.claude/`)

The spec is in the short form, so categories A and D are built from its *Behaviours*. 1 claim routed to /visual-validation (that the tray looks as before elsewhere); out of scope for this report. Probes ran in this worktree and were removed; the one site file changed for a red run was restored.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 1 | No part of the own offer is under the received one, on six sizes and three kinds of names | apps/archipel/site/src/components/organisms/TradeTray.tsx:117 | `cramped:gap-x-2 cramped:gap-y-0.5`. Probe of `startCrossedRush('cities')` on the 18 combinations: no contact in any. The tightest gaps are 1.2 px (375 x 553, 24 W: tray ends at 371.8, offer starts at 373) and 4.9 px (320 x 568, 24 W) | PASS |
| A02 | 2 | The sent tray gets tighter only when its room is under 324 px high | apps/archipel/site/src/styles/tokens.css:372 | `@container (height < 20.25rem)` inside `@media (height < 41.6875rem)`. Every added class carries `cramped:`. Probe: labels at 12 px in rooms of 206 to 316 px, at 14 px in rooms of 368 and 476 px. The tray of a received classic offer keeps 14 px on the six sizes | PASS |
| A03 | 2 | « Tu donnes » and « Tu reçois » stay | apps/archipel/site/src/components/organisms/TradeTray.tsx:49 | `'cramped:w-auto cramped:text-xs': !isDraft`. Probe read both labels on the 18 combinations | PASS |
| A04 | 3 | Each answer that can be concluded keeps 44 px at 375 px | apps/archipel/site/src/components/molecules/OfferAnswerButton.tsx:62 | `narrow:cramped:min-h-5.5 narrow:cramped:py-px`: the tighter answers apply under 360 px only | PASS |
| A05 | 4 | A drawn state fails when two parts are less than a pixel apart | apps/archipel/browser/browser-table.test-utils.ts:159 | `await waitUntilStill(page); expect(await listContacts(page)).toEqual([]);`, called at opening, in `show` (so `play`) and in `close` | PASS |
| A06 | 4 | A drawn state fails when a part leaves the window | apps/archipel/browser/contacts.test-utils.ts:66, :124, :167 | `clip(isCut ? share(box, holder.getBoundingClientRect()) : box, holder.parentElement)` cuts each box to every ancestor that hides overflow. The game's `<main class="… game-surface fixed inset-0 …">` is one and is exactly the window, so `isOut(box, screen)` can never be true for a part of the table. Failing case, base/cities table at 320 x 568: hand moved 30 px left (box from -26) → `listContacts` returns `[]`, expected "leaves the window". Same `[]` for the hand 30 px down (box to 590 of 568), the action row 40 px right (to 356 of 320), seat 0 30 px left (from -22), and the build sheet 30 px left or 40 px down | FAIL (blocking) |
| A07 | 4 | A drawn state fails when a part leaves the surface it is painted on | apps/archipel/browser/contacts.test-utils.ts:124, :156 | Same cut, one level down. An answer hides its overflow, so its name is cut to the tile before it is compared with its band. Failing case, `startCounteredOffer('cities', 6)` at 375 x 553 with the answer names moved up 8 px: three names start 5 px above their band and are cut → `listContacts` returns `[]`. The removed `isCut: nameStart < band.top` of `measureAnswers` refused this state | FAIL (blocking) |
| A08 | 4 | *Every* state a browser test draws is checked | apps/archipel/browser/board-size.test-utils.ts:119, short-table.browser.test.ts:52 | The check runs at opening, `show` and `close` only. A state reached by a press or a resize and left before `close` is not read: the confirmation bar (`measureOnce(table, '[data-testid=confirm-bar]')`, then dismissed), and the six own offers at 390 x 650, the middle size of a loop of three. Failing case: a confirmation bar that touches the hand passes every browser test. The offers were measured there before by `measureActionGap`, `isShaved` and `isCut`. Probe: those offers have no contact today | FAIL (non-blocking) |
| A09 | 5 | Prints the gates of all the pushes between base and HEAD; a later document changes nothing; nothing when a push is missing | scripts/pre-push-passed.sh:34 | `is_same_code "$head" "$reached" \|\| continue` … `reached="$from"`. On this branch it printed seven gates across the documents-only commits before the push | PASS |
| A10 | 5 | The same, on a branch that merged `main` between two pushes | scripts/pre-push-passed.sh:38 | Replayed in a throwaway repository: push M1→F1 recorded, `main` at M2 merged, push F1→merge recorded. `pre-push-passed.sh M2`, M2 being `git merge-base origin/main HEAD` and so the base of a first review, prints nothing and exits 1 with no push missing. The tests are run again, which is safe but is the waste this change removes | FAIL (non-blocking) |
| A11 | 6 | An idle `agent-browser` session closes after ten minutes | .claude/settings.json:7 | `"AGENT_BROWSER_IDLE_TIMEOUT_MS": "600000"`. The session's environment holds 600000, and with 5000 a session was gone from `session list` 12 s later | PASS |
| A12 | 7 | The pipeline commits the validator's friction with its report | .claude/workflows/feature-pipeline.js:449 | "Copy each file `git status --porcelain -- docs/kaizen` prints in the validator's worktree to the same path in yours, and commit it with the report." | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist, on `TradeTray.tsx` and `OfferAnswerButton.tsx` | read in full, against `organism-presentational` and `molecule-presentational` | No finding: no text added, no effect, no new prop, variants through `clsx` on one boolean | PASS |
| B02 | Type assertions limited to `as const` and `as unknown`, no `any` | `grep -nw` on the changed browser helpers and `TradeTray.tsx` | Only `as const` | PASS |
| B03 | A document stays true to the script it describes | read | `.claude/agents/technical-validator.md:91` still says "each gate pre-push passed on this very commit over this very range". The script now prints the gates of several pushes over several commits. Introduced: this branch; Fix size: one line | FAIL (non-blocking) |
| B04 | `// @FollowsBlueprint <id>` claims to copy the blueprint | `scripts/blueprint.sh show test-fixtures-object-mother` | `apps/archipel/browser/contacts.test-utils.ts:16` marks `listContacts`, which measures a page, with the blueprint "building a complete valid domain object in one call". Introduced: this branch; Fix size: one line | FAIL (non-blocking) |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/archipel, core | `scripts/pre-push-passed.sh 7b00ef8f7c096d8473af9f6679101a285896ee50` printed `typecheck-archipel knip architecture-externals oxlint tests-archipel commitlint tooling` | 0 | PASS |
| C02 | @borso-app/archipel, e2e | not run: no api/ or domain/ file changed | n/a | PASS |
| C03 | @borso-app/archipel, browser | `pnpm run test:browser crowded-table short-table --reporter=verbose`: 7 files, 32 tests, the six `crowded-table.*` files among them | 0 | PASS |
| C04 | tooling | `tooling` printed by C01. Also run, because no import reaches the workflow: `pnpm exec vitest run scripts/feature-pipeline-workflow.test.ts scripts/pre-push-passed.test.ts scripts/pre-push-range.test.ts --reporter=verbose`, 3 files, 45 tests | 0 | PASS |
| C05 | both | Each `*.utils.ts` under `apps/archipel` and `scripts` has a sibling `*.utils.test.ts` | 0 | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 1: own offer clear of the received one, on six sizes, with 24 W | `'keeps every part apart when each player is called %s'` at apps/archipel/browser/crowded-table.test-utils.ts:72, with `startCrossedRush('cities')` in `MOMENTS`; `expect(await listContacts(page)).toEqual([])` at browser-table.test-utils.ts:162 | PASS |
| D02 | 1: the same with short names and names of 24 characters | **structural:** a name enters the tray only through `data-answer-name` (OfferAnswerButton.tsx:56), and the W names give the tallest tray in each of the six sizes of the probe. Short names are also drawn at 375 x 667 and 375 x 540 by `'covers no button with an own offer and its answers, in $game'` (short-table.browser.test.ts:48) | PASS |
| D03 | 2: the two labels stay | `expect(listRowNames()).toEqual([translate('trade.give'), translate('trade.receive')])` at apps/archipel/site/src/components/organisms/TradeTray.test.tsx:102 | PASS |
| D04 | 2: elsewhere it looks as before | (appearance) | routed to /visual-validation |
| D05 | 3: 44 px at 375 px | `'covers no button with an own offer and its answers, in $game'`: `expect(Math.min(...conclusions.flatMap(([, size]) => size))).toBeGreaterThanOrEqual(SMALLEST_TAP)` at short-table.browser.test.ts:66 | PASS |
| D06 | 4: two parts in contact fail a test | `expect(await listContacts(page)).toEqual([])` at browser-table.test-utils.ts:162. Seen failing: strip moved 30 px up → 21 contacts | PASS |
| D07 | 4: a part that leaves the window fails its test | No test holds it. Red run: with `button[data-seat] { translate: -30px 0 }` in the site, `crowded-table` passes on its five phone sizes, and every `seat-row`, `board-size.smallest-phone`, `board-size.short-phone` and `table-content.phone` test passes, while each first seat is cut by the window. Only `crowded-table.laptop` and `short-table` fail, the latter through `measureFit`. The branch removed the assertions that refused it: `isInside: frame.left >= 0 && frame.right <= innerWidth` in `measureSeats`, `bottom > innerHeight` in `listSpills`, and the four sides of the build panel in `board-size.test-utils.ts` | FAIL (blocking) |
| D08 | 5: several pushes, a document after them, a missing push | `'follows several pushes back to the base, and stops where one is missing'` and `'ignores a document committed after the push'` in scripts/pre-push-passed.test.ts: `expect(ask(base)).toEqual(PASSED)`, then `expect(ask(base)).toEqual(NOTHING_PASSED)` | PASS |
| D09 | 6: an idle session closes | **structural:** the value at .claude/settings.json:7, read by the installed `agent-browser` (A11) | PASS |
| D10 | 7: the friction is committed with the report | (none found). `scripts/feature-pipeline-workflow.test.ts` reads the prompts and stays green without the sentence at feature-pipeline.js:449 | FAIL (non-blocking) |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep state? | `git diff --name-only origin/main...HEAD -- '*.service.ts' '*.repository.ts' '*.controller.ts' 'apps/*/api' 'apps/*/domain'` prints nothing | PASS |

## Blocking findings

- A06 — "leaves the window" can never be reported on the game table: each box is first cut to the `<main>` that fills the window.
- A07 — a name cut by its own tile is not reported, because it is cut to the tile before it is compared with its surface.
- D07 — seats 30 px outside a phone pass the crowded table, seat row, board size and phone content tests, and the assertions that refused them were removed.

## Non-blocking findings

- A08 — states left before `close` (the confirmation bar, the own offers at 390 x 650) are not checked.
- A10 — on a branch that merged `main` between two pushes, the base of a first review gets no gate.
- B03 — `technical-validator.md:91` describes the record as one commit and one range.
- B04 — `listContacts` carries a blueprint marker it does not follow.
- D10 — no test holds the sentence that brings the friction log back.

## Notes

- A06, A07 and D07 share one cause, the cut in `clip`. `listContacts` has no test of its own that puts a defect in a page and expects it named, which is why neither half was seen to be blind. The proof in the dantotsu covers contacts and the face that leaves its seat, not the window.
- Question: after a push that merges `main`, should `tests-archipel` still be printed? In the replay of A10, asking from the commit before the first push prints `knip commitlint tests-archipel`, though the merged code was gated by `knip commitlint` only. This follows behaviour 5 as written, and CI runs the suite on the merge. The header's "the pushes since <base> cover it together" does not hold there.
- Question: `DRAWN_OVER` lets any `[data-card] *` lie on any other `[data-card] *`, and the same for faces, without asking that both be in one card or one seat. Is that wider than intended? No state was found where it hides a contact, since the panels around the cards are compared too.

## Verdict: FAIL
