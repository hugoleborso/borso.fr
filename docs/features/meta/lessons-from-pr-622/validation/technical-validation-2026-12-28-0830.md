# Technical validation — Large text is a share of the screen, in the nine applications

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (kaizen, by design)
- Branch: claude/lessons-from-pr-622
- Base: be81236dc7d1cd0cacf7ad6ad64d72c640649ed9
- Run at: 2026-12-28T08:51:24Z
- Round: 1
- Reviewed: b5f052b2b14fbbba3b20c2c851b20f7a416c56a5
- Touched workspaces: @borso-app/last-loop-lepin

The previous report was a round 1 that passed, so this is a round 1 on the revision made since, three commits. Only behaviours 7 and 14 and the inventory rows 27 and 29 are judged. The other rows stand in the earlier reports. The commits dismiss no finding. 2 use cases routed to /visual-validation (the two sentences of behaviour 14, a layout); out of scope for category D. The walk of last-loop-lepin is the visual validator's, as the brief says, so I did not run it. My browser checks used a build of this commit, the answer server of the walk and my own scripts.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 14, 7, inventory row 29 | "A rank stays clear of what follows it, « ex aequo » included", and `pnpm screens` "names a text wider than its box […] and every application is clean" | apps/last-loop-lepin/site/src/components/organisms/RunnerStandingPanel.tsx:84-88 | `w-[30%] max-w-[120px] … border-l-2 border-dashed … p-3`, then `<strong className="font-display type-40 font-black leading-none">{rank}</strong>`. **Failing case:** English, 320x568, the page of a runner who did not start and is tied, `/r/bruno-mars` with `rank: 'ex-aequo'` and `outAtLoop: 0, reason: 'did-not-start'`. « aequo » runs over the dashed line on its left and the edge of the card on its right. The shared `LAYOUT_SCAN` reports it: `wider than its box`, `text "aequo"`, `87 px in a box of 85 px`. The other five sizes are clean in English, and all six in French. The data is ordinary: `areTiedForRanking` (domain/standings.core.ts) ties two runners who did not start, as both have no loop and no time. The walk misses it, because it opens French alone and its runner out has a number as rank. Inventory row 29 lists four places and not this one. Introduced: pre-existing. Fix size: one file | FAIL (blocking) |
| A02 | 14, inventory row 29 | "The column grows with its word", in runners, relays, archives and the list to follow | RunnerList.tsx:153, RelayRanking.tsx:82, ArchivedEditionCard.tsx:80, FollowSheet.tsx:145 | `w-min min-w-7 shrink-0`. With the classes of the runners list in the built stylesheet, the English word is 36.02 px in a column of 36 px and stands 5.98 px clear of the avatar, at 320, 375 and 667 px wide. The French word is 28.8 px, with the same room. `formatRank` has no other caller | PASS |
| A03 | 14, inventory row 27 | "`--leading-tight` holds the line of every title, typed name and error of Last Loop" (A04 of 07:30) | apps/last-loop-lepin/site/src/styles/tokens.css:23 | `--leading-tight: calc(1.2em + 1px);`. I opened the walk's screens in French at 320x568, with usual and longest data, 247 in all, and listed each text on several lines whose line is under 1.2 em + 1 px. Four remain: the label « Top dans », an IBAN, the button « Classement (CSV) » and an email address. None is a title, a name or an error | PASS |
| A04 | Commit `1d6073fa8` | "An address keeps its own, since it holds no accent" | apps/last-loop-lepin/site/src/components/organisms/RegistrationsPanel.tsx:47 | `EMAIL_CLASS_BY_SIZE … long: 'text-[11px] leading-none'`. The API takes `z.email()` (auth.schema.ts:78), whose pattern accepts ASCII letters only. The team name now reads `NAME_CLASS_BY_SIZE` | PASS |
| A05 | 14 | The token is a length, so a child with a larger size would inherit a line too short for it | each `leading-tight` on a container | One case, ArchivedEditionCard.tsx:36: the date of 17 px inherits 17.8 px. It is 144 px wide and stays on one line at 320 px. The check of A03 lists no other | PASS |
| A06 | Commit `1d6073fa8` | "At 1.25, lines of 11 px still touched" | tokens.css:23 | Own probe of pairs of letters, four fonts, six pixel ratios. At 11 px, « Ç » above « É » touches at 1.25 in IBM Plex Mono and Instrument Sans at a ratio of 2. With the token it does not, at any ratio tried | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist | The changed source files read against every `reviewer` bullet | Class names, one token and one constant renamed to what it now holds, `EMAIL_CLASS_BY_SIZE`. The sizes stay lookup records, as `08-styling.md` asks. No finding | PASS |
| B02 | No `any`, assertions limited to `as const` and `as unknown` | `grep` on the changed `.ts` and `.tsx` files | Only `as const`, and the word « any » in a test title | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin, core tests | `scripts/pre-push-passed.sh be81236dc7d1cd0cacf7ad6ad64d72c640649ed9` | 0, prints `tests-last-loop-lepin`, so the run was skipped | PASS |
| C02 | @borso-app/last-loop-lepin, types and lint | the same command | 0, prints `typecheck-last-loop-lepin knip architecture-externals oxlint commitlint` | PASS |
| C03 | the check on the tree | `scripts/check-stylesheet-contents.sh` | 0 | PASS |
| C04 | @borso-app/last-loop-lepin, build | `pnpm exec vite build`, into my own folder | 0 | PASS |
| C05 | @borso-app/last-loop-lepin | e2e | not run: no api/ or domain/ file changed | PASS |
| C06 | @borso-app/last-loop-lepin | Each `*.utils.ts` has its `*.utils.test.ts` | None missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 14: the accents of a title, a name or an error stay clear of the line above | A layout only a browser shows | routed to `/visual-validation` |
| D02 | 14: a rank stays clear of what follows it | A layout only a browser shows. The failing case is A01 | routed to `/visual-validation` |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Database and API state | Does this diff write any? | `git diff --name-status` lists no file under an `api/` or a `domain/`, and no service, repository or controller | PASS |

## Blocking findings

- A01 — In English at 320 px, the final rank « ex aequo » of a tied runner who did not start runs over the dashed line and the edge of its card.

## Non-blocking findings

None.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- Is « Å » meant to be covered? The commit says the ink takes up to 1.18 of the size. In my probe of bare pairs, « g » or « y » above « Å » still touches with the token in some fonts, sizes and ratios, such as Big Shoulders bold at 13 px at a ratio of 2. « y » above « È », « Ê » or « Î » touches there at a ratio of 1, the size of a punch tile on a desktop. I then put 240 made-up names in the punch tiles and 480 in the runners list, on six screens. I found no confirmed contact. 17 readings in the list were many pixels deep, which I took for a fault of my measure near the bottom bar and did not trace. So this has no failing case on a real screen.
- In English, the column of a tied rank is 36 px and the others 28 px, so the avatar and name of a tied runner start 8 px further right than those of a runner with a number. Is that shift acceptable in the list? That is for the visual validation.
- My pass over the English screens at 320 px stopped before its end, because the steps of the walk look for French words. It covers only the screens that open without a click. Other English texts may leave their box behind a click, and nothing here measured them.

## Verdict: FAIL
