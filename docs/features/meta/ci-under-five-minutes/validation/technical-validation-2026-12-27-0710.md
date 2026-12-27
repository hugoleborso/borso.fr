# Technical validation — A pull request hears back in five minutes, and is checked as much

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1)
- Branch: claude/ci-under-five-minutes
- Base: ef3c5a2e81aa23cc7b3e53dabbc3b16c7f53caa0
- Run at: 2026-12-27T07:06:35Z
- Round: 1
- Reviewed: 19cacce47fe190a1970836cdb627d23d7695fe0f
- Touched workspaces: @borso-app/archipel

This round reads the revision made since [`technical-validation-2026-12-27-0652.md`](technical-validation-2026-12-27-0652.md), a round 1 that passed. The revision is one commit, `19cacce47`. It changes two test helpers of Archipel, `board-opening.test-utils.ts` and `opened-boards.test-utils.ts`, and commits that report and a hook count. Only behaviour 1 of the spec is touched. The other rows stand in the earlier reports. The commit message dismisses finding A02 of the previous report, which has its row below. 0 use cases routed to /visual-validation.

"Tightened probe" below runs the six `opened-boards` files with the helpers of the base, then with those of HEAD, after the same limits are made stricter in both. It compares the verdict of each of the 150 cases by title.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 1 | "Every test that ran before still runs" | apps/archipel/site/src/components/organisms/opened-boards.test-utils.ts:126-211 | The five `it` blocks keep their titles, such as `it('shows every tile, number and port whole and clear, with no piece'`. Run on both sides: 150 cases and the same 150 titles, all green | PASS |
| A02 | 1 | "with the same assertions or stricter ones", now that a board is measured once for several tables | apps/archipel/site/src/components/organisms/board-opening.test-utils.ts:158-185 | A result is reused only for a scene that is deeply equal, the same list of frames and the same question: `SCENES.find((known) => isDeepStrictEqual(known, scene))`, then `ofFrames.get(question) ?? frames.flatMap(list)`. The question names all else the measure reads, the piece and the corner (`${sprite} on corner ${corner}`) or the list of pieces (`${pieces.join()} cut`). Tightened probe, no verdict differs in any of its runs: covered depths, 46 cases fail on both sides; cut pieces, 20 and 20; both with a stricter pirate limit, 66 and 66; the pirate alone, at 3 px, none on either side, and at 0 px from a scale of 10, 2 and 2 | PASS |
| A03 | 1 | The limits themselves did not move | opened-boards.test-utils.ts:39, 98-124 | `READABLE_PIRATE` and `ROUNDING` are unchanged. `most <= 0 ? [] : […]` replaces `expect(most).toBeLessThanOrEqual(0)`, and `most < ROUNDING ? [] : […]` replaces `toBeLessThan(ROUNDING)`. A `NaN` is still a fault in both | PASS |

## Dismissed findings of the previous report

| # | Row | Reason given | Check | Verdict |
|---|---|---|---|---|
| R01 | A02 of `technical-validation-2026-12-27-0652.md` | `19cacce47`: "naming a source by its path may also grade a source beside it. That grades more, never less." | The awk of scripts/mutate-changed.sh:81-88 only adds `split_from == scope` to the matches it had. Probed in a throwaway repository holding `price.core.ts`, `price.sales.core.ts` and their tests, with the script before `ef3c5a2e8` and the one of HEAD, over six cases of changed file and path. HEAD printed every file the older script printed, each time. It added `price.sales.core.ts` in the three cases given the path `price.core.ts`, and nothing in the three others | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist, the `reviewer` bullets | The revision changes no source file of an application outside tests, no `VOCABULARY.md` and no `INVARIANTS.md` | Nothing in scope. The two helpers were read in full all the same, with no finding | PASS |
| B02 | No `any`, no type assertion but `as const` and `as unknown` | `grep -nw any` and `grep -nE '\bas [A-Za-z{(]'` on both helpers | Only `as const` | PASS |

## C. Tests pass

`<base>` is ef3c5a2e81aa23cc7b3e53dabbc3b16c7f53caa0. `scripts/pre-push-passed.sh <base>` printed no gate and exited 1, so the tests were run here. No merge commit lies above the base.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/archipel, core | `pnpm --filter @borso-app/archipel run test:core --changed <base> --coverage --reporter=verbose`. It names the six `opened-boards.*.test.ts` files, with their 150 cases, and `board-opening.core.test.ts`. The coverage table is empty, because the revision changes no gated file | 0 | PASS |
| C02 | @borso-app/archipel, e2e | not run: no api/ or domain/ file changed | n/a | PASS |
| C03 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run typecheck`, then `pnpm exec oxlint` and `pnpm exec oxfmt --check` on both helpers | 0 | PASS |
| C04 | @borso-app/archipel | The revision adds no `*.utils.ts` | n/a | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 1. A board with a fault still fails each table that opens on it | `shows every tile, number and port whole and clear, with no piece`, `keeps them so with a %s on one, then the other, served corner`, `moors each port clear of the pirate wherever the board is large enough` and `cuts no piece and no brass disc under a chosen one, wherever it may stand`, opened-boards.test-utils.ts:161-209. Each ends on `expect(faults).toEqual([])`, run by every table on the shared list. The tightened probe of A02 shows them fail for the same tables as before | PASS |
| D02 | 1. A board of a game under way is still measured for each table | `keeps them so among the pieces of a game under way`, opened-boards.test-utils.ts:194-198: `expect(faults).toEqual([])`, over `frames.flatMap((frame) => listFaults(scene, frame))`, unchanged | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the revision write to a database or keep state in an application? | `git diff --name-only <base>...HEAD -- *.service.ts *.repository.ts *.controller.ts` prints nothing. The new module-level maps live in test helpers | PASS |

## Blocking findings

None.

## Non-blocking findings

None.

## Notes

- The commit message says 89 of 150 cases fail on both sides with four limits tightened. It does not name the limits, so that count was not reproduced. The probe of A02 used limits of its own and reached the same conclusion.

## Verdict: PASS
