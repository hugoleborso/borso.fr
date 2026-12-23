# Technical validation — Every Archipel screen fits, with no unnecessary text (names of « Voler une carte » at one size per layout)

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none, by design
- Branch: claude/serene-ptolemy-trx06m
- Base: 13323a421605cf8ede35b6e4726436804970e173
- Run at: 2026-12-23T22:24:59Z
- Round: 2
- Reviewed: 43dd352072328cbdab07b1449dbf5d95a45e8908
- Touched workspaces: @borso-app/archipel. The range also holds `f475bc7bc`, a commit on `apps/pragma` the brief leaves out, so nothing here speaks for it.

The Archipel part of the diff is one commit, `43dd35207`. It is the same whether read from the base or from `f475bc7bc`, the SHA the previous report reviewed. Paths are relative to `apps/archipel/site/src/`.

The commit changes the rule as well as the code. The spec no longer says that a long word is written smaller rather than broken. It now gives one size per number of cards in a row. The rows below judge the code against the spec as it now reads.

0 use cases of this diff routed to /visual-validation; out of scope for this report. No browser was run in this round.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Out of scope, names | "« Voler une carte » writes every name at 12 px when three cards share a row" | components/organisms/StealSheet.tsx:57 | `cardsPerRow === MOST_VICTIMS_PER_ROW ? 'text-xs' : 'text-sm'`, with `cardsPerRow = Math.min(victims.length, MOST_VICTIMS_PER_ROW)` at :24. `styles/tokens.css` does not redefine `text-xs`, so it is Tailwind's 12 px | PASS |
| A02 | Same | "and at 14 px otherwise" | components/organisms/StealSheet.tsx:57 | Same line, `'text-sm'` for one or two cards, Tailwind's 14 px, not redefined either | PASS |
| A03 | Same | "A word wider than its card breaks there" | components/organisms/StealSheet.tsx:56 | `'max-w-full wrap-anywhere'` on the name, with no `truncate` | PASS |
| A04 | Out of scope, titles | The size of a group title does not change with the removal of the Figtree widths | components/molecules/screen-title.core.ts:25, lib/text-room.utils.ts:6 | `countWrappedLines(title, ROOM_BESIDE_AN_ASIDE_AT_375_PIXELS / letterPixels) <= lines`. The rows of `FRAUNCES_WIDTHS` are those of the former `fraunces` table, unchanged in the diff | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A03, « Bartholomé-1991 » breaks at 14 px although it fits at 12 px, three victims | `43dd35207` components/organisms/StealSheet.tsx:57. Every name takes 12 px with three cards. The previous report measured this name whole at that size, 97.0 px in 103.67 | PASS |
| R02 | A04, a name of twenty « t » breaks at 14 px although it fits at 12 px | `43dd35207` The width table for names is deleted, so no size depends on it. The previous report measured this name whole at 12 px, 90.7 px in 103.67 | PASS |
| R03 | D03, no test holds a digit after a hyphen | `43dd35207` The size no longer depends on the letters of a name, so the case no longer exists. The new rule is held by D01 and D02 | PASS |

The commit message dismisses no finding.

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <5 changed files>` | exit 0, no output | PASS |
| B02 | Format clean | `pnpm exec oxfmt --check apps/archipel/site/src` | exit 0 | PASS |
| B03 | Type assertions limited, no `any` | `grep -nP` on the 5 changed files | one match, the word "as" in a test title | PASS |
| B04 | Typecheck | `pnpm --filter @borso-app/archipel run typecheck` | exit 0 | PASS |
| B05 | Standards checklist, the `reviewer` bullets | `StealSheet.tsx`, `text-room.utils.ts` and `screen-title.core.ts` read in full. The conditional class holds two variants, and the bullet of 08-styling asks for a record above two | no finding | PASS |
| B06 | Nothing left of the deleted module | `grep -rnE "steal-name\|selectStealNameSize"` on `site/src` and the spec | no match | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run test:core --changed 13323a421605cf8ede35b6e4726436804970e173 --coverage --reporter=verbose` | 0, 200 tests in 18 files, coverage 100. The run includes `StealSheet`, `text-room.utils` and `screen-title.core` | PASS |
| C02 | @borso-app/archipel | `scripts/mutate-changed.sh 13323a421605cf8ede35b6e4726436804970e173 apps/archipel` | 0, 52 mutants killed, 0 survived | PASS |
| C03 | @borso-app/archipel | back-e2e | not run: no api/ or domain/ file changed | PASS |
| C04 | @borso-app/archipel | each `*.utils.ts` has its `*.utils.test.ts` | `find` lists none without one | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Three cards in a row, every name at 12 px | `with %i cards in a row, writes every name in %s` at components/organisms/StealSheet.test.tsx:62, case `[3, 'text-xs']`: `for (const name of names) expect(name.className.split(' ')).toContain(size)` at :70. Red probe: with `text-sm` for three cards, this case fails | PASS |
| D02 | Otherwise, every name at 14 px | Same test, case `[2, 'text-sm']`. Red probe: with `text-xs` for two cards, this case fails | PASS |
| D03 | A word wider than its card breaks and is not cut | Same test: `document.querySelectorAll('section button span.wrap-anywhere')` at :68 and `expect(names).toHaveLength(count)` at :69, which fails if a name loses `wrap-anywhere` | PASS |
| D04 | A group title keeps its size | `gives « %s », beside a button, the size of its length` and `too wide for the size of its length, a smaller one` in components/molecules/screen-title.core.test.ts, which the commit does not change and which pass | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Database writes and kept state | Any? | The commit's file list holds no `*.service.ts`, `*.repository.ts` or `*.controller.ts` and no file under `api/`. It adds no module-level mutable variable | PASS |

## Blocking findings

None.

## Non-blocking findings

None.

## Notes

- With two victims a long word can now break at 14 px although it would fit at 12 or 13 px. The spec now allows it, and the commit message says so. It is a change of what a player sees, so was it put to the operator as a product choice?
- One card alone has no test of its own. It takes the same branch as two cards.
- The widths of R01 and R02 are those the previous report measured in headless Chromium. They were not measured again. Not checked either: the running app, a real phone, and Safari.

## Verdict: PASS
