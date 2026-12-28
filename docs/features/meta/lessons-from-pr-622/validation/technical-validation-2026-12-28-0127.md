# Technical validation — Large text is a share of the screen, in the nine applications

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (kaizen, by design)
- Branch: claude/lessons-from-pr-622
- Base: b087d57b3ac2c477b30f886afbb095331f0d9106
- Run at: 2026-12-28T01:54:17Z
- Round: 1
- Reviewed: 631e8b385dd9a947d29f6b8e546ac764a1fb872e
- Touched workspaces: `apps/borso-fr`, `apps/borsouvertures`, `apps/last-loop-lepin`, `apps/skull-king`, root tooling (`scripts/`)

The previous report, [`technical-validation-2026-12-27-2330.md`](./technical-validation-2026-12-27-2330.md), was a round 1 that passed. This is therefore a round 1 on the revision made since, commits `a207948fe` and `631e8b385`. The spec changed in the same revision (behaviours 1, 2, 6 and 11, and *Out of scope*), so its new sentences are checked here on every application they name that this review measured. The rows this revision does not touch stand in the earlier reports. No commit dismisses a finding of the previous report. 3 use cases routed to /visual-validation; out of scope for this report.

**How sizes were read.** A temporary copy of the walk of `pnpm screens` wrote the computed `font-size` of each visible text, on the six sizes. It ran whole on the four touched applications and on Archipel. The probe and every planted defect were put back, and `git status --short` was empty before this report was written.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 2 | "in each application, with no second size for a narrow phone" | apps/archipel/site/src/components/molecules/TurnClock.tsx:15 | `type-22 narrow:text-lg`. In « game, rush, crossed offers », the clock « 1:30 » is 22 px at 375x553 and 18 px at 320x568, which is 81.8 % where the spec says 85.3 % (18.77 px). It is neither of the two texts the spec exempts, and it is a plain step by width, not code that fits a text in its room. Introduced: the step is pre-existing, the scale under it is this branch's. Fix size: one line | FAIL (blocking) |
| A02 | 6 | "It refuses a second, narrow-phone size on a large text" | scripts/check-stylesheet-contents.sh:306, 313 | `$narrow_step(type-[0-9]\|text-[2-9]?xl)` reads the small size alone, and only when that size is itself large. Planted in a site: `text-xl max-[22rem]:text-lg`, `text-xl narrow:text-lg`, `text-3xl narrow:text-base` and `type-26 narrow:text-[19px]` each exit 0. The first is the exact pair this commit removes from TrainingGoalMeter.tsx:14, so putting it back passes. The gap also hides A01. Fix size: one file | FAIL (blocking) |
| A03 | 2 | Skull King: the scores follow the scale, the invitation code follows its room | RankingTile.tsx:72, InviteScreen.tsx:49 | `text-2xl font-extrabold tabular-nums`: 24 to 20.48 px. `text-[min(3.75rem,calc((100vw-5.75rem)/4.6))]`: 60 to 49.57 px. Every other large text is at 85.3 % | PASS |
| A04 | 2 | Borsouvertures: no second size | DisplayTitle.tsx:15, TrainingGoalMeter.tsx:14 | `' text-4xl sideways:text-2xl'`: 36 to 30.72 px. `' text-xl leading-none'`. The only large texts off 85.3 % are the three training figures, exempt | PASS |
| A05 | 2 | Last Loop: no second size | SelfPunchBodies.tsx:89 | `type-56 sideways:type-34`: 56 to 47.79 px. The only large texts off 85.3 % are the + and − of the map, out of scope | PASS |
| A06 | 2 | borso.fr: the family pages follow the scale | family/mom.html:20, 38; family/les-filles.html:31, 101 | `min(3em, 12.8vw)`, `min(2em, 8.5333vw)`, `min(9vw, 3em)`, `min(1.5em, 6.4vw)`. At 375 then 320: 32 to 27.31, 33.75 to 28.8, 24 to 20.48 px | PASS |
| A07 | 1 | At 375 px wide and above, the texts this revision changes keep their size | the same files, and StudioRail.tsx:112 | Read at 375, 390, 412, 667 and 1280 wide: « Boucle » 56 (34 sideways), « Bon entraînement » 36 (24 sideways), « Je t'aime maman » 32 or 48 by height, « Votre frère » 24. The removed floor of 38 px never applied: `atelier-desk` starts at 961 px, where 4.2vw is 40.4 px. The code stays at 60 px, since (375 − 92) / 4.6 is 61.5 | PASS |
| A08 | 6 | The check reads the style of a page, and refuses a floor | scripts/check-stylesheet-contents.sh:313 | `font-size: 3em;`, `font-size: clamp(2em, 9vw, 3em);` and `text-[clamp(38px,4.2vw,56px)]` planted: exit 1 each. `min(3em, 12.8vw)` and `1.2em`: exit 0. The tree passes | PASS |
| A09 | 6; B04 of the previous report | The check refuses `[font-size:calc(40px)]` | scripts/check-stylesheet-contents.sh:313 | `(text-\[(length:)?\|\[font-size:)(calc\()?`. Planted: exit 1 | PASS |
| A10 | 11 | The winner's crown shows whole on every size | RankingTile.tsx:40-43 | `absolute top-1 right-1 z-1 size-5 rounded-chip bg-surface text-accent`. On a grid of 49 points over the crown, 47 or 48 hit it on each of the six sizes. At 320 it overlaps the portrait by 14 px and is drawn above it | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint and types | `pnpm exec oxlint`; `typecheck` in the four applications; `pnpm run typecheck:tooling` | exit 0 for each | PASS |
| B02 | No `any`, assertions limited to `as const` and `as unknown` | `grep -nw any` on the changed `.tsx` files | No match | PASS |
| B03 | Standards checklist, every `reviewer` bullet | The six changed `.tsx` files read in full, and the two family pages up to the end of the changed rules | No finding | PASS |
| B04 | "Verify before asserting" (CLAUDE.md) | The records of this revision against the tree | inventory.md, row 24: « `grep` found no fifth ». The dantotsu: « Those sizes are gone, and the check refuses a new one ». A01 is a fifth, and A02 shows new ones pass. Introduced: this branch; Fix size: two lines, true once A01 and A02 are fixed | FAIL (non-blocking) |
| B05 | "names the property the old one had and the new one drops" (CLAUDE.md) | The message of `631e8b385`: two tests dropped, "which pnpm screens measures" | True for the invitation code: at a fixed 60 px, the walk names « WWWW », 20 px past the screen. False for the score: with `text-4xl` at RankingTile.tsx:72, « 4740 » is 79 px wide in a tile of 66 px at 320x568, and `pnpm screens skull-king --only '^ranking, finished'` prints `no defect`. The text is a centred flex item, so its own box grows with it (scripts/screens/layout-scan.ts:295-305). As shipped the score holds, 53 px in 66. The dropped test only looked for a class, so it was weak too. Introduced: this branch; Fix size: one file | FAIL (non-blocking) |
| B06 | Behaviour 6, "in the style of a page" | Other ways to write a fixed size in a page | `font-size: 3em }` without its last semicolon, and `<p style="font-size: 40px">`, both exit 0. No page writes either today. Introduced: this branch; Fix size: one line | FAIL (non-blocking) |
| B07 | Behaviour 2, the invitation code "follows its room" | The widest code the alphabet allows | InviteScreen.tsx:49 counts 1 em a letter, and a W of Inter Black is wider. « WWWW » is 4.99 em, so at 320 px its row is 307 px wide in a room of 288 and enters each margin by about 10 px. Nothing is cut or covered. « WMWM » passes by 4 px, « WWWA » fits. With the 48 px of `main` the row of « WWWW » was 299 px. Introduced: pre-existing, 8 px wider here; Fix size: one line | FAIL (non-blocking) |

