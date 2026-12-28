# Technical validation — Large text is a share of the screen, in the nine applications

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (kaizen, by design)
- Branch: claude/lessons-from-pr-622
- Base: 86081b17f456ba1e06af22e03c11423f1a01ef2a
- Run at: 2026-12-28T04:51:50Z
- Round: 1
- Reviewed: 264cd346d67d8a477ddc8802e7589d606a1b1d91
- Touched workspaces: @borso-app/last-loop-lepin, root tooling (`scripts/`)

This is a first round on a revision, since the previous report was a round 2. It reads two commits, `8b3ca3910` and `264cd346d`. They loosen two line heights in Last Loop, widen the check of large sizes in the style of a page, and reword one sentence of the styling standard. Only behaviours 6 and 14 are judged here, and the other rows stand in the earlier reports. 1 use case routed to /visual-validation (behaviour 14, a layout); its arithmetic is checked in A03.

Pages were planted in a scratch repository. Probes in real files were put back.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 6 | "refuses a fixed size of 20 px or more in a site, […] in the style of a page", for the short form of `font`, which the commit message says is now refused | scripts/check-stylesheet-contents.sh:311 | `font(-size: *\|: [^;\"}]* )($large_px…` asks for a space after `font:` and a second one before the size. A size that comes first has one space only. **Failing case:** `<style>h1 { font: 40px serif; }</style>` exits 0. So do `font: 40px/1 serif`, `style="font: 40px serif"`, and `font:700 40px/1 serif` with no space after the colon. `font: 700 40px/1 serif` exits 1. No site writes a `font:` size today. Introduced: this branch, the form was not read before. Fix size: one line and its test, for example `font: *([^;\"}]* )?` | FAIL (blocking) |
| A02 | 6 | The same sentence, for rarer floors | scripts/check-stylesheet-contents.sh:311 | **Failing cases, each exits 0:** `font-size: max(9vw, 40px)`, while `max(40px, 9vw)` exits 1. `font: 700 max(40px, 9vw)/1 serif`. `font: 700 calc(40px)/1 serif`. `font-size: calc(40px + 1vw)`. In a class, `text-[max(40px,9vw)]`, while the same floor written with `clamp` is refused. No site writes one today. Fix size: one line | FAIL (non-blocking) |
| A03 | 14 | "the accents of « Boucle 4 validée » and « Équipe complète » stay clear of the line above" | apps/last-loop-lepin/site/src/components/organisms/SelfPunchBodies.tsx:164, apps/last-loop-lepin/site/src/components/atoms/StubTicket.tsx:12 | `leading-[1.05]` at both. In Big Shoulders 900, measured in Chromium, « É » and « È » rise 0.984 of the size, and « O » goes 0.016 under its line. 1.05 leaves at least 0.05 of the size, and 0.92 made them overlap. The « Q » of « Équipe » goes 0.172 under, but it stands over the « O » of « complète », not over its « È » | PASS |
| A04 | Inventory, row 27 | "« Équipe complète », of the texts on two lines the walk opens" is the only other place | docs/features/meta/lessons-from-pr-622/inventory.md:33 | A probe planted in the walk listed each accented text in this font on two lines or more, on the 146 screens and six sizes. Four came out, all clear: « Boucle 4 validée » and « Équipe complète » at 1.05, « Politique de confidentialité » at 1.00, « Mon équipe » at 1.25 | PASS |

## Findings of the previous report

