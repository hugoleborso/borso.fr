# Technical validation — Large text is a share of the screen, in the nine applications

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (kaizen, by design)
- Branch: claude/lessons-from-pr-622
- Base: 4e8e0e2252caabc264634ef70327c517058ea75c
- Run at: 2026-12-28T03:25:00Z
- Round: 1, on the revision made since `technical-validation-2026-12-28-0235.md`
- Reviewed: dc81702ad7e52c0ed5c26cddbf322418e913176c
- Touched workspaces: `apps/archipel`, `apps/last-loop-lepin`, `apps/mois-des-darons`, `apps/pragma`, `apps/skull-king`, `apps/talos`, root tooling (`scripts/`)

This report reads `4e8e0e225..dc81702ad`, two commits. The revision changes behaviours 2 and 6 of the spec, so only those two get rows. The other behaviours stand in the earlier reports. No commit message dismisses a finding. 2 use cases routed to /visual-validation; out of scope for this report.

The sizes below are computed from the classes, not read in a browser. The size classes this revision adds were compiled with the repository's Tailwind, and each gives the `font-size` it writes. Planted classes ran against a copy of the script in a repository of their own. Every red probe was put back.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 2 | "in each application, with no second size for a narrow phone": Pragma's catalogue title | apps/pragma/site/src/routes/catalog/CatalogPage.tsx:109 | `className="max-[22rem]:[&_h1]:text-title"` is gone. The title takes `text-display`, `min(30px, 8vw)`, which is 25.6 px at 320, or 85.3 %. `pnpm screens pragma --only '^/catalog$'` prints `no defect` | PASS |
| A02 | 2 | The small one-line texts are "a share too", "within 1 px of what it was" at 320 | segment.variants.ts:5, NavigationBar.tsx:73, PirateEditor.tsx:39, ActionLink.tsx:15, SegmentedFilter.tsx:36 | At 320, before and after: Archipel's choices 12 and 12, the bar of Mois des darons 11 and 11, the parts of a pirate 11 and 11, the compact links 13 and 13.65, Talos's choices 13 and 12.8 | PASS |
| A03 | 1, 2 | No text changes size at 375 and above | the same five lines, and VictoryScreen.tsx:126, 132 | Each share is at least the fixed size at 375: 14.06 for 14, 12.89 for 12 twice, 16 for 16, 15 for 15, 16.67 for the 15 px of `text-row` | PASS |
| A04 | 6 | It refuses a small narrow size written first, in another string, on a child, or as a share | scripts/check-stylesheet-contents.sh:306 | `narrow:text-lg text-xl`, `clsx('type-26', { 'narrow:text-base': isLong })`, `max-[22rem]:[&_h1]:text-title` and `text-xl narrow:text-[min(1rem,4vw)]` each exit 1. They all passed in the last report. `narrow:text-sm` alone exits 1 too | PASS |
| A05 | 6 | "It refuses any size of letters kept for a narrow phone, large or small, however the class is written" | scripts/check-stylesheet-contents.sh:306 | `(narrow\|max-\[…\]):(\[[^]]*\]:\|[a-z-]+:)*` reads two spellings of the phone, then only variants made of letters or one bracket. Planted alone in a `className`, each of these exits 0, and Tailwind compiles the first four to a size under a narrow width: `narrow:*:text-sm`, `narrow:data-[state=open]:text-sm`, `[@media(width<375px)]:text-sm`, `not-min-[375px]:text-sm`, `narrow:**:text-sm`. `text-sm min-[375px]:text-base` exits 0 as well. The first is another way to write the child of A01, and the tree already uses `lg:*:mb-1` (TableSideColumn.tsx:53) and `[@media(hover:none)]:after:text-[16px]` (EditableSwatch.tsx:8). No file of the tree holds such a size today. The comment at line 302, inventory row 24 and the dantotsu, line 92, repeat the claim. Fix size: one line of the script and its tests, or the sentence in its four places | FAIL (blocking) |
| A06 | 6 | What is refused is a size | scripts/check-stylesheet-contents.sh:306, 314 | `text-[a-z]*` also reads colours. `narrow:text-ink`, `narrow:text-muted`, `narrow:text-ellipsis`, `narrow:text-justify` and `narrow:text-clip` exit 1, with a message that calls them a size. No file holds one today. Introduced: this branch; Fix size: one line | FAIL (non-blocking) |
| A07 | 2 | "A text under 20 px keeps its size, but for" the listed texts | VictoryScreen.tsx:126, 132; apps/borsouvertures/site/src/components/atoms/TrainingChoiceButton.tsx:11, tokens.css:282 | Three shares are not in the list. The group button of Archipel's victory screen goes from 15 to 14.2 px at 320. In Borsouvertures, a training choice goes from 15 to 14.1 px (`min(0.9375rem,4.4vw)`) and the name of a skill from 15 to 12.8 (`min(0.9375rem, 4vw)`). The code is right and the list is short. Introduced: the sentence is this branch's, Borsouvertures' sizes are pre-existing; Fix size: one line of the spec | FAIL (non-blocking) |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint, types, dead code | `scripts/pre-push-passed.sh 4e8e0e225…` | It prints `oxlint`, `knip`, `commitlint` and `typecheck-<app>` for the six applications | PASS |
| B02 | No `any`, assertions limited to `as const` and `as unknown` | The diff read in full | None added | PASS |
| B03 | Standards checklist, every `reviewer` bullet | The seven changed source files of `apps/*/site` read in full | No finding | PASS |
| B04 | `docs/standards/08-styling.md` says what the check does | Its two changed passages against the script | « any size kept for a narrow phone », in *Enforced by*, is as wide as A05 and is corrected with it | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | the six applications | `scripts/pre-push-passed.sh 4e8e0e2252caabc264634ef70327c517058ea75c` prints `tests-archipel tests-last-loop-lepin tests-mois-des-darons tests-pragma tests-skull-king tests-talos` | 0 | PASS |
| C02 | root tooling | The same line prints `tooling`. Also run here: `pnpm exec vitest run scripts/check-stylesheet-contents.test.ts --reporter=verbose` | 0, 27 tests | PASS |
| C03 | the check on the tree | `bash scripts/check-stylesheet-contents.sh` | 0 | PASS |
| C04 | the screens of eight applications | `screens` jobs of CI run 52214047734, on `622bbb603`. The commit after it changes the spec only | success for each | PASS |
| C05 | the screens of Talos | CI cancelled that job inside `actions/checkout`, so `pnpm screens talos` ran here: `no defect on 144 screens and sheets, 2856 measures` | 0 | PASS |
| C06 | e2e | not run: no api/ or domain/ file changed | none | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 2: 85.3 % at 320 for a large text | routed to /visual-validation | routed |
| D02 | 2: the small shares, as drawn at 320 and 375 | routed to /visual-validation | routed |
| D03 | 2: the parts of a pirate hold in their box at 320 | `reads the name of each part of a pirate in full between its arrows`, apps/skull-king/site/src/narrow-window.test.tsx:55: `expect(longest * letter).toBeLessThanOrEqual(room)`. It fails with `4.6vw` | PASS |
| D04 | 2: the bar of Mois des darons at 320 | `writes each name of the bar inside its button on the smallest phone`, AppShell.test.tsx:58-59: `expect(text).toBeGreaterThanOrEqual(11)` and the width under it. It fails with `3.75vw` | PASS |
| D05 | 2: Talos's choices are a share | apps/talos/site/src/styles/wrapping.test.ts:53: `toContain('text-[min(15px,4vw)]')` | PASS |
| D06 | 6: a narrow size in another string | `a second step in another string`, scripts/check-stylesheet-contents.test.ts:79, `expect(status).toBe(1)` at line 93. It fails without `$narrow_step` | PASS |
| D07 | 6: a narrow size on a child, alone in its file | `a second step on a child`, same file:83, same assertion. It fails when the script stops reading the variants between | PASS |
| D08 | 6: a narrow class that is no size stays accepted | `accepts narrow:text-center`, same file:101, `toBe(0)` at line 105. The refusals of A06 have no test | PASS |
| D09 | 6: "however the class is written" | (none found) for a `*:` or `data-[…]:` variant, or for a width written as `[@media(…)]`, `not-min-[…]` or `min-[…]`. Same defect as A05 | FAIL (blocking) |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Database and API state | Does this diff write any? | `git log --stat 4e8e0e225..HEAD` lists no file under an `api/` or a `domain/`, and no service, repository or controller | PASS |

## Blocking findings

- A05 — The check accepts a size kept for a narrow phone in at least six spellings, `narrow:*:text-sm` among them, where the spec says it refuses any, however written.
- D09 — No test covers those spellings. It closes with A05.

## Non-blocking findings

- A06 — A colour or a cut under a narrow variant, such as `narrow:text-ink`, is refused as a size.
- A07 — Behaviour 2 lists the small texts that shrink, and misses three.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- This is the third report in a row where a pattern on the class misses a spelling. Should behaviour 6 name the spellings the check reads, and leave the rest to a measure of sizes at 320 and 375 in `pnpm screens`? The last report asked the same.
- `type-26 max-sm:text-base` still passes, as the last report said. It is not counted in A05, because `max-sm` is every screen under 640 px and not a narrow phone.
- CI run 52214047734 is red for two reasons. `history-and-types` fails because the newest technical and visual reports say FAIL. `screens (talos 1/1)` was cancelled after ten minutes in its checkout, before any walk.

## Verdict: FAIL
