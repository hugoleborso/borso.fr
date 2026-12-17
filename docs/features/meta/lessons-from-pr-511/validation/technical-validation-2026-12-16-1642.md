# Technical validation — Lessons from PR #511

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (kaizen sweep)
- Branch: claude/lessons-from-pr-511
- Base: ddc41e74d5411b66109a056cb39217e07d917af3
- Run at: 2026-12-16T16:47:35Z
- Round: 1
- Reviewed: 11295c1a9fc9c7338788b544fd1ffc4fde43fbc6
- Touched workspaces: @borso-app/last-loop-lepin (api `__test/` seed), root tooling (`scripts/hooks/`)

The spec is in the short form. Category A takes its rows from the three *Behaviour* bullets and the *Data shape* line, plus the inventory's `fixed:` decisions the *Goal* points to (rows 01, 11, 25). Dantotsu, knowledge and no-op rows of the inventory are documents, not code, and get no row. 0 use cases routed to /visual-validation; out of scope for this report. `git rev-list --merges <base>..HEAD` printed nothing, so the diff is the feature's own.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Data shape | `SAMPLE_GPX.trackJson` gains `pointElevations: number[]`, one per point, as `edition.schema.ts` requires | apps/last-loop-lepin/api/src/__test/test-seed.service.ts:57-65; apps/last-loop-lepin/api/src/edition/edition.schema.ts:37-39 | `points: [ … 5 entries … ],` / `pointElevations: [450, 530, 700, 610, 450],`; schema: `trackJson.pointElevations.length === trackJson.points.length` (5 = 5) | PASS |
| A02 | Behaviour 1 | Every seed fixture's edition carries altitudes | test-seed.service.ts:84, 100, 155-156 | `gpx: SAMPLE_GPX,` in `buildFixtureEdition`, called by `applyRaceFixture` (`seedEdition(buildFixtureEdition(plan.raceWindow))`) for the three race fixtures and by the registration fixture. Probe (deleted): seeding `race-down-to-one-survivor`, `race-finished` and `registration-open` then `findEditionBySlug` read back `[450,530,700,610,450]` each time | PASS |
| A03 | Behaviour 1 | The gain of the five altitudes, 250 m, equals `elevationGainMeters` | test-seed.service.ts:55, 65; apps/last-loop-lepin/api/src/helpers/geo/geo.core.ts:20-38 | `elevationGainMeters: 250,`; rises 450→530 (+80) and 530→700 (+170), both above the 3 m noise floor of `smoothedElevationGainMeters`. Probe: `smoothedElevationGainMeters(pointElevations)` returned 250 for each fixture | PASS |
| A04 | Behaviour 2 | `worktree-agent-starts-on-branch` refuses a worktree dispatch of a `*-validator` while `git status --porcelain` lists a change outside `docs/kaizen/` | scripts/hooks/checks/worktree-agent-starts-on-branch.core.ts:13-15, 27-34 | `const isValidator = String(toolInput['subagent_type']).endsWith('-validator');` / `const unseen = isValidator ? listUncommitted(git('status', '--porcelain').stdout) : [];` / `if (unseen.length > 0) { return refuse(RULE, …` | PASS |
| A05 | Behaviour 2 | … and lists those changes | worktree-agent-starts-on-branch.core.ts:30-33 | `` `The agent's worktree is reset onto ${commit} and cannot see these changes. …`, `` / `...unseen,` | PASS |
| A06 | Behaviour 2 | Other agents pass | worktree-agent-starts-on-branch.core.ts:27-28 | `isValidator ? … : []`, so a non-validator never reads the status and falls through to the existing brief check | PASS |
| A07 | Behaviour 2 | A friction log alone passes | worktree-agent-starts-on-branch.core.ts:14 | `.filter((line) => line !== '' && !line.includes(' docs/kaizen/'))` | PASS |
| A08 | Behaviour 3 | `screens-shown` behaves as before | scripts/hooks/checks/screens-shown.core.ts:143-180 | `readCreatedHead` inlined into `listCreatedHeads` with the same guard (`if (!isRecord(block) \|\| block['type'] !== 'tool_use') return [];`) and the same head slice; `const branch = heads.length === 0 ? null : readBranch(world);` keeps `readBranch` uncalled when no pull request was created, as the removed early `return false` did. No test of the file changed, all 37 pass, mutation score 100 | PASS |
| A09 | Behaviour 3 | Its pull-request head lookup is shorter | screens-shown.core.ts | `git diff --stat`: `12 insertions(+), 25 deletions(-)`; `readCreatedHead` and `readAt` removed | PASS |
| A10 | Out of scope | No site file changes | `git diff --name-status` | No path under `apps/*/site/` in the diff | PASS |
| A11 | Inventory 11 `fixed:` | The rule on disabled submits is added to the forms standard | docs/standards/06-data-fetching.md:160-166 | `A submit button the form disables says why, in a line beside it, while it is disabled.` | PASS |
| A12 | Inventory 25 `fixed:` | `/visual-validation` step 4a says to end the turn | .claude/skills/visual-validation/SKILL.md:76-79 | `4a. **Wait by ending the turn.** … A shell loop that sleeps until the report appears holds the turn for nothing.` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the four changed code files | exit 0, no output | PASS |
| B02 | Types and knip | `pnpm run typecheck:tooling`, `pnpm --filter @borso-app/last-loop-lepin run typecheck`, `pnpm exec knip` | exit 0, 0, 0 | PASS |
| B03 | No abbreviations / 1-letter locals; names carry intent | read in full | `listUncommitted`, `unseen`, `isValidator`, `input`, `call`, `branch`; none abbreviated | PASS |
| B04 | Magic numbers named | read in full | The five altitudes carry `// eslint-disable-next-line no-magic-numbers -- seed data: one altitude in metres per point above, rising 250 m as elevationGainMeters says` at test-seed.service.ts:64, a reason a reader can check (standards 12 `reviewer` bullet) | PASS |
| B05 | No `any`, assertions limited to `as const` / `as unknown` | `grep -nP '\bany\b'` and ` as ` on the changed files | only English prose matches inside string literals (worktree-agent-starts-on-branch.core.ts:7, screens-shown.core.ts:44, 47, 109) | PASS |
| B06 | `noUncheckedIndexedAccess` | read in full | `const [after, before] = moves.map(…)` at screens-shown.core.ts:148 is the same destructuring the base had, passed to `isCommentOnlyEdit`, and `tsc` passes | PASS |
| B07 | `useEffect` | `grep -nE '\buseEffect\('` | none found | PASS |
| B08 | Standards 01: a comment documents what the code cannot say | read in full | The removed `Stryker disable` on the inlined guard went with it, and mutation now kills that mutant (378 killed, 0 survived), so no stale disable is left | PASS |
| B09 | Standards 10: a test name states the behaviour and the condition | read the three new tests | `'refuses while the checkout holds a change the reset worktree would not see'`, `'lets the friction log stay uncommitted, …'`, `'leaves an agent that is not a validator free to start over uncommitted work'` | PASS |
| B10 | Refusal text names the step to follow | worktree-agent-starts-on-branch.core.ts:31 | `` `… Commit them first, as /visual-validation step 0 says:` ``. A `technical-validator` dispatch over an uncommitted change gets this line, while its own rule is `/technical-validation` step 7 (`Commit first: it reviews only what is committed.`), and `/visual-validation` step 0 reads `**Push the branch first.**`. Introduced: this branch; Fix size: one line | FAIL (non-blocking) |
| B11 | Standards 00: a rule's enforcement comes last and names what fails when someone breaks it (`docs/standards/00-principles.md:16-19`) | docs/standards/06-data-fetching.md:160-166 and its `## Enforced by` at :280 | The new disabled-submit rule gets no bullet under `## Enforced by`, not even `reviewer`. The technical validator walks only `reviewer` bullets, so a future pull request that adds `<button disabled={!isComplete}>` with no reason line passes every gate and every review. Introduced: this branch; Fix size: one line | FAIL (non-blocking) |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin (core) | `pnpm --filter @borso-app/last-loop-lepin exec vitest run --project core --changed ddc41e74d5411b66109a056cb39217e07d917af3 --coverage --reporter=verbose` | 0, `No test files found`: the only app file changed is `api/src/__test/test-seed.service.ts`, which only back-e2e tests import. C02 runs its tests | PASS |
| C02 | @borso-app/last-loop-lepin (back-e2e) | `pnpm --filter @borso-app/last-loop-lepin run test:e2e --changed ddc41e74d5411b66109a056cb39217e07d917af3 --reporter=verbose` | 0, 18 files, 199 tests, including `api/src/__test/test-seed.controller.test.ts` (6 tests) and `api/src/app.test.ts` | PASS |
| C03 | root tooling | `pnpm exec vitest run scripts/hooks --reporter=verbose` | 0, 41 files, 677 tests, including `worktree-agent-starts-on-branch.core.test.ts` (10) and `screens-shown.core.test.ts` | PASS |
| C04 | root tooling, coverage | `pnpm exec vitest run --changed ddc41e74d5411b66109a056cb39217e07d917af3 --coverage --reporter=verbose` | 0, 2 files, 48 tests; `screens-shown.core.ts` and `worktree-agent-starts-on-branch.core.ts` at 100/100/100/100 | PASS |
| C05 | mutation | `scripts/mutate-changed.sh ddc41e74d5411b66109a056cb39217e07d917af3 scripts/hooks` | 0; 378 killed, 0 survived (`screens-shown.core.ts` 291, `worktree-agent-starts-on-branch.core.ts` 87), score 100 | PASS |
| C06 | `*.utils.ts` siblings | `find apps/last-loop-lepin scripts -name '*.utils.ts'`, each checked for `*.utils.test.ts` | 33 found, 0 missing | PASS |

