# Technical validation — Friction inventory of PR #593

- Spec: [`../inventory.md`](../inventory.md), a kaizen sweep
- Plan: none, by design for a sweep
- Branch: claude/lessons-from-pr-593
- Base: 155d56bd353037d7353a1179cb8675b028fbf35d
- Run at: 2026-12-26T19:23:01Z
- Round: 2
- Reviewed: 53bd048f92e8f3fecf52b1134680c4c2769d6468
- Touched workspaces: @borso-app/pragma, @borso/shared, documents

This round reads the commits `e2f627f2a` and `53bd048f9`, made since `275be825a9dd4982802dda6aadaaab4ea77e612c`. The merge `2f9dffc67` brought PR #595 and had no conflict (`git show --remerge-diff` is empty), so its files are left out. The seed change in `53bd048f9` is new scope, so it gets rows in A, D and E. The other rows stand in [the 18:50 report](./technical-validation-2026-12-26-1850.md) and the four before it. 4 use cases routed to /visual-validation; out of scope for this report. No browser ran here. The layout rows are computed from the classes and from the boxes the 18:50 report measured.

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A02, a narrow poster pushed the hour outside the ticket on a sideways phone | `e2f627f2a` and `53bd048f9`, apps/pragma/site/src/components/organisms/ConcertTicket.tsx:86: `phone-landscape:ticket-stacked:w-max! phone-landscape:ticket-stacked:grid-cols-[auto_15rem]`. The date band has a 240 px column whatever the poster's width, so 204 px inside its padding. The widest hour of the 18:50 report, "11:58 PM", takes about 186 px (computed from its boxes). The poster is held to `calc(100vw-20rem)`, so a wide one leaves room for the column. The rules are in the built stylesheet. The pixels are the visual validator's | PASS |
| R02 | A03, the day left the first screen on a sideways phone, and nothing recorded it | `e2f627f2a`, ConcertTicket.tsx:72 to 75. The `max(300px,…)` floor is gone, and the poster is beside the band. Computed: the poster ends at the window's height less 104 px, and the button starts at the height less 84 px, below and above 768 px. The band needs about 126 px (28 of padding, 57 of day, 4 of gap, 37 of hour), so at 320 px of height it ends at 216 with the A4 poster, above the button at 236. Behaviour 3 of the poster's spec now says the side-by-side layout and the higher cap | PASS |

