# Technical validation — A pull request hears back in five minutes, and is checked as much

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1)
- Branch: claude/ci-under-five-minutes
- Base: ebe4bb902de58d83cb468159aed0c531012bcbb6
- Run at: 2026-12-27T06:53:12Z
- Round: 1
- Reviewed: ef3c5a2e81aa23cc7b3e53dabbc3b16c7f53caa0
- Touched workspaces: repository tooling (`scripts/`)

This round reads the revision made since [`technical-validation-2026-12-27-0647.md`](technical-validation-2026-12-27-0647.md), a round 2 that passed. The revision is one commit, `ef3c5a2e8`. It changes `scripts/mutate-changed.sh` and its test, and commits that report and a hook count. Only behaviour 4 of the spec is touched. The other rows stand in the two earlier reports. The commit message dismisses no finding. 0 use cases routed to /visual-validation.

"Probe" below is a throwaway git repository with a fake `pnpm` that records the Stryker command, run once with the script of HEAD and once with the script of the base.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 4 | "A part split from a test, such as `price.sales.core.test.ts`, counts as a test of `price.core.ts`", when the run is given the path of the source. This is the open finding A02 of the previous report | scripts/mutate-changed.sh:81-87 | `split_from = substr(tested, 1, RSTART - 1) ending`, then `split_from == scope`. Probe: `price.gifts.core.test.ts`, which `main` has, loses a line. The run given `price.core.ts` prints `--mutate site/src/price.core.ts`. The script of the base ran nothing | PASS |
| A02 | 4 | The same run grades nothing outside the path it is given, as the header says: "Paths after the base keep only the changed files under them" (scripts/mutate-changed.sh:36) | scripts/mutate-changed.sh:87 | The new match does not look whether the test has a source of its own, as `isTestOf` does in scripts/changed-statements.core.ts:33-40. **Failing case:** `price.core.ts` and `price.sales.core.ts` both exist, and `price.sales.core.test.ts` loses a line. `scripts/mutate-changed.sh main apps/web/site/src/price.core.ts` prints `--mutate site/src/price.sales.core.ts`, a file nobody asked for. The script of the base ran nothing. No such pair of sources exists in the tree today (searched under `apps`, `scripts`, `packages` and `infra`), and `ci.yml` passes no path, so no current run is wrong. Introduced: this branch; Fix size: one file | FAIL (non-blocking) |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist, the `reviewer` bullets | The revision changes no source file under `apps/` or `infra/`, no `VOCABULARY.md` and no `INVARIANTS.md` | Nothing in scope | PASS |
| B02 | No `any`, no type assertion but `as const` and `as unknown` | `grep -nw any` and `grep -nE '\bas [A-Z{(]'` on `scripts/mutate-changed.test.ts` | No match | PASS |

## C. Tests pass

`<base>` is ebe4bb902de58d83cb468159aed0c531012bcbb6. `scripts/pre-push-passed.sh <base>` printed no gate and exited 1, so the tests were run here. No merge commit lies above the base.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | tooling | `pnpm exec vitest run --changed <base> --coverage --reporter=verbose`: 1 file, 26 tests | 0 | PASS |
| C02 | tooling | `pnpm exec vitest run scripts/mutate-changed.test.ts --reporter=verbose`: the same 26 tests, by name | 0 | PASS |
| C03 | tooling | `pnpm exec tsc --noEmit -p .` at the root, `pnpm exec oxlint scripts/mutate-changed.test.ts` and `bash -n scripts/mutate-changed.sh` | 0 | PASS |
| C04 | applications | not run: the revision changes no file of an application, a package or `infra/` | n/a | PASS |
| C05 | all | The revision adds no `*.utils.ts` | n/a | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 4. A source given by its path is graded when only a part split from its test changed | `grades a source given by its path when only %s changed`, "a part split from its test", scripts/mutate-changed.test.ts:346-356: `expect(calls).toEqual([expect.stringMatching(/--mutate site\/src\/copy\.hook\.ts$/)])`. The part is `copy.pages.hook.test.tsx`, new in the test. The script of the base drops a part by its name, whatever its content (probe of A01), so this line would fail without the change | PASS |
| D02 | 4. The same when its own test changed | Same test, "its test", `copy.hook.test.tsx`. The case the base had is kept | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the revision write to a database or keep state in an application? | `git diff --name-only <base>...HEAD -- *.service.ts *.repository.ts *.controller.ts` prints nothing | PASS |

## Blocking findings

None.

## Non-blocking findings

- A02 — `scripts/mutate-changed.sh <base> price.core.ts` also grades `price.sales.core.ts` when both sources exist and the test of the second changed.

## Notes

- None.

## Verdict: PASS
