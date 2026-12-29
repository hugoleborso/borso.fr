# Technical validation — Large text is a share of the screen, in the nine applications

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (kaizen, by design)
- Branch: claude/lessons-from-pr-622
- Base: eb9c72caf0bb1e944348234bb0a325a3d9992b71
- Run at: 2026-12-28T03:58:13Z
- Round: 1
- Reviewed: aaf4c6570badb6d99cca767df153ae451a656b86
- Touched workspaces: root tooling (`scripts/`)

This is a first round on a revision, since the previous report was a round 2. It reads one commit, `aaf4c6570`, which makes `check-tailwind-classes-generate.ts` read every template literal and rewords behaviour 6. Only behaviour 6 is judged here, and the other rows stand in the earlier reports. The commit message dismisses no finding. 0 use cases routed to /visual-validation; out of scope for this report.

"The old script" is `check-stylesheet-contents.sh` at `db9c27888`, the last one that refused a narrow-phone size itself. Each probe was planted in a real file and put back, or judged in an application of its own in the scratchpad.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 6 | "refuses a class whose rule, as Tailwind writes it, sets a size of letters", for a class in markup held by a `.ts` or `.tsx` file | scripts/check-tailwind-classes-generate.ts:24, 45 | `const words = MARKUP.test(text) ? [] : …` drops the whole text as soon as it holds `<` and a letter, its `class="…"` included. **Failing case:** `class="contents max-[22rem]:text-sm"` in the template at apps/last-loop-lepin/site/src/components/organisms/CourseMap.tsx:52. This check exits 0, `check-stylesheet-contents.sh` exits 0, and the old script refused it. **Second case, a regression of this commit:** `const a = '<p class="flex narrow:text-title big">x</p>'` exits 1 at `eb9c72caf` and 0 here, because the skip covers plain strings too. No file holds such a size today. Introduced: this branch. Fix size: one file and its test, by reading `class="…"` inside a markup text with `HTML_CLASSES`, as a page is read | FAIL (blocking) |
| A02 | 6 | The same sentence, for a whole class that touches a value | scripts/check-tailwind-classes-generate.ts:43-47 | A word joined to `${…}` is dropped, even when the value only adds a space and another class. **Failing case:** `` primary: `${ACTION} bg-brass shadow-plank narrow:text-sm${isOn ? ' underline' : ''}` `` at apps/skull-king/site/src/components/atoms/Button.tsx:7 exits 0, and the old script refused it. In a `className` the same text is still read. A search of `apps/*/site` finds no template that joins a conditional value to a class so. Fix size: one file | FAIL (non-blocking) |
| A03 | 6 | The same sentence, on two rare spellings left from the previous report | scripts/check-tailwind-classes-generate.ts:12 | `[@media(22rem>width)]:text-title` and `max-[calc(22rem)]:text-title` still exit 0. The commit neither fixes nor dismisses them. No application uses either. Fix size: one line | FAIL (non-blocking) |
| A04 | 6, reworded | "on one side of a width of 400 px or less, since either side leaves the narrow phone a size of its own" | scripts/check-tailwind-classes-generate.ts:55-57 | `Number(amount) * (unit === 'px' ? 1 : 16) <= WIDEST_PHONE_BOUND`, with no regard to the direction. `min-[375px]:text-title` and `max-[400px]:text-title` are refused, `max-[401px]:text-title` is not | PASS |

## Findings of the previous report

| # | Previous row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A01 (blocking), a class in a template literal outside a `className` | `aaf4c6570` scripts/check-tailwind-classes-generate.ts:42-47. `narrow:text-sm` at Button.tsx:7 of Skull King and `max-[22rem]:text-sm` at Sheet.tsx:15 of Mois des darons both exit 1 | PASS |
| R02 | D04 (blocking), no test of a template literal | `aaf4c6570` scripts/check-tailwind-classes-generate.test.ts:72 | PASS |
| R03 | A02 (non-blocking), the `font` shorthand | `aaf4c6570` scripts/check-tailwind-classes-generate.ts:54. What is left of that row is A03 above | PASS |
| R04 | D05 (non-blocking), the limit of 400 px | `aaf4c6570`, same test file:63 and :88 | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist | No source file under `apps/` or `infra/`, no `VOCABULARY.md` and no `INVARIANTS.md` is in the diff | `git log --stat` lists `docs/` and `scripts/` only | PASS |
| B02 | No `any`, assertions limited to `as const` and `as unknown` | The diff read in full | None added | PASS |
| B03 | Lint, dead code, commit message | `scripts/pre-push-passed.sh eb9c72caf0bb1e944348234bb0a325a3d9992b71` | `knip oxlint commitlint tooling` | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | root tooling | `scripts/pre-push-passed.sh eb9c72caf0bb1e944348234bb0a325a3d9992b71` prints `tooling`. Also run here: `pnpm exec vitest run scripts/check-tailwind-classes-generate.test.ts --reporter=verbose` | 1 file, 15 tests passed | PASS |
| C02 | the check on the tree | `node --import ./scripts/typescript-resolve.mjs scripts/check-tailwind-classes-generate.ts` | 0 | PASS |
| C03 | e2e | not run: no api/ or domain/ file changed | none | PASS |

## D. Test coverage of spec

Each PASS row was checked by breaking the line it covers and seeing the test fail.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 6: a class in a template literal | `reads a template literal in any place, but for a word cut by a value and a drawing`, scripts/check-tailwind-classes-generate.test.ts:72, `expect(output).toContain('narrow:text-title keeps')` | PASS |
| D02 | 6: a word cut by a value, and a drawing, raise nothing | The same test, `expect(output).not.toContain('no working rule')`. It fails without the filter of cut words, and without the skip of markup | PASS |
| D03 | 6: "400 px or less" | `refuses %s…` with `max-[400px]:text-title`, same file:63, fails at a limit of 399. `lets through classes that generate…` with `max-[401px]:text-title`, same file:88, fails at 401 | PASS |
| D04 | 6: either side of the width | `refuses %s…` with `min-[375px]:text-title`, same file:62, `expect(status).toBe(1)` | PASS |
| D05 | 6: a size set by the `font` shorthand | `refuses %s…` with `narrow:[font:700_15px_serif]`, same file:64. It fails when the check looks for `font-size:` alone | PASS |
| D06 | 6: a class in the markup of a `.ts` or `.tsx` file | (none found). Same defect as A01. The one test with markup holds a drawing without a class | FAIL (blocking) |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Database and API state | Does this diff write any? | `git log --stat` lists no file under an `api/` or a `domain/`, and no service, repository or controller | PASS |

## Blocking findings

- A01 — A narrow-phone size passes when its class sits in markup written in a `.ts` or `.tsx` file, as Last Loop's `CourseMap.tsx:52` writes one. The old script refused it, and for a plain string this commit removes a refusal the previous commit had.
- D06 — No test holds a class in such markup. The fix of A01 brings it.

## Non-blocking findings

- A02 — A whole class joined to a conditional value is dropped. No file writes one so.
- A03 — Two rare spellings of the width still pass. No application uses either.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- Behaviour 6 now says a size on either side of the width is refused. The message still says "for a narrow phone", and docs/standards/08-styling.md:192-193 says "for a narrow phone alone". Should both say the same as the spec, for whoever is refused a `min-[375px]:` size?
- The dantotsu says the check "does not depend on how the class is written" (docs/dantotsus/the-score-wider-than-its-column.md:92). A01 makes it false. Does the fix make it true, or should the sentence be narrowed?

## Verdict: FAIL