## C. Tests pass

`scripts/pre-push-passed.sh b087d57b…` printed nothing and exited 1, so the runs below are this review's. `<sha>` is `b087d57b3ac2c477b30f886afbb095331f0d9106`. Each application ran `pnpm --filter <pkg> run test:core --changed <sha> --coverage --reporter=verbose`.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/skull-king | `test:core`, as above | 0, 4 files, 38 tests, `narrow-window.test.tsx` among them | PASS |
| C02 | @borso-app/borsouvertures | the same | 0, 35 files, 186 tests | PASS |
| C03 | @borso-app/last-loop-lepin | the same | 0, 4 files, 196 tests | PASS |
| C04 | @borso-app/borso-fr | the same | 0, 3 files, 24 tests | PASS |
| C05 | root tooling | `pnpm exec vitest run --changed <sha> --reporter=verbose`, which runs `scripts/check-stylesheet-contents.test.ts` | 0, 22 tests | PASS |
| C06 | the four applications and Archipel | `pnpm screens <app>` | 0, `no defect` five times: skull-king 1236 measures, borso-fr 282, borsouvertures 3498, last-loop-lepin 3744, archipel 3144 | PASS |
| C07 | e2e | not run: no api/ or domain/ file changed | none | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 1 and 2: sizes at 375 and at 320 | routed to /visual-validation | routed |
| D02 | 6: a fixed size in the style of a page is refused | `refuses a large fixed text in the style of a page`, scripts/check-stylesheet-contents.test.ts:76: `expect(status).toBe(1)` | PASS |
| D03 | 6: a floor is refused | `refuses a large fixed text in a floor`, same file:75, same assertion | PASS |
| D04 | 6: a fixed size in a raw property with a calculation is refused | `refuses a large fixed text in a raw property`, same file:74, same assertion | PASS |
| D05 | 6: a second narrow size that is large is refused | `refuses a large fixed text in a second step`, same file:77, `text-2xl narrow:text-xl`, same assertion | PASS |
| D06 | 6: a second narrow size under 20 px, on a large text, is refused | (none found) The one case of a second step ends on `text-xl`. `text-xl max-[22rem]:text-lg` would fail such a test today, as A02 shows | FAIL (blocking) |
| D07 | 7: a text wider than its box is named | The measure is unchanged by this revision, and its tests stand in the earlier reports. B05 gives a case it does not name | PASS |
| D08 | 11: the crown shows whole | routed to /visual-validation | routed |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Database and API state | Does this diff write any? | `git diff --stat <sha>..HEAD` lists no file under an `api/` or a `domain/`, and no service, repository or controller | PASS |

