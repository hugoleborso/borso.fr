# Technical validation — Large text is a share of the screen, in the nine applications

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (kaizen, by design)
- Branch: claude/lessons-from-pr-622
- Base: 4e8e0e2252caabc264634ef70327c517058ea75c
- Run at: 2026-12-28T03:27:11Z
- Round: 2
- Reviewed: c7a1f9e4a7f1e2b7fcfa54fec862ff78711c44ad
- Touched workspaces: root tooling (`scripts/`)

This report reads `dc81702ad..c7a1f9e4a`, one commit, which rewrites behaviours 2 and 6 of the spec and the pattern of `scripts/check-stylesheet-contents.sh`. The other rows stand in the earlier reports. No commit message dismisses a finding. 0 use cases routed to /visual-validation; out of scope for this report.

Planted classes ran alone in a `className`, against a copy of the script in a repository of its own, with the script of `dc81702ad` beside it for comparison. The classes called a size below were compiled with the repository's Tailwind. Every red probe was put back.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 6 | "It refuses any size of letters, large or small, under `narrow:` or `max-[…]:`": a size read from a property | scripts/check-stylesheet-contents.sh:308 | The pattern reads `text-(\[\|(xs\|sm\|base\|lg\|…))`, so a parenthesis after `text-` is no size. `narrow:text-(length:--text-title)` exits 0. Tailwind compiles that form to `font-size: var(…)` under `@media (width < 352px)`. **The script of `dc81702ad` refused it (exit 1), so this commit lost it.** Talos writes `text-(length:--text-focus)` in four files, DayHeader.tsx:62 among them, never under a narrow variant today. Introduced: this commit; Fix size: one line and its test | FAIL (blocking) |
| A02 | 6 | "alone or before other variants" | scripts/check-stylesheet-contents.sh:308 | The part `(\[[^]]*\])?:` of the pattern wants a colon right after one simple bracket. `narrow:group-has-[article]/full:text-sm`, `narrow:group-data-[state=open]/menu:text-sm`, `narrow:has-[[data-x]]:text-sm` and `narrow:[&_[data-x]]:text-sm` exit 0. Tailwind compiles the last three forms to a `font-size` under a narrow width. The sites use both shapes with other classes: `group-has-[article]/full-screen:` (ConcertStage.tsx:51) and `has-[[data-sheet]]:` (ScreenView.tsx:37). No file holds such a size today. The previous script missed them too. Fix size: one line and its test | FAIL (blocking) |
| A03 | 6 | "It reads no other way to write that width, such as `[@media(…)]:` or `min-[…]:`" | scripts/check-stylesheet-contents.sh:308 | `[@media(width<375px)]:text-sm` and `min-[375px]:text-base` exit 0, as the spec now says | PASS |
| A04 | 6 | What is refused is a size | scripts/check-stylesheet-contents.sh:308 | A colour in brackets is still taken for a size: `narrow:text-[#fff]` and `narrow:text-[color:red]` exit 1. No file holds one. Introduced: this branch; Fix size: one line | FAIL (non-blocking) |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A05 | `c7a1f9e4a` spec.md:14 and check-stylesheet-contents.sh:308. The spec drops "however the class is written" and names two variants. `narrow:*:text-sm`, `narrow:**:text-sm` and `narrow:data-[state=open]:text-sm` now exit 1. The other three spellings are declared unread. The narrower claim is still false for the classes of A01 and A02 | FAIL (blocking) |
| R02 | D09 | `c7a1f9e4a` check-stylesheet-contents.test.ts:83 covers `narrow:*:text-sm`. The `data-[…]:` form it named has no test, see D02 | FAIL (blocking) |
| R03 | A06 | `c7a1f9e4a` check-stylesheet-contents.sh:307-308 lists the names of sizes. `narrow:text-ink`, `text-muted`, `text-ellipsis`, `text-justify` and `text-clip` exit 0. Brackets remain, see A04 | PASS |
| R04 | A07 | `c7a1f9e4a` spec.md:10 replaces the list by a rule, "unless its own class makes it a share". The small shares this branch adds, at 320 px, `main` then now: Archipel's choices 12 and 12, its victory button 14 and 14.2, the bar of Mois des darons 11 and 11, the parts of a pirate 11 and 11, the compact links 13 and 13.65, Talos's choices 13 and 12.8. Each is within 1 px | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist | No source file under `apps/` or `infra/`, no `VOCABULARY.md` and no `INVARIANTS.md` is in the diff | `git show c7a1f9e4a` lists `docs/` and `scripts/` only | PASS |
| B02 | No `any`, assertions limited to `as const` and `as unknown` | The diff read in full | None added | PASS |
| B03 | Lint, dead code, commit message | `scripts/pre-push-passed.sh dc81702ad7e52c0ed5c26cddbf322418e913176c` | `knip oxlint commitlint tooling` | PASS |
| B04 | The documents say what the check does | The script's comment, inventory row 24 and the dantotsu, line 92, are corrected | docs/standards/08-styling.md:126 still says « and any size kept for a narrow phone », wider than the new behaviour 6: `[@media(width<375px)]:text-sm` passes. The last report expected it corrected with A05. Introduced: this branch; Fix size: one line | FAIL (non-blocking) |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | root tooling | `scripts/pre-push-passed.sh dc81702ad7e52c0ed5c26cddbf322418e913176c` prints `tooling`. Also run here: `pnpm exec vitest run scripts/check-stylesheet-contents.test.ts --reporter=verbose` | 0, 28 tests | PASS |
| C02 | the check on the tree | `bash scripts/check-stylesheet-contents.sh` | 0 | PASS |
| C03 | e2e | not run: no api/ or domain/ file changed | none | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 6: a size under `narrow:`, before another variant | `refuses a large fixed text in a second step on a child`, scripts/check-stylesheet-contents.test.ts:83, `expect(status).toBe(1)`. It fails when the script stops reading the variants between | PASS |
| D02 | 6: before a variant with a bracket, such as `[&_h1]:` or `data-[…]:` | (none found). The commit replaced the test that held `max-[22rem]:[&_h1]:text-title`. With `(\[[^]]*\])?` removed from line 308, the 28 tests still pass | FAIL (blocking) |
| D03 | 6: a size an application names itself, such as `text-title` | (none found). The same replaced test held it. With `size_names=""` at line 307, the 28 tests still pass, so the new line that reads the applications' tokens is untested | FAIL (blocking) |
| D04 | 6: a colour under `narrow:` stays accepted | `accepts narrow:text-ink`, same file:102, `toBe(0)`. It fails when `ink` is read as a size | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Database and API state | Does this diff write any? | `git show c7a1f9e4a` lists no file under an `api/` or a `domain/`, and no service, repository or controller | PASS |

