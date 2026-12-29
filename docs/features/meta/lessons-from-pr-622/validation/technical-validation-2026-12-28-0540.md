# Technical validation — Large text is a share of the screen, in the nine applications

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (kaizen, by design)
- Branch: claude/lessons-from-pr-622
- Base: 86081b17f456ba1e06af22e03c11423f1a01ef2a
- Run at: 2026-12-28T05:06:23Z
- Round: 2
- Reviewed: 79f3dd8d19755bd4a6895d3b30984103b330d3f3
- Touched workspaces: @borso-app/last-loop-lepin, root tooling (`scripts/`)

This round reads `264cd346d67d8a477ddc8802e7589d606a1b1d91..HEAD`, the commits `3780f51f7` and `79f3dd8d1`. Only behaviours 6 and 14 are judged, and the other rows stand in the earlier reports. The second commit widens behaviour 14 from two texts to each title in capitals, and that new claim is walked here. 1 use case routed to /visual-validation (behaviour 14, a layout). It has a row in A because the diff leaves out a title the new sentence names.

Pages were planted in a scratch repository, and the runner's page was opened on the local server with runners planted in its database.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 14 | "the accents of a title in capitals on two lines stay clear of the line above, […] or in a page title that holds a typed name" | apps/last-loop-lepin/site/src/components/organisms/RunnerProfileHeader.tsx:63 | `'m-0 min-w-0 flex-1 break-words font-display font-black uppercase leading-none'` is the `<h1>` of a runner's page, and it holds the typed name. The diff does not change it. **Failing case:** open `/r/<edition>/<runner>` for a runner named « Marie-Christine Montgomery Élodie » at 375 px. The name takes two lines of 22 px, and the accent of « ÉLODIE » touches the « M » above. « Jean-Christophe Montgomery Étienne » does the same at 320 px, under the « J ». Seen on the real page at four times the size. In this font « É » rises 0.984 of the size and « J » or « O » goes 0.016 under its line, so a line of 1.00 leaves nothing. Introduced: pre-existing, but the spec and the commit now say it is fixed. Row 27 of the inventory says so too, "1.05 for every title in capitals of that size". Fix size: one line | FAIL (blocking) |
| A02 | 14 | The same sentence, for the titles the diff changes | apps/last-loop-lepin/site/src/components/atoms/PageHeading.tsx:7 | `leading-[1.05]`, also at HeadlineTicket.tsx:22 and 33, RegistrationSummary.tsx:60, RunnerStandingPanel.tsx:77 and SelfPunchBodies.tsx:89 and 102. Under a letter with no tail, 1.05 leaves 0.05 of the size | PASS |
| A03 | 14 | The same sentence, under a letter with a tail | apps/last-loop-lepin/site/src/components/atoms/PageHeading.tsx:7 | « Ç » and « Q » go 0.172 under the line, measured in Chromium. **Failing case, computed from these measures and not seen on a screen:** a team name whose first line starts with « Ç » and whose second starts with « É ». 1.05 − 0.172 − 0.984 is −0.106, so the two marks share about 3 px at 28 px. It needs one letter right above the other. Fix size: one line | FAIL (non-blocking) |
| A04 | 6 | "It reads a width written as a number in px, rem or em, before or after the comparison" | scripts/check-tailwind-classes-generate.ts:13 | `(?:width\s*[:<>=]+\s*\|(?=[\d.]+[a-z]+\s*[<>=]+\s*width))([\d.]+)(px\|r?em)` stops at the first number of a range. **Failing case:** `[@media(900px>width>300px)]:text-title` exits 0, and so does `[@media(600px>=width>=375px)]:text-title`. Both exit 1 with the script of `264cd346d`. The order `300px<width<900px` is refused. No site writes a range that starts with its larger bound. Introduced: this branch, by `3780f51f7`. Fix size: one line and its test | FAIL (non-blocking) |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A01 | `3780f51f7` scripts/check-stylesheet-contents.sh:311, `font(-size: *\|: *\|:[^];\"}/]*[ _])`. `font: 40px serif`, `font: 40px/1 serif`, `style="font: 40px serif"` and `font:700 40px/1 serif` each exit 1. The first, second, third and fourth exit 0 with the script of `264cd346d` | PASS |
| R02 | D02 | `3780f51f7` scripts/check-stylesheet-contents.test.ts:80, `['the short form alone', 'mom.html', '<style>h1 { font: 2rem serif; }</style>']`, held by `expect(status).toBe(1)` | PASS |
| R03 | A02 (non-blocking) | Partly, by `3780f51f7`. `text-[max(40px,9vw)]` is refused. `calc(40px + 1vw)`, and `calc` or `max` inside the short form, still exit 0, and the spec now lists the forms read without them. `font-size: max(9vw, 40px)` exits 0 too, though the spec says the check reads a size "as the floor of `clamp` or `max`". The commit does not dismiss it, and no site writes it | FAIL (non-blocking) |
| R04 | B04 (non-blocking) | `79f3dd8d1`, "no longer takes the line height of a short font for its size". `font: 700 16px / 24px serif` and `font: 16px / 24px serif` exit 0, where they exited 1. `font: 700 40px / 48px serif` still exits 1 | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist | The five changed components read in full against the `reviewer` bullets | The diff changes line heights only. No finding | PASS |
| B02 | No `any`, assertions limited to `as const` and `as unknown` | `grep -nw any` on the eight changed `.ts` and `.tsx` files | No match, and no assertion added | PASS |
| B03 | Lint and types | `scripts/lint-repository.sh`, `pnpm --filter @borso-app/last-loop-lepin run typecheck` | `[lint] clean: the repository`, and no type error | PASS |

