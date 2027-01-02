# Technical validation — A table playing with the expansion counts its cards

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: [`../plan/plan.md`](../plan/plan.md)
- Branch: claude/focused-thompson-del30v (name read from its friction log; the brief gave only the SHA)
- Base: 8df6a45fc8a93692bef50d0662c201a477bbca29
- Run at: 2027-01-02T01:20:29Z
- Round: 2 (after [`technical-validation-2027-01-02-0111.md`](technical-validation-2027-01-02-0111.md), which failed)
- Reviewed: fbc1c910094e5d768c3f675a5e0206cd3036ff31
- Touched workspaces: @borso-app/skull-king

This report reads only `git diff cd6d6c4575077020faff4ddad1c6d535d94b59d2..HEAD`. Its code is one source file, `PirateSheet.tsx`, and two test files, all from `fbc1c9100`. Every other row stands in the earlier reports and is left out. The diff touches no use case routed to /visual-validation. Paths are relative to `apps/skull-king/`.

`D17` is the row of *Decided after the go*: "The open pirate sheet shows what another phone changed as soon as its own change is answered".

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | D17 | A name typed that changes nothing no longer hides the name the table keeps | site/src/components/organisms/PirateSheet.tsx:58-64 | `const name = selectRename(draftName.typed, draftName.seen); setDraftName(null); if (name === null) return;` The field then reads `draftName?.typed ?? player.name`, so the table's name | PASS |
| A02 | D17 | A real rename still carries the name its author saw | PirateSheet.tsx:63 | `change({ ...player, name }, { ...player, name: draftName.seen });` `draftName` is the value of this render, so clearing the state first does not change it | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A03: a name typed and put back stays in the sheet and the next rename is refused | `fbc1c9100` PirateSheet.tsx:61. The failing case of A03 is now a test, `put back`, and passes | PASS |
| R02 | R03: same defect as A03, seen from the earlier note | `fbc1c9100` PirateSheet.tsx:61 | PASS |
| R03 | D04: no test for a name typed and put back | `fbc1c9100` site/src/routes/RootPage.test.tsx:303, see D01 | PASS |

The commit dismisses no finding. It takes up both notes of the previous report: the name left empty (D02) and the badge size written as numbers (D03).

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist, every `reviewer` bullet, on the lines changed | `PirateSheet.tsx` read in full | No finding on the moved line. The file keeps its `organism-presentational` marker and holds local view state only | PASS |
| B02 | Type assertions limited to `as const` and `as unknown`, no `any` | grep over the three code files | Only `as const`, at PirateSheet.tsx:20 and small-window.test.tsx:335 | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/skull-king, core | `scripts/pre-push-passed.sh cd6d6c4575077020faff4ddad1c6d535d94b59d2` printed `typecheck-skull-king knip architecture-externals oxlint tests-skull-king commitlint`. Run again here without coverage, `pnpm exec vitest run --changed cd6d6c4575077020faff4ddad1c6d535d94b59d2 --reporter=verbose`: 5 files, 62 tests, `RootPage.test.tsx` and `small-window.test.tsx` among them | 0 | PASS |
| C02 | @borso-app/skull-king, e2e | not run: no `api/` or `domain/` file changed | - | PASS |
| C03 | @borso-app/skull-king | Each of the three `*.utils.ts` (`session-cookie`, `join-code`, `sw-cache`) has its sibling `*.utils.test.ts` | 0 | PASS |

## D. Test coverage of spec

Each probe below changed one file, ran the test, then restored the file.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | D17: a name typed and put back gives way to the name another phone gave, and the next rename starts from it | `shows the name another phone gave over a name typed and put back` at site/src/routes/RootPage.test.tsx:303; `expect(readTypedName()).toBe('Anna')`, then `toMatchObject({ name: 'Zoé', seen: { name: 'Anna' } })`. With the old order put back it fails: `expected 'Anne' to be 'Anna'` | PASS |
| D02 | D17: the same for a name emptied | `shows the name another phone gave over a name typed and emptied`, same test table; `expect(readTypedName()).toBe('Anne')` once the field is left, then `toBe('Anna')`. With the old order put back it fails: `expected '' to be 'Anne'` | PASS |
| D03 | Result: the digit of a counted 8 or 7 ends above its points, the badge now read from the card | `keeps the digit of a counted %s above its points on a short card` at site/src/small-window.test.tsx:335; `expect(digitBottom).toBeLessThanOrEqual(CARD_RATIO * width + badgeOverhang - badge)`. It fails for both cards with a `text-3xl` badge in `CardTile.tsx`, and for the 8 with its digit moved down from 84 to 150 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None | The fix writes to no database and keeps no server state | `git diff cd6d6c4575077020faff4ddad1c6d535d94b59d2..HEAD --stat` lists no file under `api/` | PASS |

## Blocking findings

None.

## Non-blocking findings

None.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- `fbc1c9100` sets `technical.runs` from 3 to 1 in the run's `state.json`, and its message says so. Four technical reports existed then, and `counts.technical-validation` still reads 4. The reset makes the pipeline run this review. Should the workflow have a way to review a fix made after its last run, without rewriting the count?

## Verdict: PASS
