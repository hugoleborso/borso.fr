# Technical validation — Friction inventory of PR #609

- Spec: [`../inventory.md`](../inventory.md)
- Plan: none (a kaizen sweep has none by design)
- Branch: claude/lessons-from-pr-609
- Base: 8ea69dfb25f0281bd066d24999281426c92376c6
- Run at: 2026-12-27T04:03:17Z
- Round: 1
- Reviewed: 18d1223725306af2cde94654a0cbe55b071b70d1
- Touched workspaces: @borso-app/pragma (one test file, two `INVARIANTS.md`), root tooling (`scripts/`), `.claude/agents/`, `docs/`

The contract is the inventory. Its `fixed: this pull request`, `dantotsu:` and `knowledge:` decisions are the claims of category A. Rows fixed by a commit of PR #609 (10, 15, 17, 20, 21, 22), the `no-op` rows and the `merge into` rows change nothing in this diff and are left out. No previous report sits beside this one, so this is round 1 on the whole diff `8ea69dfb2...HEAD`. `git rev-list --merges` prints no commit above the base. 0 use cases routed to /visual-validation; out of scope for this report. Probes and logs are in the validator's work folder, and no probe file is left in the tree (`git status --porcelain` prints nothing).

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Row 01, dantotsu the-reset-refused-for-naming-its-checkout | A lone discard that names its checkout is let through on a clean tree: « `git -C <path> status` reads the tree `git -C <path> reset` would change » | scripts/hooks/checks/no-discarding-reset.core.ts:94-97 | `const tracked = world.run('git', [...gitOptions, ...TRACKED_CHANGES, ...paths]);` The hook runs it in the top folder of the caller's checkout (`run: runIn(checkout)`, scripts/hooks/hook-runner.adapter.ts:45 and :55-58), while the command resolves `-C` from the Bash folder. Failing case, played through the live hook on a scratch repository: Bash folder `R/sub`, `R/sub/a.ts` changed and uncommitted, `R` sitting inside the folder of a clean outer repository, command `git -C .. reset --hard` → **passed**, where the reset drops the change of `R` unsaved. The hook read `R/..`, the outer repository. The same input on the hook of the base is **refused**. An agent worktree sits inside the main checkout the same way. Introduced: this branch; Fix size: one file | FAIL (blocking) |
| A02 | Row 01, same file, path form | A lone discard of named paths is let through only when those paths hold no change | scripts/hooks/checks/no-discarding-reset.core.ts:94-97 | Same line. Failing case, live hook: Bash folder `R/sub`, `R/sub/a.ts` changed, `R/a.ts` unchanged, command `git checkout -- a.ts` (and `git restore a.ts`) → **passed**, where the checkout drops `R/sub/a.ts` unsaved. The hook read `R/a.ts`. The base hook passes it too. Introduced: pre-existing (the sweep of PR #549); Fix size: the same change as A01, reading from the folder of the call | FAIL (blocking) |
| A03 | Rows 03 and 04, dantotsu the-test-a-held-by-line-could-not-name | The gate reads a title after any table expression and after `skipIf` / `runIf` | scripts/check-vocabulary-paths.sh:33 | `(^\|[^A-Za-z0-9_.$])(it\|test)\.(each\|skipIf\|runIf)\([^;]*\))\(`. Measured over the 2,433 tracked test files: 22 titles are read that were not, none is lost, and `bash scripts/check-vocabulary-paths.sh` exits 0 | PASS |
| A04 | Rows 03 and 04, same line | A title the reader read before is still read | scripts/check-vocabulary-paths.sh:33 | `\([^;]*\)` is greedy up to the last `)('…'` before the first `;`. Failing case, played on both readers: `it.each(CASES)('refuses a thing named %s', (one) => {` followed by `expect(curry(one)('x')).toBe(1);` → the new reader prints the title `x`, the reader of the base prints `refuses a thing named %s`. A `Held by` line naming that test is then refused with « a test … does not have », the wall the dantotsu removes, and a line naming `x` is accepted. No tracked test has that shape today. Introduced: this branch; Fix size: one line | FAIL (blocking) |
| A05 | Row 03, countermeasure | The rule under Song names the test that fails when songs lose `seeNow` | apps/pragma/api/src/songs/INVARIANTS.md:125 | `Held by: site/src/lib/queries/change-requests.queries.test.tsx › %s sent again names as seen what the phone holds then`. Red probe: `updateSong.seeNow` made to answer `{}` → `× updateSong sent again names as seen what the phone holds then`, the four other requests green. File restored | PASS |
| A06 | Row 03, countermeasure | The rule the task test holds is written in `tasks/INVARIANTS.md` | apps/pragma/api/src/tasks/INVARIANTS.md:31-34 | `- A task change sent again names what the phone holds then, so it is refused in turn when a third member changed the same field since, and taken once the phone drew that change.` with its `Held by` naming apps/pragma/test/two-members.test.ts:475 | PASS |
| A07 | Row 05 | The group of bar tests is named for what its tests share | apps/pragma/site/src/components/molecules/RefusedChangeNotice.test.tsx:225 | `describe('whose message the bar may cut', () => {`. Its five tests each cut or uncut a message (`cuts the whole message after two lines…`, `keeps Show where the message is cut…`) | PASS |
| A08 | Row 06 | `screens.ts` prints « does not scroll » or « moves N px, all through one list » | scripts/browser/screens.ts:42-44 | `const fit = travel === '0' ? 'does not scroll' : \`moves ${travel} px, all through one list\`;` Live run on two static pages: `375x553 does not scroll` on a page that fits, `375x553 moves 2647 px, all through one list` on a page that is one list of 80 rows | PASS |
| A09 | Row 07 | `screens.ts` puts back the window it found | scripts/browser/screens.ts:27 and :46 | `const windowBefore = JSON.parse(browse('eval', '[innerWidth, innerHeight].map(String)'));` and `browse('set', 'viewport', ...windowBefore);`. Live run: `"1000x600"` before, `"1000x600"` after, on both pages | PASS |
| A10 | Row 08 | The entry on a list that scrolls alone is printed on the new sentence | docs/knowledge/a-list-that-scrolls-alone-in-a-page-that-does-not.md:7 | `- 'moves \d+ px, all through one list'`, which matches the line the live run of A08 printed | PASS |
| A11 | Row 09 | The visual validator's definition asks one run per state a row grades | .claude/agents/visual-validator.md:71 | `Each state a row grades gets a run of its own, with each bar, notice or alert the screen can show drawn: a height worked out from another state's run is not a measure` | PASS |
| A12 | Row 24 | The entry on previews gives the `-api` host and the seed | docs/knowledge/driving-previews-with-agent-browser-and-argent.md:142-150 | `The API of a preview has its own host, https://<app>-pr-<number>-api.preview.borso.fr`. `const API_HOSTNAME_SUFFIX = '-api';` at infra/cdk/src/internal/naming.utils.ts:10 | PASS |
| A13 | Row 26 | Standard 11 accepts a unique index as the holder of a uniqueness rule | docs/standards/11-database.md:145-153, docs/standards/04-backend-architecture.md:110-112 | `A uniqueness rule is held by a primary key or by a unique index, never by a check in code.` The file it cites exists (`infra/cdk/src/internal/migration-runner/index-build-jobs.utils.ts`, `describeFailedIndexBuild`, `describeInvalidIndex`) | PASS |
| A14 | Row 26 | No review refuses a unique index for want of an ADR any more (the friction was « refused on a unique index no ADR grants ») | .claude/agents/technical-validator.md:120 | `A unique index does not hold it on Aurora DSQL either, which builds non-primary indexes asynchronously, unless an ADR grants that index, as docs/standards/11-database.md says.` Standard 11 no longer says it. Failing case: a diff that holds a rule with a new `uniqueIndex(` and no ADR → the scale pass of the next review FAILs it as blocking under this sentence, where standard 11 accepts it. The branch edits this file for row 37 and leaves the sentence. Introduced: this branch (the standard changed under it); Fix size: one line | FAIL (blocking) |
| A15 | Row 34 | The quirks entry says the page sends what waited, and that `network route` has no status | docs/knowledge/agent-browser-cli-quirks.md:304-317 | `agent-browser network route --help lists --abort, --body and --allow-origin, and no status (read on agent-browser 0.45.1)`. Read again here: the help of 0.45.1 lists those three options and no other | PASS |
| A16 | Row 36 | The hook says its scan ran in the window of the screenshot and names the script | scripts/hooks/checks/screen-fits.core.ts:79 | `This scan ran in the window of the screenshot, which may be none of the six screens and can show a scroll no device has: confirm it with pnpm exec tsx scripts/browser/screens.ts <folder> first.` | PASS |
| A17 | Row 37 | The validator's definition gives dismissed findings their rows on a revision too | .claude/agents/technical-validator.md:31 | `A round 1 on a revision also gives the dismissed findings of <previous_report> their rows, as round 2 does below.` | PASS |
| A18 | Row 41 | A search agent may read a spec | scripts/hooks/checks/spec-brief-runs-a-skill.core.ts:18 | `if (!SPEC_PATH.test(prompt) \|\| [...VALIDATORS, 'Explore'].includes(agentType)) return PASS;` | PASS |

## B. Code cleanliness

No source file under `apps/` or `infra/` changed, so the checklist is read against the two `INVARIANTS.md`.

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist: « a rule in an `INVARIANTS.md` [is] still true » (01-naming) | both files read in full around the changed rules | songs/INVARIANTS.md:123-125 and tasks/INVARIANTS.md:31-34 state what `seeNow` and the server do. The e2e test of C03 plays the task rule end to end, green | PASS |
| B02 | Standards checklist: « each test named under a rule asserts that rule » (01-naming) | red probe for the song line, read and run for the task line | Song: `expect(requests[request]?.seeNow?.(change, readBand().collections)).toEqual(seen);` at change-requests.queries.test.tsx:1820, red once `updateSong.seeNow` answers `{}`. Task: `expect(phone.refusals()[0]).toMatchObject({ status: 409, body: { error: 'change-conflict', fields: ['title'] } });` at test/two-members.test.ts:514, then `toEqual(['Rent a truck'])` at :523 | PASS |
| B03 | Standards checklist: « a test name states the behaviour and the condition » (10-testing) | the renamed group | `the notice of a refused change > whose message the bar may cut > cuts the whole message after two lines, and gives it whole behind Show` reads as one sentence | PASS |
| B04 | Type assertions limited to `as const` and `as unknown`, no `any` | `grep -nw any` and a grep of ` as ` over the changed `.ts` and `.tsx` files | no line printed | PASS |
| B05 | `bash scripts/check-vocabulary-paths.sh` | run on the branch | exit 0, « every Held by names a test that exists » | PASS |

## C. Tests pass

`scripts/pre-push-passed.sh 8ea69dfb…` printed no gate, so each run below was made.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed 8ea69dfb25f0281bd066d24999281426c92376c6 --coverage --reporter=verbose` — names `site/src/components/molecules/RefusedChangeNotice.test.tsx`, 19 tests | 0 | PASS |
| C02 | @borso-app/pragma, e2e by `--changed` | not run: no api/ or domain/ source file changed, only two `INVARIANTS.md`, which no test imports | n/a | PASS |
| C03 | @borso-app/pragma, the e2e test a changed `Held by` line names | `pnpm --filter @borso-app/pragma run test:e2e test/two-members.test.ts -t "sent again over what a third member" --reporter=verbose` — names `test/two-members.test.ts`, 2 passed | 0 | PASS |
| C04 | root tooling | `pnpm exec vitest run scripts/check-vocabulary-paths.test.ts scripts/hooks/checks/no-discarding-reset.core.test.ts scripts/hooks/checks/spec-brief-runs-a-skill.core.test.ts scripts/hooks/checks/screen-fits.core.test.ts --reporter=verbose` — 4 files, 116 tests | 0 | PASS |
| C05 | @borso-app/pragma and `scripts/`, `*.utils.ts` siblings | a loop over every `*.utils.ts` of both for its `*.utils.test.ts` | none missing | PASS |

## D. Test coverage of spec

Rows 09, 24, 26, 34 and 37 change prose only and have no behaviour to test.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Row 01: a clean checkout named with `-C` lets the discard through, after reading that checkout | `it.each(…)('passes %j, after reading the checkout it names')` at scripts/hooks/checks/no-discarding-reset.core.test.ts:130; `expect(noDiscardingReset.run(bash(command), cleanWorld).kind).toBe('pass');` and `expect(run).toHaveBeenLastCalledWith('git', ['-C', command.split(' ')[2], 'status', …])` at :134-142 | PASS |
| D02 | Row 01: an option the hook cannot read as plain text is still refused | `'still refuses %j, whose tree it has not read'` at no-discarding-reset.core.test.ts:145, with `'git -C "$W" reset --hard'` and `'git -C ../other -c core.x=1 reset --hard'`; `expect(…kind).toBe('refuse')` at :153 | PASS |
| D03 | Row 01: the tree read is the tree the command changes, when the call is sent from a subfolder | (none found). Every test gives a fake `run` and no folder, so `'git -C ../other checkout -- a.ts'` at :132 is green while A01 and A02 pass a real discard. The missing test: a real repository, the call sent from a subfolder, `git -C .. reset --hard` and `git checkout -- a.ts` over a changed `sub/a.ts` → refuse | FAIL (blocking) |
| D04 | Rows 03 and 04: a title under `it.skipIf(…)(` and under a computed table is read | `'reads the title of an it.each after its table, and never a describe title'` at scripts/check-vocabulary-paths.test.ts:346-347; `expect(withTitle('refuses a thing skipped on %s')).toBe(0);` and `expect(withTitle('refuses a thing spread over %s')).toBe(0);` at :360-361 | PASS |
| D05 | Rows 03 and 04: a title read before is still read when the body calls a returned function with a text | (none found). The fixture bodies are all `() => {}`. The missing test is the input of A04 | FAIL (blocking) |
| D06 | Row 05: the group name | **structural:** the name is the `describe` text itself, RefusedChangeNotice.test.tsx:225, printed by the run of C01 | PASS |
| D07 | Rows 06, 07 and 08: the two sentences of `screens.ts`, the window put back, and the trigger that reads the sentence | (none found). `grep -rl screens.ts --include='*.test.ts' scripts` names only `screen-fits.core.test.ts`, which tests the scan. Failing case: reword `moves … px, all through one list` in screens.ts:43 → the knowledge entry of row 08 stops printing and no test turns red. The live run of A08 to A10 is the only proof | FAIL (non-blocking) |
| D08 | Row 36: the sentence the hook adds | (none found). `expect.stringMatching(/^\[screen-fits\][\s\S]*Product invariants/u)` at scripts/hooks/checks/screen-fits.core.test.ts:40 stops before the new sentence, so the test stays green with it removed | FAIL (non-blocking) |
| D09 | Row 41: a search agent that names a spec is let through | `['a search agent, which reads the spec and builds nothing', \`Read ${SPEC} whole.\`, 'Explore']` at scripts/hooks/checks/spec-brief-runs-a-skill.core.test.ts:75; `expect(specBriefRunsASkill.run(buildInput(prompt, subagentType), WORLD)).toBe(PASS);` at :79 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep state? | `git diff 8ea69dfb2...HEAD -G "insert\(\|update\(\|delete\(\|onConflict\|transaction\(" --name-only -- '*.service.ts' '*.repository.ts' '*.controller.ts'` prints no file, and no file under `apps/*/api/src` changes but two `INVARIANTS.md` | PASS |

## Blocking findings

- A01 — `git -C .. reset --hard` sent from a subfolder of a dirty checkout is let through when the folder above belongs to a clean repository. The hook reads `-C` from the top of the checkout, the command from the Bash folder. New on this branch.
- A02 — `git checkout -- a.ts` and `git restore a.ts` sent from a subfolder are let through over a changed `sub/a.ts`, because the hook reads `a.ts` at the top of the checkout. Older than this branch, same cause and same fix as A01.
- A04 — the new title reader takes `x` for the title of `it.each(CASES)('refuses a thing named %s', (one) => { expect(curry(one)('x')).toBe(1);`, a title the reader of the base read.
- A14 — `.claude/agents/technical-validator.md:120` still refuses a unique index with no ADR and cites standard 11 for it, which now says the opposite.
- D03 — no test sends a discard from a subfolder of a real repository.
- D05 — no test holds a title whose body calls a returned function with a text.

## Non-blocking findings

- D07 — `screens.ts` has no test, so the sentence the knowledge trigger of row 08 reads is tied to it by nothing.
- D08 — the test of the `screen-fits` message stops before the sentence row 36 adds.

## Notes

- `docs/standards/04-backend-architecture.md:343-346`, the `reviewer` bullet of the scale pass, still reads « held by a primary key or a single conditional write ». Should it name the unique index that line 110 of the same file now accepts?
- The blueprints `repository-write-refused-by-the-primary-key` (apps/banana-rush/api/src/games/games.repository.ts:241) and `schema-identity-free-of-database-constraints` (games.schema.ts:21) still say a unique index « does not refuse a duplicate the moment it is written ». That stays true while a build runs. Should they say the deploy now waits for it?
- `no-discarding-reset.core.ts:108-110` runs `git status` for every discard of a command before it looks at `saved === command` or at the number of spans, so the saved form the hook itself offers, and a chained command, each pay a read whose answer is not used. Is that wanted?
- `screens.ts` prints « does not scroll » from the travel of the page alone. A page that stays still around a list that scrolls inside it prints the same words. Is « the page does not scroll » what its reader should take from it?
- `docs/knowledge/an-insert-cancelled-on-a-conflict-returns-no-row.md` answers no row of the inventory by name. Its facts hold: `transitions.repository.ts:70-72` reads `first.length` after `onConflictDoNothing`. Its trigger `onConflictDoNothing\(` matches any output that shows such a call. Is that as wide as intended?
- Rows 11 to 14, 16, 18, 19, 23, 25, 27 to 33, 35, 38 to 40 and 42 are `no-op` or direction and were not graded.

## Verdict: FAIL