## Blocking findings

- A01 — `narrow:text-(length:--text-title)` is a size under `narrow:` and passes. The previous script refused it.
- A02 — A size passes behind a named group (`/menu:`) or a nested bracket (`has-[[data-x]]:`), where the spec says any variant may follow.
- R01 — A05 stays open through A01 and A02, on the narrower claim.
- R02 — D09 stays open through D02.
- D02 — No test holds a bracketed variant after the narrow one.
- D03 — No test holds a size named by an application's own token.

One change to line 308 and test lines for these classes close all six.

## Non-blocking findings

- A04 — A colour in brackets under a narrow variant is refused as a size.
- B04 — `docs/standards/08-styling.md:126` still promises any size kept for a narrow phone.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- Is 296 px a phone's width? `max-[18.5rem]:text-xs` exits 0, because the pattern starts at 20 rem. TrainingVerdict.tsx:68 uses that variant for its gaps. The six sizes of `SCREENS` start at 320 px, so it is not counted in A01.
- This is the fourth report in a row where the pattern misses a spelling. Would reading the class with Tailwind's own compiler, or measuring sizes at 320 and 375 in `pnpm screens`, end the series?
- When this review ran, CI run 52216681455 on `c7a1f9e4a` was still queued, so no CI result is cited.

## Verdict: FAIL
