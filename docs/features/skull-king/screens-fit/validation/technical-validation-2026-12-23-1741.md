# Technical validation — Every Skull King screen fits

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none, by design
- Branch: claude/serene-ptolemy-trx06m
- Base: 301eac75ab205272ce748dff3defb6710d911749
- Run at: 2026-12-23T17:41:33+00:00
- Round: 2
- Reviewed: 1b6f52d112552c8c6b1d77d89de9ab4e4ae22da9
- Touched workspaces: @borso-app/skull-king, `site/` only

This round reads `9330e4c54864dd865ced86a12261845fe1375d40..HEAD`, limited to Skull King. The fix commit `1b6f52d11` adds one sentence to behaviour 1, « Confirming a name clears the error », and moves the layout box around the window into `ShipWindow`.

The range also holds `a8cc25e89`, a Talos commit with its own spec, `docs/features/talos/screens-fit/spec/spec.md`. **Its code was not reviewed here.** Only its tests were run (C05).

0 new use cases routed to /visual-validation; out of scope for this report. Paths under A, B and D are relative to `apps/skull-king/site/src/`.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 1 | Confirming a name clears the error | components/organisms/HomeScreen.tsx:71 | `setIsNaming(false);` then `if (createGame.isError) createGame.reset();`, so `readRejectionCode(createGame.error)` has nothing left to show. A creation still pending is not reset | PASS |
| A02 | 1 | The window stays as tall as its players, up to the room left, after the move of its box | components/atoms/ShipWindow.tsx:10 | `<div className="flex min-h-35 flex-1 flex-col px-1.25">`, the same classes at the same depth as the box removed from `HomeScreen.tsx`. `HomeScreen` is the only caller | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | D03 | `1b6f52d11` components/organisms/HomeScreen.test.tsx:106, `expect(findNameField()?.value).toBe('Nouvelle');`. Red probe: with `nameForm.reset()` added to `onError`, this line fails with "expected '' to be 'Nouvelle'" | PASS |

No commit message dismisses a round-1 finding.

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on `ShipWindow.tsx`, `HomeScreen.tsx` and `HomeScreen.test.tsx` | exit 0, nothing printed | PASS |
| B02 | No `any`, no assertion beyond `as const` and `as unknown` | `grep -nP` on the same files | no hit | PASS |
| B03 | Types | `pnpm --filter @borso-app/skull-king run typecheck` | exit 0 | PASS |
| B04 | Standards checklist, every `reviewer` bullet | `ShipWindow.tsx` and `HomeScreen.tsx` read in full, against `atom-plain` and `organism-form-of-closed-choices` | No finding on the changed lines. No text, effect or `dvh` is added, and no `VOCABULARY.md` or `INVARIANTS.md` changed | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/skull-king | `pnpm --filter @borso-app/skull-king run test:core --changed 9330e4c54864dd865ced86a12261845fe1375d40 --coverage --reporter=verbose` | 0 | PASS, 1 file and 10 tests, `HomeScreen.test.tsx`. The coverage table is empty (0/0), because no gated file changed |
| C02 | @borso-app/skull-king | e2e | - | not run: no api/ or domain/ file changed |
| C03 | @borso-app/skull-king | `scripts/mutate-changed.sh 9330e4c54864dd865ced86a12261845fe1375d40 apps/skull-king` | 0 | PASS, it printed "no gated file or mutation setup changed", so nothing ran |
| C04 | @borso-app/skull-king | Each `*.utils.ts` has a sibling test (`find`) | 0 missing | PASS |
| C05 | @borso-app/talos | `pnpm --filter @borso-app/talos run test:core --changed 9330e4c54864dd865ced86a12261845fe1375d40 --reporter=verbose` | 0 | PASS, 33 files and 254 tests. Its mutation gate was not run |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 1. Confirming a name clears the error | "gives the room under the window to the refusal or to the name field, never to both" at components/organisms/HomeScreen.test.tsx:90; line 112 `expect(readUnderWindow()).toEqual({ refusal: false, nameField: false })`. Red probe: without the line at `HomeScreen.tsx:71`, it fails with `refusal: true` | PASS |
| D02 | 1. « + » brings the field back with what was typed | Same test, line 106. See R01 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None | Does the diff write to a database or keep state? | `git log --stat` lists two components and one test for Skull King. No file under `api/` or `domain/`, and the diff adds no module-level `let`, `Map` or `Set` | PASS |

## Blocking findings

None.

## Non-blocking findings

None.

## Notes

- The round-1 question about the old error coming back is settled by the new sentence of the spec (A01, D01).
- The visual report of 17:35 ends on FAIL for its row D7, the same defect. The fix was checked here in jsdom only, not in a browser.
- Does the Talos commit `a8cc25e89` have a technical validation of its own? The latest report found in `docs/features/talos/screens-fit/validation/` is dated 09:48, and the commit is dated 17:32.

## Verdict: PASS
