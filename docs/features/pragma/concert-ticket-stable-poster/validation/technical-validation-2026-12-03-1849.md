# Technical validation — The concert ticket keeps one size while a phone scrolls

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: [`../plan/plan.md`](../plan/plan.md) (absent)
- Branch: claude/sharp-faraday-kizueb
- Base: 2a596c7a88c42f870b6e19d9711e3e01ff0439f3
- Run at: 2026-12-03T18:50:50Z
- Round: 1
- Reviewed: 7d9de5eb902af0a631fd345c08ae69ac24dccb9a
- Touched workspaces: @borso-app/pragma

The spec is in the short form. This diff adds its section *The hour fits the date band* (bullets 5 to 7) and changes `ConcertTicket.tsx`, `tokens.css` and `ConcertsLandingPage.test.tsx`. Bullets 1 to 4 landed in `8f8e42a0c` and `2a596c7a8`, at or below the base, and were validated in `technical-validation-2026-12-03-1840.md` and `-1850.md`. They get rows here only to confirm they still hold at HEAD, because this diff edits `ConcertTicket.tsx` lines 63 and 69 and not the cap at lines 53 and 54. HEAD stayed at the reviewed SHA through the review, so tests and probes ran in the working tree. No merge commit sits above the base. The *Out of scope* bullets are deferrals and get no rows.

