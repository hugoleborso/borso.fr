# Technical validation — Lessons from PR #580

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (kaizen sweep)
- Branch: claude/lessons-from-pr-580
- Base: 6f46ed53666dacda116a4358ca97595bf7365465
- Run at: 2026-12-25T13:15:00Z
- Round: 1
- Reviewed: 262ffd9a2d94ea88050169682f88732594823c03
- Touched workspaces: @borso-app/archipel, repository root (`scripts/`, `lint-rules/`)

Every behaviour of the spec works in the code. Three of them have no test that fails when they stop working, each shown by a mutation that left the suite green. 0 use cases routed to /visual-validation. The spec is in the short form, so its rows come from *Behaviour*.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 1 | Plays the seeds from the given one until a game shows the case, throws after 20 | apps/archipel/api/src/bots/bot-game.test-utils.ts:35, 304-308 | `for (let tried = 0; tried < SEEDS_TRIED; tried += 1)` … `seed: options.seed + tried` … `throw new Error(`. A temporary probe counted 20 games, from seed 7 to seed 26, then the throw | PASS |
| A02 | 1 | The statistics tests and the city-expansion tests that need a case use it | game-statistics.core.test.ts:29, 40; bot-policy.core.test.ts:530, 548, 561 | `(game) => countHeldAwards(game) === 0 && hasPlayed(game, 'trade-with-bank')` | PASS |
| A03 | 2 | `listCopies` replaces the copies in the two game players | game-fixture.test-utils.ts:25; bot-game.test-utils.ts:79, 121, 144, 154, 172; combination-game.test-utils.ts:92, 106, 133, 301 | `return keys.flatMap((key) => Array.from({ length: readCount(counts, key) }, () => key));` No other copy is left in either file | PASS |
| A04 | 2 | Same games for the same seed | same | A temporary probe compared the base's players with the branch's: records equal in 4 bot games (base, sea, cities, cities in rush) and 4 combination games | PASS |
| A05 | 3 | No run and no shard for `vitest.browser.config.ts`. The three other configs still dry-run | scripts/mutate-changed.sh:91 | `vitest(\.mutation\|\.timeout)?\.config\.[cm]?[jt]s`. `find` shows these four names are the only Vitest configs in the repository | PASS |
| A06 | 4 | « piece » accepted everywhere, no `allowedWords` | lint-rules/no-french-identifiers.js; .oxlintrc.json | `'piece'` leaves `FRENCH_WORDS`, `allowedWords` leaves the schema, the borsouvertures override is deleted. `grep -rn allowedWords` finds only the spec | PASS |
| A07 | 5 | `touch` and `drag` print the browser's sentence and exit 1 | scripts/browser/cdp-session.ts:47-48 | Run on a real page, `touch 'button['`, `drag 'button[' '#b'` and `drag '#a' '#b['` each exit 1 with `SyntaxError: Failed to execute 'querySelectorAll' on 'Document': 'button[' is not a valid selector.` (`'#b['` for the last) | PASS |
| A08 | 6 | `createOscillator` refused in a site with no `@AssetSource` | scripts/hooks/checks/no-hand-drawn-art.core.ts:8, 49 | `const SYNTHESISED_SOUND = /\bcreateOscillator\b/u;` | PASS |
| A09 | 7 | `test:browser` links the image's Chromium first, elsewhere starts as before | apps/archipel/package.json:21; scripts/browser/playwright-browsers.sh | `../../scripts/browser/playwright-browsers.sh > /dev/null && vitest run …`. With an empty links folder, the base command fails with `Executable doesn't exist at …chromium_headless_shell-1260`, and the branch's starts and passes 8 of 8 selected tests. Elsewhere `[ -d "$IMAGE_BROWSERS" ] \|\| exit 0` | PASS |
| A10 | Goal | No code an application ships changes | diff | Under `apps/`, only `*.test-utils.ts`, `*.test.ts` and `package.json` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <changed-files>` | exit 0, no output. `typecheck` of archipel printed no error, `typecheck:tooling` exits 0 | PASS |
| B02 | No `any`, assertions limited to `as const` and `as unknown` | `grep -nw any`, `grep -nE '\bas [A-Za-z]'` | Only prose and `as const` | PASS |
| B03 | Standards text still true after the change (`docs/standards/` is the source of truth) | read in full | `in the root file — e.g. the one that lets `borsouvertures` say `piece`.` at docs/standards/12-linting-and-gates.md:45. This branch deletes that override, so the example names nothing. Introduced: this branch; Fix size: one line | FAIL (non-blocking) |
| B04 | The inventory's reason is true | row 40 against the test | Row 40 says « the test holds the reply Chromium sent ». touch-tap.core.test.ts:93-94 holds `{ result: {}, exceptionDetails: { exception: { description: 'SyntaxError: not a valid selector' } } }`. Chromium 1243 sends `result.result` with `type`, `subtype`, `className`, `description`, and a multi-line description. Introduced: this branch; Fix size: one file | FAIL (non-blocking) |

The changed files under `apps/` are all tests or fixtures, so the other `reviewer` bullets have no source file to read.

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run test:core --changed 6f46ed53666dacda116a4358ca97595bf7365465 --coverage --reporter=verbose` | 0, 96 files, 1256 tests, among them `bot-policy.core.test.ts` and `game-statistics.core.test.ts` | PASS |
| C02 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run test:e2e --changed 6f46ed53666dacda116a4358ca97595bf7365465 --reporter=verbose` | 0, no test file selected: only core tests and their fixtures changed under `api/` and `domain/`, and no e2e test imports them | not applicable |
| C03 | root | `pnpm exec vitest run --changed 6f46ed53666dacda116a4358ca97595bf7365465 --reporter=verbose` | 0, 5 files, 128 tests | PASS |
| C04 | root | `pnpm exec vitest run scripts/mutate-changed.test.ts --reporter=verbose` | 0, 15 tests | PASS |
| C05 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run test:browser` (the script the branch edits) | 1, 128 of 130 pass. `table-content.browser.test.ts:358` (merchant, 375 px) and `:381` (light of the turn, 1024 px) fail on some runs. The base does the same: these tests failed in 6 of 14 repeated runs on the base's files. Introduced: pre-existing | FAIL (non-blocking) |
| C06 | @borso-app/archipel, root | every `*.utils.ts` has a sibling test | no file without one | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 1: walks to the next seed when a game does not show the case, and throws after 20 | (none found). With `SEEDS_TRIED = 1`, `bot-policy.core.test.ts` and `game-statistics.core.test.ts` still pass 83 of 83: every first seed shows its case, so no test takes a second seed or reaches the throw. Failing case: a loop that never advances the seed ships green, and the next bot change breaks the tests again | FAIL (blocking) |
| D02 | 1: the tests that need a case use it | `it('marks only the victory as a key moment of a game where nobody took an award')` at game-statistics.core.test.ts:140, `expect(readShortStatistics().keyMoments).toStrictEqual([` | PASS |
| D03 | 2: same games for the same seed | **structural:** game-fixture.test-utils.ts:29 is the expression it replaces, and takes no random draw | PASS |
| D04 | 3: no run and no shard for the browser config | `it('runs nothing for the Vitest config of browser tests, which Stryker never reads')` at mutate-changed.test.ts:167, `toMatchObject({ status: 0, calls: [] })` and `toEqual(['1/1'])` | PASS |
| D05 | 3: `vitest.config` still dry-runs | `it('dry-runs the one workspace whose Vitest config changed')` at mutate-changed.test.ts:100, `expect(calls).toEqual(['--dir apps/web exec stryker run --dryRunOnly'])` | PASS |
| D06 | 3: `vitest.mutation.config` still dry-runs | `it('dry-runs a workspace whose setup changed, even after its changed files ran')`, mutate-changed.test.ts:131, `'--dir apps/game exec stryker run --dryRunOnly'` | PASS |
| D07 | 3: `vitest.timeout.config` still dry-runs | (none found). With `\|\.timeout` removed from mutate-changed.sh:91, the suite still passes 15 of 15. Failing case: a change to `apps/archipel/vitest.timeout.config.ts` alone then runs nothing, and CI is green | FAIL (blocking) |
| D08 | 4: « piece » accepted | `'const pieceCount = 3;'` and `'const isPromotionPiece = …'` among the valid cases, no-french-identifiers.test.js:18-19 | PASS |
| D09 | 4: no `allowedWords` option | **structural:** `additionalProperties: false` in the schema of no-french-identifiers.js refuses it | PASS |
| D10 | 5: prints the browser's sentence and exits 1 | touch-tap.core.test.ts:92 covers only `parseCdpReply`. With cdp-session.ts:47-48 deleted, `vitest run scripts/browser` passes 48 of 48, and `phone.sh touch 'button['` prints the validation error `expected object, received undefined` again, which is the defect of inventory row 20 | FAIL (blocking) |
| D11 | 6: refuses `createOscillator` | `'a Write of the tones PR #580 first synthesised for a dice roll'` at no-hand-drawn-art.core.test.ts:72, `.toBe('refuse')` | PASS |
| D12 | 6: passes with `@AssetSource` | `'a source named in the written text'`, same file, `toBe(PASS)`. The source check does not depend on the kind of art | PASS |
| D13 | 7: links before it starts, elsewhere as before | **structural:** `&&` at apps/archipel/package.json:21, and the `exit 0` of playwright-browsers.sh with no image folder. Run by hand, see A09 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep state? | The diff touches no `*.service.ts`, `*.repository.ts` or `*.controller.ts`, and adds no module-level `let`, `Map` or `Set` | PASS |

## Blocking findings

- D01 — No test makes `playBotGameShowing` take a second seed or throw. A stub `isShown` that returns false, then true, covers both.
- D07 — No test holds the dry run for a change to `vitest.timeout.config`.
- D10 — No test holds the throw in `createSender` that makes `phone.sh` print the browser's sentence.

## Non-blocking findings

- B03 — `docs/standards/12-linting-and-gates.md:45` cites the borsouvertures exception this branch deletes.
- B04 — Inventory row 40 says the test holds the reply Chromium sent. It holds a shorter one written by hand.
- C05 — Two pixel tests of `test:browser` fail on some runs, on the base too. CI's `archipel-table` job runs them for this branch, because `domain/` changed. Not measured with the Chromium CI installs.

## Notes

- `countHeldAwards(game) === 0` reads the final awards. `settleLongestRoad` can return the longest road to nobody, so a game could match and still hold a `longest-road` key moment, which breaks the test at game-statistics.core.test.ts:140. None of the 55 matching games among seeds 1 to 300 did. Should the condition read the whole game instead?
- `new OscillatorNode(context)` makes the same sound and passes the hook. The spec names `createOscillator` only. Is that enough?

## Verdict: FAIL