## Blocking findings

- A01 — Archipel's clock at a crowded table still has a second size for a narrow phone: 18 px at 320 px wide, where the spec gives 18.77.
- A02 — The check accepts a second narrow size under 20 px on a large text, including the pair this commit just removed from Borsouvertures.
- D06 — No test covers that case.

## Non-blocking findings

- B04 — The inventory and the dantotsu say no such size is left and that the check refuses a new one.
- B05 — The commit says `pnpm screens` measures the score in its tile. It does not name a score 79 px wide in a tile of 66.
- B06 — The check misses a size without its last semicolon, and a size in a `style` attribute.
- B07 — The invitation code « WWWW » enters its margins by about 10 px at 320 px wide.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- RushOfferBar.tsx:44 of Archipel pairs `type-26` with `narrow:text-base` when one side holds more than two kinds of cards. The walk showed no text at that size, so this has no failing case. Is it code that fits its room, and so out of scope, or a second size? A stricter check for A02 may name it.
- CI run 52202416889 on this commit is red, and proves nothing about the applications. `detect` was cancelled after 10 minutes inside `actions/checkout`, so the application tests and the `screens` jobs were skipped. `history-and-types` fails at `check-feature-records.ts`, because the newest visual report says FAIL. It needs a new run.
- Banana Rush, Mois des darons, Pragma and Talos were not measured again, because no file of theirs changed in this revision. A search of their classes found no second narrow size on a large text.

## Verdict: FAIL
