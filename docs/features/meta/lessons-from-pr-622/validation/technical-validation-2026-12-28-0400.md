# Technical validation — Large text is a share of the screen, in the nine applications

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (kaizen, by design)
- Branch: claude/lessons-from-pr-622
- Base: c7a1f9e4a7f1e2b7fcfa54fec862ff78711c44ad
- Run at: 2026-12-28T03:34:49Z
- Round: 1
- Reviewed: db9c27888eca4f14bf0a93cf7304070ef8844f74
- Touched workspaces: root tooling (`scripts/`)

This is a round 1 on the revision made since the last report, which was a round 2. It reads one commit, which rewrites the narrow-phone pattern of `scripts/check-stylesheet-contents.sh`, its tests and one line of standard 08. The other rows stand in the earlier reports. The open findings of the last report are checked again under *Findings of the last report*. The commit message dismisses none. 0 use cases routed to /visual-validation; out of scope for this report.

Each class below was planted alone in a `className`, in a repository of its own, against this commit's script and the one of `c7a1f9e4a`. Each class called a size was compiled with the repository's Tailwind and gave a `font-size` under a narrow width. Every red probe was put back.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 6 | "alone or before other variants" | scripts/check-stylesheet-contents.sh:309 | `([^[:space:]\"'\`]*:)?` stops at a quote, so a variant that holds one hides the size. `narrow:data-[state='open']:text-sm` exits 0. **The script of `c7a1f9e4a` refused it (exit 1), so this commit lost it.** `narrow:in-[:has([data-refusal^='x'])]:text-sm` and `narrow:[&[data-x='y']]:text-sm` exit 0 with both scripts. The sites write such variants on other classes: `in-[:has([data-refusal^='common.changed-meanwhile'])]:contents` at UnclaimedRequestPanel.tsx:41. No file holds such a size today. Fix size: one line and its test | FAIL (blocking) |
| A02 | 6 | "It refuses any size of letters, large or small, under `narrow:`" | scripts/check-stylesheet-contents.sh:308 | In brackets, `size` accepts only `length:`, a digit, a dot, `min(`, `max(`, `clamp(` and `calc(`. `narrow:text-[percentage:80%]`, `narrow:text-[larger]`, `narrow:text-[small]` and `narrow:text-[round(1rem,1px)]` exit 0. **The script of `c7a1f9e4a` refused all four, so this commit lost them.** No file under `apps/*/site/src` holds one today. Naming the colours to let through, in place of the sizes to refuse, would keep them. Fix size: one line and its test | FAIL (blocking) |
| A03 | 6 | "`max-[…]:` at a phone's width, the two variants the sites use" | scripts/check-stylesheet-contents.sh:309 | The pattern now also refuses what is not a phone's width. `@max-[18rem]:text-sm`, a share of a box and not of the screen, and `max-[2000px]:text-sm` exit 1, and exited 0 before. `@max-[21rem]:text-sm` was already refused. No file holds one. Introduced: this commit for the first two; Fix size: one line | FAIL (non-blocking) |
| A04 | 6 | "It reads no other way to write that width" | docs/standards/08-styling.md:125-126 | "and any size under `narrow:` or `max-[…]:` at a phone's width", the same two variants as the spec | PASS |

## Findings of the last report