No lockfile or catalog change.

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Every seed fixture's edition carries altitudes | (none found). `test-seed.controller.test.ts:48-55` seeds `race-down-to-one-survivor` and asserts only `expect(edition).not.toBeNull()` and the runner count. Failing case: delete `pointElevations` from `SAMPLE_GPX` at test-seed.service.ts:65, and every test stays green (inventory row 01 records that a track with no altitudes shows the unavailable message) | FAIL (blocking) |
| D02 | The gain of the five altitudes equals the seed's `elevationGainMeters` | (none found). Failing case: change `elevationGainMeters: 250` at test-seed.service.ts:55 to 300, or one altitude, and no test fails, though the spec says the two are equal. A back-e2e test that seeds each fixture and asserts `smoothedElevationGainMeters(edition.gpx.trackJson.pointElevations)` equals `edition.gpx.elevationGainMeters` closes D01 and D02 (the probe this review ran and deleted did exactly that, and passed) | FAIL (blocking) |
| D03 | A `*-validator` worktree dispatch is refused while a change outside `docs/kaizen/` is uncommitted | `it('refuses while the checkout holds a change the reset worktree would not see', …)` at scripts/hooks/checks/worktree-agent-starts-on-branch.core.test.ts:131, `subagent_type: 'visual-validator'`; assertion :143 `expect(verdict).toEqual({ kind: 'refuse', … summary: 'a worktree agent would start without uncommitted changes', …` | PASS |
| D04 | … and the refusal lists those changes, without the kaizen line | same test, :143-153, `lines` holds `${TAG}  M docs/features/app/slug/spec/spec.md` … `${TAG}  M c.ts` and not ` M docs/kaizen/claude/feature.md`, which the status fed in | PASS |
| D05 | Other agents pass over uncommitted work | `it('leaves an agent that is not a validator free to start over uncommitted work', …)` at :173, `subagent_type: 'general-purpose'`, status ` M apps/app/site/src/main.tsx`; assertion :181-186 `.toBe(PASS)` | PASS |
| D06 | A friction log alone passes | `it('lets the friction log stay uncommitted, …')` at :157, `subagent_type: 'technical-validator'`, status ` M docs/kaizen/claude/feature.md`; assertion :165-170 `.toBe(PASS)` | PASS |
| D07 | `screens-shown` behaves as before | The pre-existing suite, unchanged by the branch, passes in full, including `'lets a push end when the pull request opened earlier in the session is another branch, …'` at screens-shown.core.test.ts:245 and `'lets a push end before any pull request exists, …'` at :252; mutation 291 killed, 0 survived on the rewritten file | PASS |
| D08 | Its head lookup is shorter | **structural:** screens-shown.core.ts lost `readCreatedHead` and `readAt`, net 13 lines fewer (`git diff --stat`) | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Whole diff | Does the diff add or change a write path or per-process state? | `git diff <base>...HEAD -- '*.service.ts' '*.repository.ts' '*.controller.ts' '*.core.ts'` shows one constant added to `SAMPLE_GPX` in the test-only seed service and two pure hook checks. No `insert(`, `update(`, `delete(`, `onConflict`, `transaction(`, and no new module-level `let`, `Map` or `Set` | PASS |

## Blocking findings

- D01 — No test asserts that a seeded edition carries `pointElevations`, so removing them from `SAMPLE_GPX` passes every gate.
- D02 — No test asserts that the seed's altitudes add up to its `elevationGainMeters`, so the two can drift apart unnoticed.

## Non-blocking findings

- B10 — The refusal tells a `technical-validator` dispatch to commit "as /visual-validation step 0 says", a step about pushing in the other skill.
- B11 — The new disabled-submit rule in `docs/standards/06-data-fetching.md` has no `## Enforced by` bullet, so no reviewer reads it.

## Notes

- Question: `listUncommitted` drops any porcelain line containing ` docs/kaizen/`. A rename line such as `R  docs/kaizen/old.md -> apps/x/site/a.tsx` would be dropped with it. Is that path ever produced in practice? No session renames a friction log, so this stays a question.
- Question: the hook runs `git status --porcelain` in the main checkout, which lists untracked files not in `.gitignore`. A validator's evidence lands in `validation/.pending-upload/`, which `.gitignore:83` covers, so the recheck flow passes. Would any other untracked output a session leaves in the checkout between two validator runs (a copied report not yet committed) be refused on purpose? The skills say to commit first, so the refusal matches them.

## Verdict: FAIL
