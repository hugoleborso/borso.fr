# Technical validation — The meander line and its cards stay inside their borders

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1 change, no plan by design)
- Branch: claude/talos-rail-borders
- Base: 41047dfba3924c527d732a4bc9291d214e09ac82
- Run at: 2026-12-14T16:43:40Z
- Round: 2
- Reviewed: 6861a09ba84bdb5d66a78d1bf2819aa04cce376b
- Touched workspaces: @borso-app/talos (site only)

Round 2 reads `git diff ddc9d5c034da5724dc96a163d19ce2b4e5a7e3b6..HEAD`, the `Reviewed:` SHA of round 1. Its code changes are two files: `apps/talos/site/src/components/atoms/MeanderRail.tsx` (one line, the `data-meander-line` attribute now carries the stretch) and `apps/talos/site/src/App.todo.test.tsx` (two assertion blocks). The rest is the round-1 report, the visual-validation report and kaizen log lines. No new scope, so categories A and D are not re-walked beyond the round-1 blocking rows. No commit after the reviewed SHA dismisses a round-1 finding (`git log ddc9d5c0..HEAD --format=%B` read in full).

7 use cases routed to /visual-validation; out of scope for this report (unchanged from round 1).

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A13 | B2, B3, B7 | Exposing the stretch in the DOM leaves the line's shape unchanged | apps/talos/site/src/components/atoms/MeanderRail.tsx:44-46 | `{span === null ? null : (` / `<span` / `data-meander-line={stretch}`; the class list built from `STRETCH_SPAN[stretch]` is untouched, and `only` still renders no line element | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | D04 (« Par sujet » counts todos plus commitments as one line) | `6861a09b` apps/talos/site/src/App.todo.test.tsx:258-265, `expect(stretches[0]).toStrictEqual(['first', 'middle', 'last']);` on « Revue Atlas » (two todos then one commitment). Probe: TodoTopics.tsx:75 changed to `selectMeanderStretch(index, group.todos.length)` → the test « groups by subject with the weather, … » fails, 1 failed / 10 passed. File restored | PASS |
| R02 | D05 (B2 on the last of a topic's rows, whether a todo or a commitment) | `6861a09b` App.todo.test.tsx:266, `expect(stretches[2]?.at(-1)).toBe('last');` on « Sans sujet », whose last row is the commitment « Camille · Renvoyer le contrat ». Probe: TodoTopics.tsx:99 set to `stretch: 'middle'` → the same test fails, 1 failed / 10 passed. File restored. The todo-last half is covered structurally, see D07 | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B17 | Lint clean | `pnpm exec oxlint --type-aware apps/talos/site/src/App.todo.test.tsx apps/talos/site/src/components/atoms/MeanderRail.tsx` | exit 0, no output | PASS |
| B18 | No `any`, assertions limited to `as const` / `as unknown`, no `useEffect` | `grep -nP '\bany\b\|\bas (?!const\|unknown)\w\|\buseEffect\('` on MeanderRail.tsx | none found (exit 1) | PASS |
| B19 | Names carry intent, no single-letter locals | read the diff | `stretches`, `section`, `row`; none found | PASS |
| B20 | `noUncheckedIndexedAccess` honoured | read the diff | `stretches[2]?.at(-1)` guards the index; `row.querySelector(…)?.getAttribute(…) ?? null` | PASS |
| B21 | Standards 10: "a test name states the behaviour and the condition" | read App.todo.test.tsx:182 and :226 | The stretch assertions (:212-217, :258-266) ride inside `it('groups the todos by moment, overdue first with its red line, …'` and `it('groups by subject with the weather, the awaited commitments under their topic, then the loose ones'`; neither title says where the line ends. A failure reports a grouping test, not "the line ends at the last station of a topic". Introduced: this branch; Fix size: one file | FAIL (non-blocking) |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C05 | @borso-app/talos | `pnpm --filter @borso-app/talos exec vitest run --project core --changed ddc9d5c034da5724dc96a163d19ce2b4e5a7e3b6 --coverage --reporter=verbose` | 0. 9 files, 85 tests passed, named including `site/src/App.todo.test.tsx` (10), `site/src/components/organisms/TodoTopics.test.tsx`, `site/src/components/molecules/TodoRow.test.tsx`, `site/src/App.test.tsx` | PASS |
| C06 | @borso-app/talos | e2e | not run: no api/ or domain/ file changed | PASS |
| C07 | @borso-app/talos | mutation | not run: no `.core`, `.utils` or `.adapter` file changed since the reviewed SHA (MeanderRail.tsx is an atom, App.todo.test.tsx an app test) | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D06 | B2 in « Par moment »: a two-row group starts at the first station and ends at the last | `it('groups the todos by moment, …'` at apps/talos/site/src/App.todo.test.tsx:182; fails at `).toStrictEqual(['first', 'last']);` (:217) on « Sans date » | PASS |
| D07 | B7: B2 applies when a topic's last row is a todo (no commitments after it) | **structural:** every todo of a topic gets its stretch from one expression, `stretch: selectMeanderStretch(index, group.todos.length + group.awaited.length),` (TodoTopics.tsx:75), pinned in the DOM for indexes 0 and 1 by App.todo.test.tsx:265, and `selectMeanderStretch(count - 1, count)` returning `'last'` is pinned by today-agenda.core.test.ts:18. No fixture renders a topic ending on a todo, see Notes | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E02 | none | Does the round-2 diff write to a database or keep state? | `git diff ddc9d5c0..HEAD --stat` lists only a site atom, a site test, and docs; no service, repository, controller, `api/` or `domain/` file, and no module-level variable added | PASS |

## Blocking findings

- none

## Non-blocking findings

- B21 — the stretch assertions sit in grouping tests whose titles do not name the line ending at the last station.

## Notes

- D07: a probe forcing `'middle'` on the last todo of a topic without commitments (TodoTopics.tsx:75, special-cased on `group.awaited.length === 0`) left all 11 tests of App.todo.test.tsx and TodoTopics.test.tsx passing. Only a branch written for that case would break it, so the row is structural. Should « Serre » or another fixture topic hold one todo and no commitment so the DOM pins it too?
- Round-1 notes on `MeanderStretch` duplicated beside `AgendaMeanderStretch`, the shared 20 px station centre, and the DayTodos / WeekLoadPanel wiring with no DOM test are unchanged; no new reading.
- Every probe file was restored with `git checkout HEAD -- apps/talos/site/src/components/organisms/TodoTopics.tsx`; `git status --short` printed nothing before this report was written.

## Verdict: PASS
