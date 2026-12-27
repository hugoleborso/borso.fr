# Technical validation — A crowded Archipel table never draws two parts over each other

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1)
- Branch: claude/lessons-from-pr-616
- Base: 03219f45136c1a83944637fa40733a9efcc02352
- Run at: 2026-12-27T12:00:20Z
- Round: 1
- Reviewed: 35815bac22246ccd2eb9d1f4ddc7e0c9863ca363
- Touched workspaces: @borso-app/archipel (browser tests only)

This is a round 1 on the revision made since the round 2 of 11:33, so it reads `git diff 03219f45136c1a83944637fa40733a9efcc02352..HEAD` only. That diff touches behaviour 4 alone. The other rows stand in `technical-validation-2026-12-27-1114.md` and `technical-validation-2026-12-27-1133.md`. 0 use cases routed to /visual-validation; out of scope for this report. Probes and red runs ran in this worktree. The probe file was deleted, `tokens.css` was restored, and `git status --short` printed nothing after them.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 4 | A part wholly outside the window is named, on a table that does not scroll (R01 of 11:33) | apps/archipel/browser/contacts.test-utils.ts:144, :193 | `.filter(({ whole }) => isSeen(whole))`, then `isOut(whole, screen)`. Probe on `startMain('cities', 0)` at 320 x 568 and 375 x 553: seat 0 moved -400 px or 1400 px across, or 30 or 200 px up, and the hand or the strip moved out → each "leaves the window" | PASS |
| A02 | 4 | A name its tile hides whole is named (R02 of 11:33) | apps/archipel/browser/contacts.test-utils.ts:195 | `parts.filter(hasLeft)`. Probe on `startCounteredOffer('cities', 6)` with the names 100 px up, at 320, 375, 667 and 1280 px → six "data-answer-name … leaves its surface" | PASS |
| A03 | 4 | A label kept for screen readers is left out, and nothing else | apps/archipel/browser/contacts.test-utils.ts:116 | `listHolders(element).every(({ clientWidth }) => clientWidth !== labelWidth)`. Probe on the cities table: the one element 1 px wide is « Construire » at 320 px (`@max-[21rem]:sr-only`), and there is none at 375, 667 and 1280 px | PASS |
| A04 | 4, with the 667 x 375 of behaviour 1 | *Every* state a test opens fails when two parts are less than a pixel apart, or when a part leaves the window | apps/archipel/browser/contacts.test-utils.ts:74, :140, :145 | At 667 x 375 the table scrolls (375 of 540 px), and each part is cut to what `<main>` shows. **Contact:** `const seen = parts.filter(({ box }) => isSeen(box))` drops what is under the fold, where the action row (426 to 474) and the hand (476 to 532) are. Failing case: `startCrossedRush('cities')` at 667 x 375 with `[data-testid="rush-offer"] { translate: 0 20px }`. The received offer ends at 436 and covers the top 10 px of « Construire » and of the main button, which start at 426 → `listContacts` returns `[]`. The same page scrolled down returns five contacts, "rush-offer touches build-button" first. **Window:** `cutToReach` cuts to `top` of a scrolled holder, though no scroll reaches above it. Failing case: `startMain('cities', 0)` at 667 x 375 with seat 0 moved 30 or 200 px up → `[]`, expected "data-seat leaves the window". R01 of 11:33 named this window and the 200 px case | FAIL (blocking) |
| A05 | 4 | The check that replaces `scrollWidth > clientWidth` still refuses a cut action of a draft | apps/archipel/browser/board-parts.test-utils.ts:71 | `await waitUntilApart(table.page);`. Probe: the last button held to 60 px, at 320, 375, 667 and 1280 px → "trade-actions button «Proposer» leaves its surface" | PASS |
| A06 | Dismissed in `35815bac2`: "At 320 x 568 the table may scroll, as the operator set on 2026-12-25" | The reason is true | docs/standards/05-frontend-architecture.md:57, :66 | "(operator, 2026-12-25)", and "320 x 568 \| the smallest phone \| every part can be reached, and the page may scroll" | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist | the diff since the base of this round | It changes no source file under `apps/` or `infra/`, no `VOCABULARY.md` and no `INVARIANTS.md`. Only browser tests, their helpers and documents | PASS |
| B02 | Type assertions limited to `as const` and `as unknown`, no `any` | `grep -nw any` on the three changed test files, and a read of the diff | No `any`, no assertion added | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/archipel, core | `scripts/pre-push-passed.sh 03219f45136c1a83944637fa40733a9efcc02352` printed `typecheck-archipel knip architecture-externals oxlint tests-archipel commitlint` | 0 | PASS |
| C02 | @borso-app/archipel, e2e | not run: no api/ or domain/ file changed | n/a | PASS |
| C03 | @borso-app/archipel, browser | `pnpm run test:browser contacts crowded-table seat-row board-size table-content short-table --reporter=verbose`: 20 files, 243 tests, `contacts.browser.test.ts` among them | 0 | PASS |
| C04 | @borso-app/archipel, scripts | Each `*.utils.ts` under `apps/archipel` and `scripts` has a sibling `*.utils.test.ts` | 0 | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 4: a part wholly outside the window is named (D04 of 11:33) | `'names $defect, and nothing before'` with `'a seat that is nowhere in the window'`, `named: /^data-seat leaves the window$/` at apps/archipel/browser/contacts.browser.test.ts:25; `toContainEqual(expect.stringMatching(named))` at :53 | PASS |
| D02 | 4: a name its tile hides whole is named | The same test with `'a name its tile hides whole'`, `named: /^data-answer-name .* leaves its surface$/` at contacts.browser.test.ts:31 | PASS |
| D03 | 4: two parts in contact on a window whose table scrolls fail a test | None. `contacts.browser.test.ts` opens 375 x 553 only (:7). Red run with the 20 px of A04 in the site under `@media (max-height: 400px)`: `crowded-table` (the three files), `short-table`, `scrolled-phone`, `board-size.sideways-phone` and `seat-row.sideways-phone` all pass, 65 tests, with the received offer over the buttons. These are the files that open the table at 667 x 375 | FAIL (blocking) |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep state? | `git diff 03219f45136c1a83944637fa40733a9efcc02352..HEAD` holds no service, repository, controller, `api/` or `domain/` file | PASS |

