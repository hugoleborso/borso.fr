# Technical validation — Large text is a share of the screen, in the nine applications

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (kaizen, by design)
- Branch: claude/lessons-from-pr-622
- Base: 79f3dd8d19755bd4a6895d3b30984103b330d3f3
- Run at: 2026-12-28T05:40:01Z
- Round: 1
- Reviewed: 4c9084de5e43d82908ef3dcaf59a44022661c97c
- Touched workspaces: @borso-app/last-loop-lepin, root tooling (`scripts/`)

The previous report was a round 2, so this is a round 1 on the revision made since. It reads `79f3dd8d1..4c9084de5`, two commits. `eaa4822fe` was the head when the review started. `4c9084de5` arrived during it, shortens one message in `scripts/check-tailwind-classes-generate.ts`, and was read too. Only behaviours 6 and 14 are judged, and the other rows stand in the earlier reports. No commit message dismisses a finding of the previous report, so there is no dismissal row. 1 use case routed to /visual-validation (behaviour 14, a layout); it has rows in A because its values can be read and measured.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 14 | "the accents of a title in capitals on two lines stay clear of the line above" | apps/last-loop-lepin/site/src/styles/tokens.css:23 | `--leading-capitals: 1.16;`. Measured in Chromium in this font at weight 900, « É » rises 0.984 of the size and « Ç » and « Q » go 0.172 under the line, 1.156 together. With the app's own stylesheet, « ÇQÇQÇQ » above « ÉÉÉÉÉÉ » at 22 px computes to a line of 25.52 px, and the marks do not touch on the capture at four times the size | PASS |
| A02 | 14 | "or in a page title that holds a typed name" (blocking finding A01 of the previous report) | apps/last-loop-lepin/site/src/components/organisms/RunnerProfileHeader.tsx:63 | `'m-0 min-w-0 flex-1 break-words font-display font-black uppercase leading-capitals'`. With these classes, the accent of « Marie-Christine Montgomery Élodie » on two lines stays clear. Checked on the app's stylesheet with the classes set on another page's `<h1>`, not on a runner's page. `PageHeading.tsx:8` holds the same token | PASS |
| A03 | 14, inventory row 27 | "`--leading-capitals` holds the line of every title in capitals that can wrap" | apps/last-loop-lepin/site/src/components/organisms/RunnerFocusCard.tsx:23 | `long: 'text-[13px] leading-[1.1] lg:text-[18px]'` is the line of a typed name in capitals that can wrap (`break-words … uppercase`, line 74), and it keeps its own value. **Failing case:** on the live page, a focused runner whose name is longer than 40 characters and wraps with « É » right below « Ç » or « Q ». 1.1 − 0.172 − 0.984 is −0.056, so the marks share about 0.7 px at 13 px. They touch on the capture at four times the size. Under « J » or « O » they stay clear. The name is no page title, so the spec's own sentence holds. Introduced: pre-existing. Fix size: one line | FAIL (non-blocking) |
| A04 | 6 | "It reads a width written as a number in px, rem or em, before or after the comparison" (A04 of the previous report) | scripts/check-tailwind-classes-generate.ts:13 | `(?:(?<=width\s*[:<>=]+\s*[\d.]+[a-z]+)\|(?=\s*[<>=]+\s*width))` reads both bounds. `900px>width>300px`, `600px>=width>=375px` and `300px<width<900px` exit 1. `900px>width>500px`, `1300px>width` and `375px>height` exit 0 | PASS |
| A05 | 6 | It reads the size "as the floor of `clamp` or `max`" (R03 of the previous report) | scripts/check-stylesheet-contents.sh:310 | `max\(([^()]*, *)?`. `font-size: max(9vw, 40px)`, `max(9vw, 2vh, 3rem)` and `text-[max(9vw,40px)]` exit 1. `max(13px, 3vw)` exits 0 | PASS |
| A06 | 6 | The same sentence, for a class with a space in it | scripts/check-stylesheet-contents.sh:310 | `text-\[(length:)?max\(([^()]*,)?` takes no `_` after the comma. **Failing case:** `<b class="text-[max(9vw,_40px)]">` exits 0, and Tailwind writes that `_` as a space. `font-size: max(calc(1vw + 1px), 40px)` exits 0 too. No site writes either, by `grep`. Introduced: this branch. Fix size: one line | FAIL (non-blocking) |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist | The 17 changed files of the site, read through the diff, and `PageHeading`, `RunnerProfileHeader`, `ReceiptSheet` and `ShareLinkButton` in full | Class names only. `short:min-h-11` in `ShareLinkButton.tsx:29` is 44 px, the floor for a finger. No finding | PASS |
| B02 | No `any`, assertions limited to `as const` and `as unknown` | `grep -nw any` on the three changed `.ts` files of `scripts/`, and the diff for the site | No match, and no assertion added | PASS |
| B03 | Lint and types | `scripts/lint-repository.sh` at `4c9084de5`, `pnpm --filter @borso-app/last-loop-lepin run typecheck` at `eaa4822fe` | `[lint] clean: the repository`, and no type error | PASS |

