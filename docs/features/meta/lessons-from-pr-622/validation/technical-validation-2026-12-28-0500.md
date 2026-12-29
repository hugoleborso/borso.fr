# Technical validation — Large text is a share of the screen, in the nine applications

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (kaizen, by design)
- Branch: claude/lessons-from-pr-622
- Base: eb9c72caf0bb1e944348234bb0a325a3d9992b71
- Run at: 2026-12-28T04:04:02Z
- Round: 2
- Reviewed: 86081b17f456ba1e06af22e03c11423f1a01ef2a
- Touched workspaces: root tooling (`scripts/`)

This round reads the one commit after `aaf4c6570badb6d99cca767df153ae451a656b86`, the SHA that `technical-validation-2026-12-28-0440.md` reviewed. That commit, `86081b17f`, finds the narrow-phone sizes with Tailwind's own scanner and rewords behaviour 6. Only behaviour 6 is judged here, and the other rows stand in the earlier reports. 0 use cases routed to /visual-validation; out of scope for this report.

Each probe was planted in a real file, then put back. "The build" is `vite build` of Skull King, with its output in the scratchpad.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 6, reworded | "refuses a class that Tailwind reads in a site and whose rule, as Tailwind writes it, sets a size of letters" | scripts/check-tailwind-classes-generate.ts:80-89 | `new Scanner({}).scanFiles([{ content, extension: … }])`, then `.filter((_, index) => hasSizeForPhone(rules[index] ?? null))`. The scanner is the one `@tailwindcss/vite` resolves. A size in markup, in a template and inside a utility of `tokens.css` through `@apply` is refused | PASS |
| A02 | 6, reworded, and docs/standards/08-styling.md:193 | "in every file Tailwind reads" | scripts/check-tailwind-classes-generate.ts:9, 65 | The check reads `.ts`, `.tsx` and `.html`, tests left out. The build reads more. **Failing case:** `flex narrow:text-[11.2px]` in a `.json` file under `apps/skull-king/site/src` is in the built CSS, and the check does not name it. The same holds for a `.js`, a `.md` and a `.test.tsx` file. Nothing breaks today, since no site renders a class from such a file. Fix size: one line, in the check or in the sentence | FAIL (non-blocking) |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A01, a class in markup held by a `.ts` or `.tsx` file | `86081b17f` scripts/check-tailwind-classes-generate.ts:80-89. `class="contents max-[22rem]:text-sm"` at apps/last-loop-lepin/site/src/components/organisms/CourseMap.tsx:52 now exits 1. The plain string `'<p class="flex narrow:text-title">x</p>'` is refused by the test of R02 | PASS |
| R02 | D06, no test of a class in such markup | `86081b17f` scripts/check-tailwind-classes-generate.test.ts:75, `['markup in a string', …]` | PASS |
| R03 | A02 (non-blocking), a whole class joined to a conditional value. The commit message dismisses it: the scanner's classes "are the only ones the build can draw" | The claim holds. The build of `` `… narrow:text-[11.6px]${1 ? ' underline' : ''} narrow:text-[11.7px]` `` in Skull King's Button.tsx holds the 11.7 px rule and not the 11.6 px one. The check names the first and not the second, as the build does | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist | No source file under `apps/` or `infra/`, no `VOCABULARY.md` and no `INVARIANTS.md` is in the diff | `git diff --stat` lists `docs/` and `scripts/` only | PASS |
| B02 | No `any`, assertions limited to `as const` and `as unknown` | The diff read in full | None added | PASS |
| B03 | Lint, dead code, commit message | `scripts/pre-push-passed.sh aaf4c6570badb6d99cca767df153ae451a656b86` | `knip oxlint commitlint tooling` | PASS |
| B04 | docs/standards/08-styling.md:190, "It rejects a class that yields no rule, such as `gap-1.125`" | Same probe on four versions of the check | scripts/check-tailwind-classes-generate.ts:38 no longer reads template literals outside a `className`. **Failing case:** `` `${ACTION} bg-brass text-ink shadow-plank gap-1.125` `` at apps/skull-king/site/src/components/atoms/Button.tsx:7 exits 0. It exits 1 at `aaf4c6570`, and 0 at `eb9c72caf` and on `main`. So this commit drops a refusal the previous one had added, and its message does not say so. No file holds such a class today. Introduced: pre-existing on `main`. Fix size: one file | FAIL (non-blocking) |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | root tooling | `scripts/pre-push-passed.sh aaf4c6570badb6d99cca767df153ae451a656b86` prints `tooling`. Also run here: `pnpm exec vitest run scripts/check-tailwind-classes-generate.test.ts --reporter=verbose` | 1 file, 17 tests passed | PASS |
| C02 | the check on the tree | `node --import ./scripts/typescript-resolve.mjs scripts/check-tailwind-classes-generate.ts` | 0 | PASS |
| C03 | e2e | not run: no api/ or domain/ file changed | none | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 6: a class wherever Tailwind reads it in a file, markup, template and object key | `reads it in %s, as the build does`, scripts/check-tailwind-classes-generate.test.ts:72-79, `expect(output).toContain('src/a.ts: narrow:text-title keeps')`. Its three cases fail when the scanner is replaced by the old list of places | PASS |
| D02 | 6: a size on one side of a width of 400 px or less | `refuses %s, a size of letters kept for a narrow phone`, same file:55-70, `expect(status).toBe(1)`. Its nine cases fail when the phone sizes are left out of the result | PASS |
| D03 | 6: a wider bound, or a class that sets no size, passes | `lets through classes that generate…`, same file:87-97, with `max-[401px]:text-title` and `narrow:gap-1.25`, `toEqual({ status: 0, output: '' })` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Database and API state | Does this diff write any? | `git diff --stat` lists no file under an `api/` or a `domain/`, and no service, repository or controller | PASS |

## Blocking findings

None.

## Non-blocking findings

- A02 — The standard says "every file Tailwind reads", and the check reads `.ts`, `.tsx` and `.html` files that are not tests.
- B04 — A class that yields no rule passes again in a template literal outside a `className`, as it does on `main`.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- Round-1 row A03, non-blocking, is still open. `[@media(22rem>width)]:text-title` and `max-[calc(22rem)]:text-title` exit 0, and the build draws both forms. The commit neither fixes nor dismisses it, and the reason it gives does not cover it, because the scanner does read them. No application uses either.
- The two sentences the previous report questioned, in the standard and in the dantotsu, were reworded. The refusal message still says "for a narrow phone" to someone who wrote `min-[375px]:`. Is that clear enough to them?

## Verdict: PASS
