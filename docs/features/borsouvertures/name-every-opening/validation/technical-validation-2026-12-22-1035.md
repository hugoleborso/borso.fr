# Technical validation — Name every opening of a played game

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1)
- Branch: claude/lessons-from-pr-552
- Base: e7c30cdbdc9a64e47b2b80a5e1554c1b15ff6b86
- Run at: 2026-12-22T10:39:00+00:00
- Round: 2
- Reviewed: 728c2879e833d97b586b0153c71afb7b920b7366
- Touched workspaces: @borso-app/borsouvertures

This round reads only `e8350006a0058121f0d7c2a972ad7ef4a1fafa0a..728c2879e833d97b586b0153c71afb7b920b7366`. Paths under `site/`, `scripts/` and `VOCABULARY.md` are relative to `apps/borsouvertures/`.

The fix commits add two claims to the spec: the failure path of behaviour 6, and behaviour 7. Only those two are walked in categories A and D.

2 use cases routed to /visual-validation; out of scope for this report. They are the full name wrapping on the page of a game, and the one-line name on the list.

"Probed" means a temporary edit run in this worktree and restored afterwards.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Data shape | The file is `untrained-openings.json`, written by the build script | scripts/build-openings.ts:39, 200 | `path.resolve('site/src/openings/untrained-openings.json')` then `writeFile(UNTRAINED_OUTPUT_PATH, …)`. Git reports the file as a 100 % rename, so its content is the one round 1 checked. No source, config or README line still names the old file | PASS |
| A02 | Behaviours 5 and 6 | After the rename, still a separate download and part of the installed app | vite.config.ts, `globPatterns` | `pnpm run build` exits 0, emits `untrained-openings-BURLC3Xb.js` (22.89 kB compressed), and `dist/sw.js` lists it in the precache | PASS |
| A03 | Behaviour 6 | When the file cannot load, the names of the 20 trained openings stay | site/src/games/game-openings.setup.ts:12-15 | `} catch (error) {` … `return [];`, then `return buildOpeningIndex([...openings, ...untrainedOpenings]);` | PASS |
| A04 | Behaviour 6 | The failure reaches Sentry | site/src/games/game-openings.setup.ts:13 | `reportTaggedError(error, { source: 'untrained-openings' });`, which calls `Sentry.captureException(error, { tags })` in `error-reporting.adapter.ts` | PASS |
| A05 | Behaviour 7 | The page of a game no longer cuts the name | site/src/components/molecules/GameHeader.tsx:34 | `<p className="text-sm leading-5">{opening.name ?? t('games.row.no-opening')}</p>`, with `truncate` removed. The drawn result is routed to /visual-validation | PASS |
| A06 | Behaviour 7 | The list keeps one line per name, cut with an ellipsis | site/src/components/molecules/GameRow.tsx:55 | `<span className="text-sm leading-5 truncate">`, unchanged by this branch | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | D07: no test holds "names already right stay the same" | `728c2879e` site/src/openings-lookup/opening-lookup.core.test.ts:135, `leaves every name the trained openings give`. It compares the 2313 trained positions with and without the new file and asserts `expect(renamed).toEqual([])`. Probed with round 1's failing case, a longer name added on the Ruy Lopez position: this test fails, 1 of 20 | PASS |
| R02 | B04: "Other openings" had two opposite meanings | `728c2879e` renames the file and the build script's variables to `untrained`. VOCABULARY.md:297 reads "from `untrained-openings.json`", and "Other openings" now names only the Progress row | PASS |
| R03 | B05: the *Replayed line* definition was no longer true | `728c2879e` VOCABULARY.md:420, "A line of the shipped book, or of the untrained openings, with each of its positions." | PASS |

No commit message after the round-1 SHA dismisses a finding.

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 6 changed `.ts` and `.tsx` files | exit 0, no output | PASS |
| B02 | Only `as const` and `as unknown`, no `any` | `grep -nP` on the same files | The only matches are `expect.any(Error)` and two test titles | PASS |
| B03 | Typecheck | `pnpm --filter @borso-app/borsouvertures run typecheck` | exit 0 | PASS |
| B04 | Standards checklist | `reviewer` bullets, on the changed source files and `VOCABULARY.md` | No finding on the lines this round changed | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/borsouvertures | `pnpm --filter @borso-app/borsouvertures exec vitest run --project core --changed e8350006a0058121f0d7c2a972ad7ef4a1fafa0a --coverage --reporter=verbose`: 26 files, 152 tests. It names `game-openings.setup.test.ts` and `opening-lookup.core.test.ts`. The coverage table is empty, 0 of 0 statements | 0 | PASS |
| C02 | @borso-app/borsouvertures | e2e: not run: no api/ or domain/ file changed | n/a | PASS |
| C03 | @borso-app/borsouvertures | `scripts/mutate-changed.sh e8350006a0058121f0d7c2a972ad7ef4a1fafa0a apps/borsouvertures`: 26 mutants tested, 26 killed | 0 | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 3. A position one of the 20 openings names keeps that name | See R01 | PASS |
| D02 | 6. When the file cannot load, the trained names stay | `still names the trained openings when the other names cannot load, and reports it` at site/src/games/game-openings.setup.test.ts:12. The JSON import throws, and the test asserts `expect(openingByPositionKey.size).toBe(2313)` | PASS |
| D03 | 6. The failure reaches Sentry | Same test, `expect(reportTaggedError).toHaveBeenCalledExactlyOnceWith(expect.any(Error), { source: 'untrained-openings' })`. Probed with the report line removed: the test fails | PASS |
| D04 | 7. The page of a game shows the full name, on as many lines as it needs | routed to /visual-validation | n/a |
| D05 | 7. The list keeps one line per name, cut with an ellipsis | routed to /visual-validation | n/a |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None | Does the fix write to a database or add server state? | `git diff --name-status` since the round-1 SHA lists no `*.service.ts`, `*.repository.ts`, `*.controller.ts` or `api/` file. The module-level `indexRequest` holder predates the fix and lives in one browser tab | PASS |

## Blocking findings

None.

## Non-blocking findings

None.

## Notes

- The committed visual report (`visual-validation-2026-12-22-1027.md`) ends on FAIL for its row D1, the cut name on the page of a game. Commit `31d3862e3` removes the class that cut it, but that report holds no check made after the fix. Has the page been looked at again at 375 px?
- After a failed load, the trained names stay until the page reloads, because `indexRequest.pending` keeps the first result. The spec asks for no retry.
- The coverage table is empty because the fix changed no gated source file, only a test of one. Round 1 measured 100 % on the gated files.
- The two round-1 notes on `THIRD_PARTY_NOTICES.md` and on a failed download are both answered by the fix.

## Verdict: PASS