## C. Tests pass

`scripts/pre-push-passed.sh` printed nothing at `eaa4822fe`, so the runs were made here. At `4c9084de5` it prints `tests-last-loop-lepin` and `tooling`, which agrees with them.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | root tooling | `pnpm exec vitest run scripts/check-stylesheet-contents.test.ts scripts/check-tailwind-classes-generate.test.ts --reporter=verbose`, at `4c9084de5` | 0, 2 files and 48 tests passed | PASS |
| C02 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:core --changed 79f3dd8d19755bd4a6895d3b30984103b330d3f3 --coverage --reporter=verbose`, at `eaa4822fe`; the next commit changes no file of the app | 0, 16 files and 329 tests passed, `screens-fit.test.tsx` and `PunchPanel.test.tsx` among them | PASS |
| C03 | @borso-app/last-loop-lepin | e2e | not run: no api/ or domain/ file changed | PASS |
| C04 | @borso-app/last-loop-lepin | `pnpm screens last-loop-lepin` | First run, at `eaa4822fe`: 1. « archived race, relays » did not open at 375x553 with extreme data, `Cannot read properties of null (reading 'click')`. Second run, at `4c9084de5`: 0, `no defect on 146 screens and sheets, 3744 measures`. See Notes | PASS |
| C05 | the two checks on the tree | `scripts/check-stylesheet-contents.sh`, `scripts/check-tailwind-classes-generate.ts`, at `4c9084de5` | 0 and 0 | PASS |
| C06 | @borso-app/last-loop-lepin | Each `*.utils.ts` has its `*.utils.test.ts` | None missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 6: a range written from its larger bound | `refuses %s, a size of letters kept for a narrow phone`, scripts/check-tailwind-classes-generate.test.ts:65, `[@media(900px>width>300px)]:text-title`, held by `expect(status).toBe(1)`. The previous report saw this class exit 0 before the fix | PASS |
| D02 | 6: a floor written second in `max`, in the style of a page | `refuses a large fixed text in %s`, scripts/check-stylesheet-contents.test.ts:78, `font-size: max(9vw, 40px)`, held by `expect(status).toBe(1)` | PASS |
| D03 | 6: a floor written second in `max`, in a class | (none found). Line 82 tests `text-[max(40px,9vw)]`, the floor first. **Failing case:** take `([^()]*,)?` out of the class half of the pattern, and `text-[max(9vw,40px)]` passes the check with every test green. Read from the cases, not run. Fix size: one line | FAIL (non-blocking) |
| D04 | 6: the line height of a small short `font` is not its size (D04 of the previous report) | `does not take the line height of a short font for its size`, scripts/check-stylesheet-contents.test.ts:91, `expect(checkApplication(…).status).toBe(0)` on `font: 700 16px / 24px serif` | PASS |
| D05 | 14: the accents stay clear of the line above | A layout only a browser shows | routed to `/visual-validation` |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Database and API state | Does this diff write any? | `git log --stat` over the two commits lists no file under an `api/` or a `domain/`, and no service, repository or controller | PASS |

## Blocking findings

None.

## Non-blocking findings

- A03 — The name on the live page's focus card keeps a line of 1.1, where « É » below « Ç » or « Q » touches by about 0.7 px. The inventory says every title in capitals that can wrap uses the token.
- A06 — `text-[max(9vw,_40px)]` and a `max` that holds a `calc` before its floor still pass the check.
- D03 — No test holds the floor written second in a class.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- C04 failed once and passed once. The first run shared the machine with the lint, the type check and probes, and the second ran on a commit that changes no file of the app. I infer a slow page rather than a defect of this diff, and did not prove it. The friction log holds it. Does the walk's `button('Relais')` step wait for its button before the click?
- « Å » rises 1.063 and « Ț » goes 0.234 under the line, so 1.16 leaves no room for « Å » below « Ç » (−0.075) or « É » below « Ț » (−0.058). Are such names expected in the race?
- `EditionAnnouncement.tsx:85` keeps `leading-none`, and `whitespace-nowrap` holds it on one line, so behaviour 14 does not reach it.

## Verdict: PASS