Measurements below were taken with `agent-browser` on `scripts/dev-server.sh start pragma` (http://localhost:5174/). `GET /api/concert-registrations/upcoming` was routed to a body with a 600 × 1200 SVG `data:` poster and a prize. The seeded hour renders "7:39 PM". A second body moved the date to `2027-09-01T10:30:00.000Z`, which renders "1 September Wednesday 12:30 PM". The visual report `visual-validation-2026-12-03-1840.md` predates bullets 5 to 7.

6 use cases routed to /visual-validation; out of scope for this report.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A00 | Plan | plan absent; files taken from the diff | — | No file under `docs/features/pragma/concert-ticket-stable-poster/plan/` | UNVERIFIABLE (non-blocking) |
| A01 | Bullet 1 | "Below 768 px, the poster's height cap uses the small viewport height (`svh`)" | apps/pragma/site/src/components/organisms/ConcertTicket.tsx:53-54 | `withPrize: 'max-md:max-h-[calc(100svh-365px-max(28px,env(safe-area-inset-bottom)))]',` / `withoutPrize: 'max-md:max-h-[calc(100svh-275px-…)]'`. Landed below the base, unchanged by this diff | PASS |
| A02 | Bullet 2 | "The cap keeps its offsets (365 px with a prize, 275 px without) and the safe-area term" | ConcertTicket.tsx:53-54 | Same lines, `-365px-` / `-275px-` and `max(28px,env(safe-area-inset-bottom))` | PASS |
| A03 | Bullet 3 | "From 768 px nothing changes. The cap is `max-md:` only." | ConcertTicket.tsx:53-54 | Both caps open with `max-md:max-h-[…]` | PASS |
| A04 | Bullet 4 | "At 375 px wide the page does not scroll sideways" | ConcertTicket.tsx:63 | Measured at 375 × 812 with a poster and a prize: `scrollWidth` 375 in English and in French | PASS |
| A05 | Bullet 5 | "the poster layout's hour scales with the screen width, from 21 px up to its 34 px size … It reaches 34 px at 430 px wide" | apps/pragma/site/src/styles/tokens.css:129, ConcertTicket.tsx:69 | `--text-ticket-hour-fluid: clamp(21px, calc((100vw - 283px) / 4), 34px);` and `hour: 'ml-auto gap-2 text-ticket-hour max-md:text-ticket-hour-fluid md:ml-0 …'`. Measured font size: 21px at 320 and 360, 23px at 375, 29.75px at 402, 34px at 419, 425, 430 and 767, 44px at 1024 | PASS |
| A06 | Bullet 5 | "'7:39 PM' in English ends inside the ticket from 375 px up" | tokens.css:129 | Measured hour right edge against the ticket `<article>` right edge: 339 < 359 at 375, 366 < 386 at 402, 383 < 403 at 419, 394 < 414 at 430. Before this diff the visual report measured 381.6 at 375 | PASS |
| A07 | Bullet 6 | "If a longer date and hour still do not fit … the hour moves to a second line of the band instead of leaving the ticket" | ConcertTicket.tsx:63 | `'flex flex-wrap items-center gap-x-3.5 gap-y-1 bg-stage-bg …'`. Measured at 320 and 360 wide: the hour's top is 556 against 505 on one line, and its right edge is 284 < 304 (article) at 320. With "1 September Wednesday" + "12:30 PM" the band still fits one line from 375 up, so the wrap was driven only below 375 | PASS |
| A08 | Bullet 7 | "The French hour, such as '19 h 39', follows the same size on a phone" | ConcertTicket.tsx:69 | The hour class has no locale branch. Measured in `fr` with "12 h 30": 21px at 320, 23px at 375, 29.75px at 402, 34px at 430, the right edge inside the article each time | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware apps/pragma/site/src/components/organisms/ConcertTicket.tsx apps/pragma/site/src/routes/concerts/ConcertsLandingPage.test.tsx` | exit 0, no output | PASS |
| B02 | No abbreviations / 1-letter locals, names carry intent | read the diff | New names: token `text-ticket-hour-fluid`, test local `hour`. None abbreviated | PASS |
| B03 | Magic numbers are named constants | read tokens.css:129 | `--text-ticket-hour-fluid: clamp(21px, calc((100vw - 283px) / 4), 34px);`. The token is named, but `283px` and `/ 4` carry no comment saying they make the size 21px at 367 px wide and 34px at 419 px wide. The spec says 34px is reached "at 430 px wide", and the formula reaches it at 419 (measured), a gap the unexplained constants let through. Introduced: this branch; Fix size: one line | FAIL (non-blocking) |
| B04 | No `any`, assertions only `as const` / `as unknown` | `grep -nP '\bany\b\|\bas (?!const\|unknown)'` on the changed TS files | Only prose inside `it(…)` names at ConcertsLandingPage.test.tsx:104, 120, 234 | PASS |
| B05 | `noUncheckedIndexedAccess` honoured | read the diff | No array access added. The test reads `hour.parentElement?.className` with optional chaining | PASS |
| B06 | `useEffect` is a smell | `grep -nE '\buseEffect\('` on ConcertTicket.tsx | none found | PASS |
| B07 | Standards 05: "every screen holds together at 375 pixels" | agent-browser at 375 × 812, en and fr, poster and prize | `scrollWidth` 375, hour right edge 339 < ticket 359 | PASS |
| B08 | Standards 08: "a set of more than two visual variants goes through `cva` or a lookup record" | read ConcertTicket.tsx:60-70 | The band and hour classes stay inside the `LOOK_BY_LAYOUT` record (`poster: { band: …, hour: … }`) | PASS |
| B09 | Standards 10: "a test name states the behaviour and the condition" | read ConcertsLandingPage.test.tsx:157 | `it('shrinks the poster layout hour with a narrow phone and lets it wrap under the date rather than leave the ticket', …)` | PASS |
| B10 | Standards 01: comments document what the code cannot say | read the diff | No comment added | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma exec vitest run --project core --changed $(git rev-parse 2a596c7a8…) --coverage --reporter=verbose` | 0. 3 files (`site/src/App.test.tsx`, `site/src/lib/design-tokens.utils.test.ts`, `site/src/routes/concerts/ConcertsLandingPage.test.tsx`), 42 tests passed, including "shrinks the poster layout hour with a narrow phone …" | PASS |
| C02 | @borso-app/pragma | e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/pragma | `scripts/mutate-changed.sh` | not run: no `.core`, `.utils` or `.adapter` file or test changed | PASS |
| C04 | @borso-app/pragma | every `*.utils.ts` has a sibling `*.utils.test.ts` | loop over `git ls-files 'apps/pragma/**/*.utils.ts'` printed no missing test | PASS |
| C05 | — | lockfile or catalog changed | `pnpm-lock.yaml` and `pnpm-workspace.yaml` absent from the diff | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Bullet 1: the cap uses `svh` below 768 px | `it('caps the poster on a phone to the screen the ticket and the button leave, tighter with a prize')` at apps/pragma/site/src/routes/concerts/ConcertsLandingPage.test.tsx:137, failing assertion `expect(cappedWithPrize).toContain('max-md:max-h-[calc(100svh-365px-max(28px,env(safe-area-inset-bottom)))]')` at :149-151 | PASS |
| D02 | Bullet 1: scrolling no longer resizes the poster | routed to /visual-validation | routed to /visual-validation |
| D03 | Bullet 2: offsets 365 / 275 px and the safe-area term | same test, :149-154, `expect(cappedWithoutPrize).toContain('max-md:max-h-[calc(100svh-275px-max(28px,env(safe-area-inset-bottom)))]')` at :152-154 | PASS |
| D04 | Bullet 2: same size with the toolbar expanded, no growth when collapsed | routed to /visual-validation | routed to /visual-validation |
| D05 | Bullet 3: the cap is `max-md:` only | same test, the asserted strings open with `max-md:` at :150 and :153 | PASS |
| D06 | Bullet 4: no sideways scroll at 375 px | routed to /visual-validation | routed to /visual-validation |
| D07 | Bullet 5: the hour scales with the width from 21 px to 34 px | routed to /visual-validation. The class wiring is asserted by `it('shrinks the poster layout hour …')` at ConcertsLandingPage.test.tsx:157, `expect(hour.className).toContain('max-md:text-ticket-hour-fluid')` at :162 | routed to /visual-validation |
| D08 | Bullet 5: "7:39 PM" ends inside the ticket from 375 px up | routed to /visual-validation | routed to /visual-validation |
| D09 | Bullet 6: a band that does not fit wraps the hour to a second line | routed to /visual-validation. The class wiring is asserted at ConcertsLandingPage.test.tsx:163, `expect(hour.parentElement?.className).toContain('flex-wrap')` | routed to /visual-validation |
| D10 | Bullet 7: the French hour follows the same size | **structural:** the hour's class comes from `LOOK_BY_LAYOUT.poster.hour` at ConcertTicket.tsx:69 with no locale input, and the test at :161 finds the hour with `/\d{1,2}(:\| h )\d{2}/`, which matches either locale's format before asserting the class at :162 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep state? | `git diff 2a596c7a8…HEAD -- apps/ \| grep -nE '^\+.*(insert\(\|update\(\|delete\(\|onConflict\|transaction\(\|new (Map\|Set)\|^\+let )'` printed nothing (exit 1). The diff changes only a class string, a CSS token and a test | PASS |

## Blocking findings

- none

## Non-blocking findings

- B03 — `tokens.css:129` encodes 34px-at-419px in `283px` and `/ 4` with no comment, while the spec says 34px is reached at 430px.

## Notes

- A00: the plan is absent, so the files come from the diff. Section *The hour fits the date band* was added to the spec on this branch with no plan to absorb it.
- A05 and B03: the spec says the hour "reaches 34 px at 430 px wide". It is 34px at 430 (measured), so the row passes as written. It is already 34px from 419 px (measured). Should the spec say 419, or should the slope end at 430?
- `ConcertTicket.tsx:69` keeps `text-ticket-hour` in the poster hour, but `max-md:text-ticket-hour-fluid` overrides it below 768 px and `md:text-ticket-hour-wide` from 768 px. Measured: no width rendered 34px from `text-ticket-hour` alone. No standards bullet covers a class that never applies. Should it be removed?
- `flex-wrap` on the band at ConcertTicket.tsx:63 also applies from 768 px, where the band is `md:flex-col`. At 1024 × 900 the computed `flex-wrap` is `wrap`, `row-gap` is 18px and the two children stack at left 537 (measured). A column with no height limit does not wrap, so nothing visible is expected to change. Only a before/after screenshot at 768 px and up would show it, so it belongs to /visual-validation.
- Bullets 5 to 7 postdate `visual-validation-2026-12-03-1840.md`. The routed rows D07 to D09 need a new /visual-validation run. The measurements in A05 to A08 come from this review's probe, not from that report.
- The "12:30 PM" case of bullet 6 fit on one line from 375 px wide in both locales (measured), so the second line was seen only at 320 and 360 px wide. Is there a real date and hour that wraps at 375 px or wider?

## Verdict: PASS_EXCEPT_UNVERIFIABLE
