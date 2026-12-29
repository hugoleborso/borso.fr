# Technical validation — Large text is a share of the screen, in the nine applications

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (kaizen, by design)
- Branch: claude/lessons-from-pr-622
- Base: 4e521e1f84f862642465e78be65c46bf5ad9cff8
- Run at: 2026-12-27T23:55:00Z
- Round: 1
- Reviewed: b087d57b3ac2c477b30f886afbb095331f0d9106
- Touched workspaces: root tooling (`scripts/`), and one test file each in `apps/archipel`, `apps/borso-fr` and `apps/pragma`

The brief calls this round 3. By the validator's table it is a round 1 on the revision made since [`technical-validation-2026-12-27-2310.md`](./technical-validation-2026-12-27-2310.md), and it reads the one commit `b087d57b3`. The rows this commit does not touch stand in the two earlier reports. The commit dismisses no finding. 0 use cases routed to /visual-validation; out of scope for this report. Every probe was put back, and `git status --short` lists only this report.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 7; A01 of the previous report | The walk of Pragma measures the gear page with its « Plein écran » button | scripts/browser/chromium.setup.ts:11, scripts/screens/walk-screens.ts:323-326 | `...(walk.has3dDecorOnly === true ? [WITHOUT_3D] : []),`, and Pragma's walk does not set it. Replayed with `-ml-20` on the button in ConcertStage.tsx: `pnpm screens pragma --only gear` prints `cut: button "Plein écran", 0 % of it shows`, exit 1. As shipped: `no defect on 8 screens and sheets`, exit 0 | PASS |
| A02 | 7; commit message, "Pragma's walk refuses its no-3D sentence" | The gear page in its no-3D state fails the walk | apps/pragma/test/screens/screen-walk.ts:461 | `fr.gear.stage.unavailable,` in `wrongScreens`. With `has3dDecorOnly: true` planted in Pragma's walk: `did not open: /sessions/:sessionId/gear, shows text=La 3D ne s’affiche pas sur cet appareil. La liste marche.`, exit 1 | PASS |
| A03 | 7; inventory row 22 | The walk of borso.fr alone opens without 3D, which there is decor only | apps/borso-fr/test/screens/screen-walk.ts:85 | `has3dDecorOnly: true,`, the only walk that sets it. In main.tsx:29-35 `isWebglOffered()` guards only the render of `<Galaxy>`, so no control or text depends on it. `pnpm screens borso-fr`: `no defect on 47 screens and sheets` | PASS |
| A04 | 8 | Archipel's browser tests keep running without 3D, through `launchChromium` | apps/archipel/browser/table-stage.test-utils.ts:28 | `launchChromium([WITHOUT_3D, ...FRAMES_AS_FAST_AS_THEY_ARE_DRAWN])`. Both `archipel-table` jobs pass on this commit | PASS |
| A05 | 6; B04 of the previous report | The check refuses `[font-size:40px]` and `text-[calc(40px)]` | scripts/check-stylesheet-contents.sh:310 | `(text-\[(length:)?(calc\()?\|\[font-size:)`. Planted in a `.ts` file of a site: both exit 1, as does `text-[length:calc(2rem)]`. `[font-size:13px]` and `text-[calc(13px)]` stay accepted, and the whole tree passes | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint and types | `pnpm exec oxlint`; `pnpm run typecheck:tooling`; `typecheck` in borso-fr, pragma and archipel | exit 0 for each | PASS |
| B02 | No `any`, assertions limited to `as const` and `as unknown` | `grep` on the changed source files | Only `as const` | PASS |
| B03 | Standards checklist, every `reviewer` bullet | The diff holds no non-test source file under `apps/` or `infra/`, and no `VOCABULARY.md` or `INVARIANTS.md`. The changed hunks of `scripts/` read against the bullets | No finding. `has3dDecorOnly` is not negated, and standard 10 says when to set it | PASS |
| B04 | Behaviour 6, "in a class wherever it is written" | The two forms the commit adds, combined | scripts/check-stylesheet-contents.sh:310. `[font-size:calc(40px)]` planted in a `.ts` file of a site: the check exits 0. The optional `calc(` is read after `text-[` and not after `[font-size:`. No site writes this form today. Introduced: this branch; Fix size: one line | FAIL (non-blocking) |

## C. Tests pass

`scripts/pre-push-passed.sh 4e521e1f…` printed nothing and exited 1, so the runs below are this review's. `<sha>` is `4e521e1f84f862642465e78be65c46bf5ad9cff8`.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/borso-fr | `run test:core --changed <sha>` selects no test, because the changed walk is imported by none. Run whole instead: `pnpm --filter @borso-app/borso-fr run test:core --coverage --reporter=verbose` | 0, 32 files, 393 tests, coverage 100 % on the four measures | PASS |
| C02 | @borso-app/pragma | `run test:core --changed <sha>` selects no test, for the same reason. The changed file is run by `pnpm screens pragma --only gear` here, and by the three `screens (pragma)` jobs of CI run 52188254230 on this commit | 0, success | PASS |
| C03 | @borso-app/archipel | The same command selects no test, because the changed file belongs to the browser suite. CI on this commit: `archipel-table (1/2)` and `(2/2)` | success | PASS |
| C04 | root tooling | `pnpm exec vitest run --changed <sha> --reporter=verbose`, which runs `scripts/check-stylesheet-contents.test.ts` | 0, 19 tests | PASS |
| C05 | root, browser measure | `pnpm exec vitest run --config vitest.screens.config.ts --reporter=verbose` | 0, 3 files, 99 tests | PASS |
| C06 | the nine applications, `pnpm screens` | Every `screens` job of CI run 52188254230 on this commit | success | PASS |
| C07 | e2e | not run: no api/ or domain/ file changed | none | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 6: a large fixed text in a calculation is refused | `refuses a large fixed text in a calculation`, scripts/check-stylesheet-contents.test.ts:73: `expect(stdout).toContain('keeps its size on every screen')` | PASS |
| D02 | 6: a large fixed text in a raw property is refused | `refuses a large fixed text in a raw property`, scripts/check-stylesheet-contents.test.ts:74, same assertion | PASS |
| D03 | 7: a walk opens without 3D when it says its 3D is decor only | `opens a site whose 3D is decor only, true, without 3D`, scripts/screens/walk-screens.browser.test.ts:149-157. The page writes what `getContext("webgl")` answers, and `shows: text=without 3D` with `expect(…faults).toEqual([])` fails otherwise | PASS |
| D04 | 7: any other walk keeps its 3D | `opens a site whose 3D is decor only, false, with 3D`, same test, `shows: text=with 3D` | PASS |
| D05 | 7: Pragma's no-3D state is a wrong screen | **structural:** apps/pragma/test/screens/screen-walk.ts:461 puts the text in `wrongScreens`, which walk-screens.ts:146 reads on each screen. A02 shows it refuse | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Database and API state | Does this diff write any? | `git show HEAD` lists no file under an `api/` or a `domain/`, and no service, repository or controller | PASS |

## Blocking findings

None.

## Non-blocking findings

- B04 — The check accepts `[font-size:calc(40px)]` in a class.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- CI run 52188254230 is red on two jobs, neither on the code. `history-and-types` fails at `check-feature-records.ts` alone, which asks for a visual-validation report and a passing technical report. `app-tests (borso-fr)` was cancelled after 10 minutes inside `actions/checkout` and ran no test, so it needs a new run. C01 ran its core suite here.

## Verdict: PASS
