# Technical validation — Name every opening of a played game

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1)
- Branch: claude/lessons-from-pr-552
- Base: e7c30cdbdc9a64e47b2b80a5e1554c1b15ff6b86
- Run at: 2026-12-22T10:31:54+00:00
- Round: 1
- Reviewed: e8350006a0058121f0d7c2a972ad7ef4a1fafa0a
- Touched workspaces: @borso-app/borsouvertures

The spec is in the short form. Files are taken from the diff. Paths under `site/`, `scripts/` and `VOCABULARY.md` are relative to `apps/borsouvertures/`.

3 use cases routed to /visual-validation; out of scope for this report. They are the names drawn on the game list and game page, naming with no network, and the moment the names file is requested. The build evidence for the last two is in A07 and A08.

"Probed" means a temporary test or data edit run in this worktree and removed afterwards. The Lichess list used is the five TSV files at the commit pinned in `scripts/build-openings.ts`.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Data shape | `other-openings.json` has the shape `{ id, name, variations: [{ lines: [{ name, movesUci }] }] }[]`, written by the build script | scripts/build-openings.ts:195 | `const otherOpenings = [...otherLinesByName].map(([name, lines]) => ({ id: toSlug(name), name, variations: [{ lines }] }))` | PASS |
| A02 | Data shape | It holds each Lichess line outside the 20 trained openings, 23 kB compressed | site/src/openings/other-openings.json | Probed against the pinned TSV files: 1519 source lines outside the 20 families, 1519 shipped, 0 missing. `gzip -c` gives 23013 bytes | PASS |
| A03 | Data shape | An opening is the part of the name before the first colon or comma | scripts/build-openings.ts:144 | `const [openingName = row.name] = row.name.split(/[:,]/u);`. Probed: no shipped line sits under another name | PASS |
| A04 | Behaviour 1 | The game list and page name any opening Lichess lists | site/src/games/game-openings.setup.ts:7-11 | `import('@/openings/other-openings.json')` then `return buildOpeningIndex([...openings, ...otherOpenings]);`, read by `GameList.tsx` and `GameHeader.tsx`. Probed: `d4 Nf6 c4 g6 Nc3 d5` gives Grünfeld Defense, `d4 d5 c4 c6` gives Slav Defense | PASS |
| A05 | Behaviour 2 | Progress and the coach read the same names, one row per opening | site/src/ratings/opening-index.setup.ts:1, 6-7 | `import { readOpeningIndexRequest as readFullIndexRequest } from '@/games/game-openings.setup';` and `true: readFullIndexRequest`. Both `opening-progress.hook.ts` and `coach-day.hook.ts` read it | PASS |
| A06 | Behaviour 3 | A position one of the 20 openings names keeps that name | site/src/openings-lookup/opening-lookup.core.ts:27 | `const isMoreExact = known === undefined \|\| line.name.length > known.lineName.length;`. Probed over the 2313 trained positions, old index against new: 0 names changed, and 0 positions are shared by the two files. True of the shipped data, not of the rule. See D07 | PASS |
| A07 | Behaviour 5 | The names are part of the installed app | vite.config.ts, `globPatterns: ['**/*.{js,css,html,woff2}']` | After `pnpm run build`, `dist/sw.js` lists `"assets/other-openings-BURLC3Xb.js"` in the precache | PASS |
| A08 | Behaviour 6 | A separate download, asked for when a screen names a game or an opening card | site/src/games/game-openings.setup.ts:9; site/src/ratings/opening-index.setup.ts:8 | `import('@/openings/other-openings.json')` runs only inside `loadOpeningIndex`, and `false: () => EMPTY_INDEX_REQUEST` skips it. The build emits its own chunk, 195.54 kB, 22.89 kB compressed | PASS |
| A09 | Behaviour 4 | Every first move has a name | site/src/openings/other-openings.json | The test at opening-lookup.core.test.ts:130 tries all legal first moves of chess.js and finds none unnamed | PASS |
| A10 | Edge case | "Accepted" and "Declined" stay openings of their own | site/src/openings/other-openings.json | `"name":"Benko Gambit Accepted"` is an opening of its own | PASS |
| A11 | Out of scope | The Openings skill, decks, blindfold cards and Explore keep the 20 openings; `openings.json` is not refreshed | site/src/training/openings/opening-book.core.ts | `listBookLines(openings: readonly Opening[])` is unchanged, and `openings.json` is not in the diff. Probed drift from the pinned list: 36 lines only in Lichess, 3 only in the shipped file, which matches "a few dozen" | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <changed .ts and .tsx files>` | exit 0, no output | PASS |
| B02 | Only `as const` and `as unknown`, no `any` | `grep -nP` on the changed files | The only matches are two test titles and one import alias | PASS |
| B03 | Typecheck | `pnpm --filter @borso-app/borsouvertures run typecheck` | exit 0 | PASS |
| B04 | Standards checklist: "a file name says what the file holds" | read in full | "from `other-openings.json`" at VOCABULARY.md:297, against `The one row that groups the played games whose opening the lookup does not know.` at VOCABULARY.md:316, headed `## Other openings`. The file holds openings the lookup does know, so one term now has two opposite meanings. Introduced: this branch. Fix size: one file, a "Not to be confused with" line | FAIL (non-blocking) |
| B05 | Standards checklist: "a definition in a `VOCABULARY.md` … [is] still true" | read in full | `A line of the shipped book with each of its positions.` at VOCABULARY.md:420. `listReplayedLines` now also replays the lines of `other-openings.json`, which the entry *Openings dataset* (VOCABULARY.md:309) keeps out of the book. Introduced: this branch. Fix size: one line | FAIL (non-blocking) |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/borsouvertures | `pnpm --filter @borso-app/borsouvertures exec vitest run --project core --changed e7c30cdbdc9a64e47b2b80a5e1554c1b15ff6b86 --coverage --reporter=verbose`: 30 files, 171 tests, coverage 100 %. It names `opening-lookup.core.test.ts`, `replayed-lines.core.test.ts`, `opening-progress.hook.test.tsx` and `OpeningTrainerPage.coach.test.tsx` | 0 | PASS |
| C02 | @borso-app/borsouvertures | e2e: not run: no api/ or domain/ file changed | n/a | PASS |
| C03 | @borso-app/borsouvertures | `scripts/mutate-changed.sh e7c30cdbdc9a64e47b2b80a5e1554c1b15ff6b86 apps/borsouvertures`: 61 mutants tested, 61 killed. The one merge commit joins this branch with its own remote, and the diff holds only the feature's files | 0 | PASS |
| C04 | @borso-app/borsouvertures | No `*.utils.ts` is in the diff, and the `core` project runs `site/src/**/*.test.ts`. `openings.test-utils.ts` is a test fixture | n/a | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 1. A Grünfeld is named Grünfeld Defense | `names the game %s a %s` at site/src/openings-lookup/opening-lookup.core.test.ts:112, row `['d4 Nf6 c4 g6 Nc3 d5 cxd5 Nxd5', 'Grünfeld Defense']`; asserts `expect(findOpeningOfMoves(listMoves(moves), wholeIndex)?.openingName).toBe(openingName)` | PASS |
| D02 | 1. A Slav is named Slav Defense | Same test, row `['d4 d5 c4 c6 Nf3 Nf6 a3', 'Slav Defense']` | PASS |
| D03 | 1 and 2. The app's own index holds the new names | `names the opening of a game imported while the screen is open` at site/src/ratings/opening-progress.hook.test.tsx:34 goes through the real request; `expect(result.current.rows.map((row) => row.openingName)).toEqual(['Zukertort Opening'])`. That name is only in `other-openings.json` | PASS |
| D04 | 2. One row per opening, with its own rating | `puts the most played first, then the most trained` at site/src/ratings/opening-progress.core.test.ts:57 asserts one `[openingId, openingName, games, answers]` row per opening | PASS |
| D05 | 2. Grünfeld games leave the King's Indian row | Rows are keyed by `openingId`. D01 shows a Grünfeld and `['d4 Nf6 c4 g6 Nc3 Bg7 e4 d6', "King's Indian Defense"]` get different openings, and `gives each of the 139 openings its own id` (opening-lookup.core.test.ts:138) asserts `expect(new Set(ids).size).toBe(ids.length)` | PASS |
| D06 | 2. The coach's advice reads the same names | `names the opening that does worse in the games than in training` at site/src/coach/coach-day.core.test.ts:137 asserts `openingName: 'French Defense'` from the map it is given. **structural:** that map comes from the same request as Progress, `use(readOpeningIndexRequest(canCompareOpenings(games, events)))` at site/src/coach/coach-day.hook.ts:33 | PASS |
| D07 | 3. A position one of the 20 openings names keeps that name | No test compares the trained names with and without the new file. The King's Indian and Sicilian rows of opening-lookup.core.test.ts:112 sample two games and the opening name only. Failing case: add to `other-openings.json` a line on `e2e4 e7e5 g1f3 b8c6 f1b5` whose name is longer than "Ruy Lopez". The index then names the Ruy Lopez position after the other opening, because opening-lookup.core.ts:27 keeps the longest name whichever file it comes from (read from the code, and asserted by the test at opening-lookup.core.test.ts:93). Probed with that line added: the 82 test files covering lookup, games, ratings, coach, organisms, routes and openings still pass, 709 tests | FAIL (blocking) |
| D08 | 4. Every first move has a name | `names a game from any first move` at opening-lookup.core.test.ts:130; `expect(unnamed).toEqual([])` | PASS |
| D09 | Edge: a game that leaves every known line keeps its last name | `keeps the last name when the next move leaves the book` at opening-lookup.core.test.ts:38 asserts `lineName: 'Italian Game', ply: 5` | PASS |
| D10 | Edge: another order of moves gets the same name | `names a position two openings share the same way in every order of moves` at opening-lookup.core.test.ts:124; `expect(findOpeningOfMoves(listMoves('c4 c6 d4 d5'), wholeIndex)).toEqual(slav)` | PASS |
| D11 | Edge: "Accepted" and "Declined" stay openings of their own | `gives each of the 139 openings its own id` at opening-lookup.core.test.ts:138; `expect(ids).toHaveLength(139)` fails if the Benko Gambit Accepted is folded into the Benko Gambit | PASS |
| D12 | 1. The names drawn on the list and the page | routed to /visual-validation | n/a |
| D13 | 5. Games are named with no network after one visit | routed to /visual-validation | n/a |
| D14 | 6. The file is requested only when a screen names a game or an opening card | routed to /visual-validation | n/a |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None | Does the diff write to a database or keep server state? | `git diff <base>...HEAD --name-only` limited to `*.service.ts`, `*.repository.ts`, `*.controller.ts` and `apps/borsouvertures/api` prints nothing. The one module-level holder, `const indexRequest: { pending: … }` at site/src/games/game-openings.setup.ts:4, lives in one browser tab and caches a constant file | PASS |

## Blocking findings

- D07 — No test holds behaviour 3, "names already right stay the same". The shipped data is right today (0 of 2313 names changed), but the longest-name rule does not guarantee it, and a rebuilt file that broke it would pass the suite. One test over the trained positions closes it.

## Non-blocking findings

- B04 — "Other openings" now means both the games no opening is known for and the file of openings that are known.
- B05 — The *Replayed line* definition says "shipped book", and the function now also replays the other openings.

## Notes

- `THIRD_PARTY_NOTICES.md:35` lists the files built from the Lichess dataset and does not name `other-openings.json`. Should it? No reviewer bullet covers it.
- If the names chunk fails to download, `indexRequest.pending` keeps the rejected promise until the page reloads. Before this branch, the index had no second download that could fail. Can it happen in practice, for example on a first visit that loses the network before the service worker has finished its precache? Not reproduced.
- `toSlug` turns "Grünfeld Defense" into the id `gr-nfeld-defense`. It is unique, and I found no place that shows or stores it.
- D07 is graded blocking because a spec behaviour with no covering test is a category D failure. No reader sees a wrong name today.

## Verdict: FAIL