## C. Tests pass

`scripts/pre-push-passed.sh 264cd346d67d8a477ddc8802e7589d606a1b1d91` printed nothing, so each run was made here.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | root tooling | `pnpm exec vitest run scripts/check-stylesheet-contents.test.ts scripts/check-tailwind-classes-generate.test.ts --reporter=verbose` | 0, 2 files and 46 tests passed | PASS |
| C02 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:core --changed 264cd346d67d8a477ddc8802e7589d606a1b1d91 --coverage --reporter=verbose` | 0, 10 files and 288 tests passed, `PunchPanel.test.tsx` and `screens-fit.test.tsx` among them | PASS |
| C03 | @borso-app/last-loop-lepin | e2e | not run: no api/ or domain/ file changed | PASS |
| C04 | @borso-app/last-loop-lepin | `pnpm screens last-loop-lepin` | 0, `no defect on 146 screens and sheets, 3744 measures`, so the looser lines still fit | PASS |
| C05 | the two checks on the tree | `scripts/check-stylesheet-contents.sh`, `scripts/check-tailwind-classes-generate.ts` | 0 and 0 | PASS |
| C06 | @borso-app/last-loop-lepin | Each `*.utils.ts` has its `*.utils.test.ts` | None missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 6: the short form of `font`, alone, with a weight, and in a class | `refuses a large fixed text in %s`, scripts/check-stylesheet-contents.test.ts:79-81, `expect(status).toBe(1)`. These forms exit 0 with the script of `264cd346d` | PASS |
| D02 | 6: `max` in a class | The same test, line 82, `text-[max(40px,9vw)]` | PASS |
| D03 | 6: a width written before the comparison | `refuses %s, a size of letters kept for a narrow phone`, scripts/check-tailwind-classes-generate.test.ts:64, `[@media(375px>width)]:text-title`, `expect(status).toBe(1)` | PASS |
| D04 | 6: a small short `font` whose line height is 20 px or more is accepted (the fix of R04) | (none found). **Failing case:** put the `/` back in the pattern's `[^];\"}/]*`, and `font: 700 16px / 24px serif` is refused again with every test green. The `accepts %s` cases hold no `font`. Fix size: one line | FAIL (non-blocking) |
| D05 | 14: the accents stay clear of the line above | A layout only a browser shows | routed to `/visual-validation` |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Database and API state | Does this diff write any? | `git diff --stat` lists no file under an `api/` or a `domain/`, and no service, repository or controller | PASS |

## Blocking findings

- A01 — On a runner's page, the accent of a name on two lines still touches the line above. `RunnerProfileHeader.tsx:63` kept `leading-none`.

## Non-blocking findings

- A03 — Under a « Ç » or a « Q », 1.05 is not enough for an accent right below.
- A04 — A range that starts with its larger bound, such as `900px>width>300px`, was refused before the fix and passes now.
- R03 — `font-size: max(9vw, 40px)` still passes, though the spec says the floor of `max` is read.
- D04 — No test holds the fix of the line height read as a size.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- Row A03 of the report of 04:40, non-blocking, is half closed. `[@media(22rem>width)]:text-title` is refused now. `max-[calc(22rem)]:text-title` still passes, and the spec now limits the check to a width written as a number.
- Other titles in capitals keep `leading-none`, such as `TextViewer.tsx:31`, `ArchivesPage.tsx:20` and `NotFoundPage.tsx:12`. They hold fixed texts, and I found none whose accent sits under a letter. Would one line height for the display font in capitals, set in one place, spare the next search?

## Verdict: FAIL
