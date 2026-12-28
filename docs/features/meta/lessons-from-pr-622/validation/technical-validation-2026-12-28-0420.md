# Technical validation — Large text is a share of the screen, in the nine applications

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (kaizen, by design)
- Branch: claude/lessons-from-pr-622
- Base: c7a1f9e4a7f1e2b7fcfa54fec862ff78711c44ad
- Run at: 2026-12-28T03:47:00Z
- Round: 2
- Reviewed: eb9c72caf0bb1e944348234bb0a325a3d9992b71
- Touched workspaces: root tooling (`scripts/`)

This round reads one commit, `eb9c72caf`. It moves the refusal of a narrow-phone size from `check-stylesheet-contents.sh` to `check-tailwind-classes-generate.ts`, and rewrites behaviour 6 to match. Only behaviour 6 is judged here, and the other rows stand in the earlier reports. The commit message dismisses no finding. 0 use cases routed to /visual-validation; out of scope for this report.

"The old script" below is `check-stylesheet-contents.sh` at `db9c27888`. Each probe was either planted in a real file of an application and put back, or judged in an application of its own in the scratchpad.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 6 | "refuses a class whose rule, as Tailwind writes it, sets a size of letters, large or small, under a width of 400 px or less" | scripts/check-tailwind-classes-generate.ts:39 | `typeof node.value === 'string'` skips a template literal, whose `value` is an object. One is read only in a `className`, in a constant named `…CLASS`, `…CLASSES`, `…CLASS_NAME` or `…ClassName`, or in a `.variants.ts`. **Failing case:** `narrow:text-sm` added to `` primary: `${ACTION} bg-brass text-ink shadow-plank` `` at apps/skull-king/site/src/components/atoms/Button.tsx:7. This check exits 0, `check-stylesheet-contents.sh` exits 0, and the old script refused it. The same holds for `max-[22rem]:text-sm` at apps/mois-des-darons/site/src/components/molecules/Sheet.tsx:15. No file holds such a size today. Also makes false the dantotsu's "it does not depend on how the class is written". Introduced: the gap in the reader is pre-existing, the lost refusal is this commit's. Fix size: one file and its test, by reading `TemplateElement` too | FAIL (blocking) |
| A02 | 6 | The same sentence, on rare spellings of the rule | scripts/check-tailwind-classes-generate.ts:12, 46 | Five spellings exit 0. `narrow:[font:700_15px_serif]` sets the size through the `font` shorthand. `[@media(22rem>width)]:text-sm` puts the width second. `[@media(min-width:500px)_and_(max-width:380px)]:text-sm` shows that only the first width of a query is read, though that query itself matches no screen. `max-[calc(22rem)]:text-sm` computes the width. `<p class='flex narrow:text-title'>` uses single quotes in a page. A search of `apps/*/site` finds no `[font:` and no `class='`. Fix size: one file | FAIL (non-blocking) |
| A03 | 6 | `check-stylesheet-contents` still refuses a fixed size of 20 px or more | scripts/check-stylesheet-contents.sh:311 | Only the `\|$narrow_step` branch left the pattern. The large-size branches are unchanged | PASS |
| A04 | 6 | The standard and the inventory say the same as the check | docs/standards/08-styling.md:192-193 | "It also rejects one that sets a size of letters for a narrow phone alone." | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A01, a variant that holds a quote | `eb9c72caf` check-tailwind-classes-generate.ts:45-50. `narrow:data-[state='open']:text-sm`, `narrow:in-[:has([data-refusal^='x'])]:text-sm` and `narrow:[&[data-x='y']]:text-sm` exit 1 | PASS |
| R02 | A02, four sizes in brackets | `eb9c72caf`, same lines. `narrow:text-[percentage:80%]`, `narrow:text-[larger]`, `narrow:text-[small]` and `narrow:text-[round(1rem,1px)]` exit 1 | PASS |
| R03 | R03, the claim of behaviour 6 | The classes it rested on are refused. The claim, as rewritten, is false through A01 above, which is the finding to fix | PASS |
| R04 | A03 (non-blocking), a container's width and 2000 px | `eb9c72caf`. `@max-[18rem]:text-sm`, `@max-[21rem]:text-sm` and `max-[2000px]:text-sm` exit 0 | PASS |
| R05 | D04 (non-blocking), four untested parts of the pattern | The pattern is gone, and Tailwind writes the rule in its place | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist | No source file under `apps/` or `infra/`, no `VOCABULARY.md` and no `INVARIANTS.md` is in the diff | `git diff --stat` lists `docs/` and `scripts/` only | PASS |
| B02 | No `any`, assertions limited to `as const` and `as unknown` | The diff read in full | None added | PASS |
| B03 | Lint, dead code, commit message | `scripts/pre-push-passed.sh db9c27888eca4f14bf0a93cf7304070ef8844f74` | `knip oxlint commitlint tooling` | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | root tooling | `scripts/pre-push-passed.sh db9c27888eca4f14bf0a93cf7304070ef8844f74` prints `tooling`. Also run here: `pnpm exec vitest run scripts/check-tailwind-classes-generate.test.ts scripts/check-stylesheet-contents.test.ts --reporter=verbose` | 2 files, 34 tests passed | PASS |
| C02 | the two checks on the tree | `node --import ./scripts/typescript-resolve.mjs scripts/check-tailwind-classes-generate.ts`, then `bash scripts/check-stylesheet-contents.sh` | 0 and 0 | PASS |
| C03 | e2e | not run: no api/ or domain/ file changed | none | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 6: a class that sets a size of letters for a narrow phone is refused | `refuses %s, a size of letters kept for a narrow phone`, scripts/check-tailwind-classes-generate.test.ts:63, `expect(status).toBe(1)`. With the width comparison made impossible, its 7 cases fail | PASS |
| D02 | 6: a lone class with a variant, as a key of `clsx` | The same test, whose source is `clsx('flex', { "${name}": isLong })`. Without the `includes(':')` condition, its 7 cases fail | PASS |
| D03 | 6: a class that sets no size, or sets one by a container or a wide screen, is accepted | `lets through classes that generate, plain words, and a marker another class selects`, same file:76, `toEqual({ status: 0, output: '' })`. Without the `font-size:` condition, it fails | PASS |
| D04 | 6: a class in a template literal | (none found). Same defect as A01, and its test comes with that fix | FAIL (blocking) |
| D05 | 6: "400 px or less" | (none found for the limit). The 12 tests pass with the limit at 375 and at 639. `max-[400px]:` and `max-[401px]:` answer correctly by hand. Fix size: two test lines | FAIL (non-blocking) |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Database and API state | Does this diff write any? | `git diff --stat` lists no file under an `api/` or a `domain/`, and no service, repository or controller | PASS |

## Blocking findings

- A01 — A size for a narrow phone passes when its class sits in a template literal outside a `className` or a `…CLASS` constant. `Button.tsx` of Skull King and `Sheet.tsx` of Mois des darons write their classes so, and the old script refused it.
- D04 — No test holds a class in a template literal. The fix of A01 brings it.

## Non-blocking findings

- A02 — Five rare spellings pass, the `font` shorthand among them. No application uses any.
- D05 — No test holds the limit of 400 px.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- The spec is incomplete on a minimum width. The check refuses `min-[375px]:text-title`, with a test, and by the same rule any size under `atelier-quad:`, the 381 px step of borso.fr. Those sizes apply above the width, not under it, and the message still says "for a narrow phone". Is the refusal meant, since it leaves a size of its own to the narrower phones? If so, behaviour 6 should say it.
- A lone string with a colon is now read as a class. `'note:text-foo'` in a list of plain strings is refused as "writes no working rule". No string of the tree trips it today. Would a storage key such as `app:text-size` be worth letting through?

## Verdict: FAIL