## Blocking findings

- A04 — at 667 x 375, a contact under the fold and a part above the top of the table are not reported.
- D03 — a received rush offer drawn over the action buttons of a sideways phone passes every browser test that opens that window.

## Non-blocking findings

- none

## Notes

- A04 and D03 share one cause, the cut of each part to the part of `<main>` on the screen. Today's table has no such contact in the three states probed: `startMain('cities', 0)`, `startCrossedRush('cities')` and `startCounteredOffer('cities', 6)` return `[]` at 667 x 375 both at the top and scrolled to the end.
- Other tests refuse part of A04. With seat 0 moved 30 or 200 px up on the sideways phone, `seat-row.sideways-phone` and `scrolled-phone` fail while `crowded-table` passes. With the hand 20 px up, over the action row, `board-size.sideways-phone` fails because a press on a card scrolls the page, and `scrolled-phone` fails too. Nothing refuses the rush offer of D03.
- At 320 x 568 the check has the same blind spot as soon as the table scrolls. It does not scroll in the cities state probed (568 of 568 px).
- Question: `WIDTH_OF_A_LABEL_FOR_SCREEN_READERS` recognises a label by a width of 1 px. A visible name squeezed to exactly 1 px would be left out too. No such state was found. Is a width the mark to keep, or the `clip-path` that `sr-only` sets?
- Question, open since 11:33: the check reads the scroll of `<main>` and not of the document. No state was found where only the document scrolls.

## Verdict: FAIL