| # | Previous row | Fixed by, or reason given | Verdict |
|---|---|---|---|
| R01 | A02 (non-blocking), "every file Tailwind reads" | `8b3ca3910` docs/standards/08-styling.md:193-194, "as Tailwind reads the site's `.ts`, `.tsx` and `.html` files". It matches the filter `/\.(?:tsx?\|html)$/u` at scripts/check-tailwind-classes-generate.ts:65 | PASS |
| R02 | B04 (non-blocking), dismissed: "the silent class in a template outside a className passes on main too, and no file holds one" | Both halves hold. `gap-1.125` planted at apps/skull-king/site/src/components/atoms/Button.tsx:7 exits 0 with the script of `main`, 0 with this one, and 1 with the script of `aaf4c6570`, which reads every template. That last script exits 0 on the whole tree. With its skip of markup removed, it names only drawing attributes such as `stroke-linecap="round"` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist | `StubTicket.tsx` and `SelfPunchBodies.tsx` read in full against every `reviewer` bullet, and against the blueprints `atom-plain` and `organism-presentational` | The diff changes one class in each. No finding | PASS |
| B02 | No `any`, assertions limited to `as const` and `as unknown` | `grep -nw any` on the three changed `.ts` and `.tsx` files | No match, and no assertion added | PASS |
| B03 | Lint and types | `scripts/lint-repository.sh`, `pnpm --filter @borso-app/last-loop-lepin run typecheck` | `[lint] clean: the repository`, and no type error | PASS |
| B04 | A gate refuses only what it names | A small text whose line height is 20 px or more, with spaces around the slash | scripts/check-stylesheet-contents.sh:311, `[^;\"}]* ` crosses the slash. **Failing case:** `<style>h1 { font: 700 16px / 24px serif; }</style>` exits 1 and is called a large text. `16px/24px` exits 0. No site writes one. Introduced: this branch. Fix size: one line, the same as A01 | FAIL (non-blocking) |

## C. Tests pass

`scripts/pre-push-passed.sh 86081b17f456ba1e06af22e03c11423f1a01ef2a` printed nothing, so each run was made here.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | root tooling | `pnpm exec vitest run scripts/check-stylesheet-contents.test.ts --reporter=verbose` | 1 file, 25 tests passed | PASS |
| C02 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:core --changed 86081b17f456ba1e06af22e03c11423f1a01ef2a --coverage --reporter=verbose` | 0, 6 files and 210 tests passed, `screens-fit.test.tsx` and `offline-writes.test.tsx` among them | PASS |
| C03 | @borso-app/last-loop-lepin | e2e | not run: no api/ or domain/ file changed | PASS |
| C04 | @borso-app/last-loop-lepin | `pnpm screens last-loop-lepin` | 0, `no defect on 146 screens and sheets, 3744 measures`, so the looser lines still fit | PASS |
| C05 | the two checks on the tree | `scripts/check-stylesheet-contents.sh`, `scripts/check-tailwind-classes-generate.ts` | 0 and 0 | PASS |
| C06 | @borso-app/last-loop-lepin | Each `*.utils.ts` has its `*.utils.test.ts` | None missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 6: `calc`, `max` and a weighted `font` in the style of a page | `refuses a large fixed text in %s`, scripts/check-stylesheet-contents.test.ts:77-79, `expect(status).toBe(1)` at line 84. The three cases fail with the script of `86081b17f` | PASS |
| D02 | 6: a `font` whose size comes first | (none found). Same defect as A01. The one case of the short form, line 79, has a weight before the size | FAIL (blocking) |
| D03 | 14: the accents stay clear of the line above | A layout only a browser shows | routed to `/visual-validation` |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Database and API state | Does this diff write any? | `git diff --stat` lists no file under an `api/` or a `domain/`, and no service, repository or controller | PASS |

## Blocking findings

- A01 — A page that writes `font: 40px serif` passes the check. The short form is refused only when a word and a space come before the size.
- D02 — No test holds a `font` whose size comes first. The fix of A01 brings it.

## Non-blocking findings

- A02 — Five rarer ways to write a large floor still pass, `max(9vw, 40px)` first.
- B04 — `font: 700 16px / 24px serif` is refused as a large text, because its line height is read as its size.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- Row A03 of the report of 04:40, non-blocking, is still open. `[@media(22rem>width)]:text-title` and `max-[calc(22rem)]:text-title` pass, and neither commit fixes or dismisses it. No application uses either.
- Other titles of Last Loop keep lines 0.92 of the letters apart, such as `PageHeading.tsx:7` and `HeadlineTicket.tsx:22`. The walk shows none with an accent on its second line. Could a race or a team name typed by a person, which `PageHeading` shows, wrap before an accented word?

## Verdict: FAIL