| # | Row of 2026-12-28-0345 | Fixed by | Verdict |
|---|---|---|---|
| R01 | A01, a size read from a property | `db9c27888` check-stylesheet-contents.sh:308. `narrow:text-(length:--text-title)` exits 1 | PASS |
| R02 | A02, a named group or a nested bracket | `db9c27888` check-stylesheet-contents.sh:309. The four classes it named exit 1. A quote in the bracket is another case, see A01 | PASS |
| R03 | R01, the claim of behaviour 6 | The classes it rested on are refused. The claim stays false through A01 and A02 above | FAIL (blocking) |
| R04 | R02 and D02, no test of a bracketed variant | `db9c27888` check-stylesheet-contents.test.ts:98, 102 and 103. With brackets barred from the variants, 3 tests fail | PASS |
| R05 | D03, no test of an application's own size | `db9c27888` check-stylesheet-contents.test.ts:97. With `size_names=""`, 2 tests fail | PASS |
| R06 | A04, a colour in brackets taken for a size | `narrow:text-[#fff]`, `text-[color:red]` and `text-[rgb(0,0,0)]` exit 0. The first has a test, line 118 | PASS |
| R07 | B04, the standard promised more than the check | `db9c27888` docs/standards/08-styling.md:125-126 names the two variants | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist | No source file under `apps/` or `infra/`, no `VOCABULARY.md` and no `INVARIANTS.md` is in the diff | `git diff --stat` lists `docs/` and `scripts/` only | PASS |
| B02 | No `any`, assertions limited to `as const` and `as unknown` | The diff read in full | None added | PASS |
| B03 | Lint, dead code, commit message | `scripts/pre-push-passed.sh c7a1f9e4a7f1e2b7fcfa54fec862ff78711c44ad` | `knip oxlint commitlint tooling` | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | root tooling | `scripts/pre-push-passed.sh c7a1f9e4a7f1e2b7fcfa54fec862ff78711c44ad` prints `tooling`. Also run here: `pnpm exec vitest run scripts/check-stylesheet-contents.test.ts --reporter=verbose` | 0, 35 tests | PASS |
| C02 | the check on the tree | `bash scripts/check-stylesheet-contents.sh` | 0 | PASS |
| C03 | e2e | not run: no api/ or domain/ file changed | none | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 6: any size under `narrow:` or `max-[…]:` | `refuses %s, a size kept for a narrow phone`, scripts/check-stylesheet-contents.test.ts:96, `expect(status).toBe(1)`. It fails when `length:`, `min(` or the applications' own names leave the pattern | PASS |
| D02 | 6: before other variants | The same test, on `max-[22rem]:[&_h1]:text-title`, `narrow:*:text-sm`, `narrow:has-[[data-x]]:text-sm` and `narrow:group-data-[state=open]/menu:!text-sm`. 4 tests fail when the variants between are not read. The quoted form is A01, and its test comes with that fix | PASS |
| D03 | 6: a class that is no size stays accepted | `accepts %s`, same file:112, `toBe(0)`, on `narrow:text-center`, `narrow:text-ink` and `narrow:text-[#fff]` | PASS |
| D04 | 6: the other parts of the pattern | (none found). The 35 tests still pass when each of these is removed in turn: the widths in px, the widths from 10 to 19 rem, `clamp(` with `calc(`, and `type-` with `[font-size`. All of them work today, probed by hand. `narrow:type-18` is the likeliest to be written, since `type-` is the scale's own class. Fix size: four test lines | FAIL (non-blocking) |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Database and API state | Does this diff write any? | `git diff --stat` lists no file under an `api/` or a `domain/`, and no service, repository or controller | PASS |

## Blocking findings

- A01 — A size passes behind a variant that holds a quote. `narrow:data-[state='open']:text-sm` was refused before this commit.
- A02 — Four spellings of a size in brackets pass, such as `narrow:text-[larger]`. All were refused before this commit.
- R03 — Behaviour 6 stays false through A01 and A02.

## Non-blocking findings

- A03 — A container's width (`@max-[18rem]:`) and `max-[2000px]:` are refused as a phone's width.
- D04 — Four parts of the pattern have no test, `narrow:type-18` among them.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- Is `narrow:[--name-most:12px]` (SeatTile.tsx:80, Archipel) a size of letters under `narrow:`? It caps the `fontSize` of a player's name at line 234, and the check does not read it. Behaviour 6 does not say whether a property that feeds a size counts, and the fitting code of Archipel is out of scope.
- This is one more report in a row where the pattern misses a spelling, and this time the fix lost some that passed before. Would asking Tailwind's compiler whether the class yields a `font-size` end the series? The probes of this review did that with `compile()` from the installed `tailwindcss`.
- The question on 296 px of the last report is settled by the code: `max-[18.5rem]:text-xs` now exits 1.

## Verdict: FAIL