A06 of the 18:50 report was not blocking and no commit dismisses it, so it has no row.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 45 | "On a sideways phone the poster and the date sit side by side" | ConcertTicket.tsx:86 and 89 | `grid-cols-[auto_15rem]` on the ticket, `phone-landscape:col-auto!` on the band, `phone-landscape:col-span-full` on the other parts (line 56) and on the perforation (line 209) | PASS |
| A02 | Poster spec, behaviour 3 | "in a 15rem band" and "The cap there is 60 px higher" | ConcertTicket.tsx:72 | `calc(var(--screen-height)-140px-…)` against 200 px, and `md:` 172 px against 232 px | PASS |
| A03 | Poster spec, behaviour 5 | While the poster loads, its part is an A4 frame at the cap, sideways too | ConcertTicket.tsx:66 and 71 | `phone-landscape:ticket-stacked:h-(--sideways-poster-height)! phone-landscape:ticket-stacked:w-auto!` with `aspect-[auto_210/297]` | PASS |
| A04 | 47 | "the frame sets the stage's ink" | ConcertTicket.tsx:58 | `'flex overflow-hidden bg-stage-bg text-stage-ink …'`. The image's replacement text inherits it | PASS |
| A05 | 37, 46 | PR #595, `2999ec6e9`, is merged into this branch | `git merge-base --is-ancestor 2999ec6e9469036d02f5b631999db4a7717d5aba HEAD` | exit 0. The 266 px and 318 px of row 46 are the visual validator's | PASS |
| A06 | 05, its dantotsu | "`randomUUID` then draws again, and the columns go on counting" | packages/shared/persistence/database/local-schema.setup.ts:96 to 99 | `return await countInsteadOfDrawing(seed);`, with no reset of the defaults. Probed: a member inserted after the seed got `76344db9-2c20-451a-8089-8820bf25f2fd` at two starts | PASS |
| A07 | 05, its dantotsu | "so the rows a script adds keep their ids too" | docs/dantotsus/the-seed-that-renamed-every-row-at-each-start.md:49 | True only of a row whose id comes from the column default. Failing case: `insertBreak` with no `id`, as `POST /api/setlists/:id/breaks` allows, after two starts gave `358e8c05-33b3-411e-8409-92f3e4154cc5`, then `6be836a2-7fec-46c0-801a-3c7c94705e53`. `setlist-break.service.ts:62` draws it with `randomUUID()`. By reading, a copied gear list (`gear-items.service.ts:230`) and a new sign-in account (`credentials.repository.ts:98`) do the same. Non-blocking, because no product code or gate depends on the sentence. Introduced: this branch. Fix size: one line, naming the limit | FAIL (non-blocking) |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` over the five changed `.ts` and `.tsx` files | exit 0, no output. `oxfmt --check` passes too | PASS |
| B02 | No type assertion, no `any` | `grep -nwE 'any\|as [A-Za-z]+'` over the same files | Only `as const`, an import alias, SQL aliases and test names | PASS |
| B03 | Types and build | `pnpm --filter @borso-app/pragma run typecheck`, then `run build` | exit 0 for both | PASS |
| B04 | Document gates | moments, negative claims, knowledge triggers, coupled lists, English, media, dated records, ADR numbers, spec records, doc links, dantotsu front matter, Tailwind classes, `scripts/kaizen.sh balance` | all exit 0. Balance: added 231, removed 231 | PASS |
| B05 | Standards checklist | `ConcertTicket.tsx` and `local-schema.setup.ts` read in full against the `reviewer` bullets | No finding. The new sizes stand on `--screen-height`, which is `100svh` less the notice (tokens.css:287), as 08-styling asks | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed 275be825a9dd4982802dda6aadaaab4ea77e612c --coverage --reporter=verbose` | 0 (152 files, 1497 tests, among them `ConcertTicket.test.tsx` and `ConcertsLandingPage.test.tsx`; coverage 100%). The merge makes the selection wider than the fix | PASS |
| C02 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:e2e --changed 275be825a9dd4982802dda6aadaaab4ea77e612c --reporter=verbose` | 0 (1 file, 1 test, `test/stable-seed.test.ts`) | PASS |
| C03 | talos, mois-des-darons | `tsx test/dev-database.setup.ts`, twice each on the local Postgres, because both call the changed helper | 0 four times. The ids of the two starts were not compared here | PASS |

Every `*.utils.ts` of pragma and of `packages/shared` has a sibling test.

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | The poster and the date are side by side on a sideways phone | `it('loads the poster from the host of the API, beside the date on a sideways phone')` at ConcertTicket.test.tsx:15, line 36: `toContain('phone-landscape:ticket-stacked:grid-cols-[auto_15rem]')` | PASS |
| D02 | The cap on a phone held upright is back, loading and loaded | `it('keeps an A4 frame while the poster loads, then sizes the poster part to the poster')` at ConcertsLandingPage.test.tsx:162, lines 170, 173, 182 and 185, each on the class without the 300 px floor | PASS |
| D03 | The seed gives the same ids at every start, and the application then draws its own | `it('gives each row the same id at every start, and leaves the application drawing its own')` at apps/pragma/test/stable-seed.test.ts:44, lines 47 and 48: `toEqual(first)` and `not.toContain(COUNTED_ID_PREFIX)` | PASS |
| D04 | The columns go on counting after the seed | None found. Probed: with the former reset of the defaults put back in the helper, `stable-seed.test.ts` still passes, so a script's rows would move again with every test green. Non-blocking, because the code is right (A06) and nothing breaks if it ships. Introduced: this branch, which removed the assertion on the defaults and added none. Fix size: one file, a row inserted after the seed in `startAndListIds` | FAIL (non-blocking) |
| D05 | The hour and the day show whole on a sideways phone, for an A4 and a 1080 x 1920 poster | Layout at a width | routed to /visual-validation |
| D06 | The panel's poster clears the tab bar at 667 x 375 | Layout at a width | routed to /visual-validation |
| D07 | The A4 frame at the sideways cap while the poster loads | Layout at a width | routed to /visual-validation |
| D08 | The text of a poster that did not load can be read | Contrast in a browser | routed to /visual-validation |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None in a product | Does the diff write to a database or keep state? | The two commits list no `*.service.ts`, `*.repository.ts` or `*.controller.ts`. The one database change is the local seed's `CREATE SEQUENCE "stable_${table}"; ALTER TABLE …` (local-schema.setup.ts:96), and `grep -rn seedWithStableIds` finds only the local seeds and their test. Each caller recreates the schema first, so the sequence name is free at every start | PASS |

## Blocking findings

None.

## Non-blocking findings

- A07 — The dantotsu says the rows a script adds keep their ids, and a setlist break created without an id gets a new one at each start.
- D04 — No test holds that the columns go on counting after the seed. Putting the reset back leaves the test green.

## Notes

- The layout verdicts R01, R02 and A01 to A03 are read from classes, so they stand only if the browser report of this round agrees.
- Row 45 says "measured on eight sizes, with an A4 and a 1080 x 1920 poster". No report in the folder holds those eight sizes, and they were not measured here.

## Verdict: PASS
