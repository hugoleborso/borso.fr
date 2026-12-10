# Technical validation — Lint group bump: eslint, oxlint, oxfmt, oxc-parser, oxlint-tsgolint

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1 change, no plan by design)
- Branch: claude/relaxed-archimedes-x3169b
- Base: c3da6aae1a5ee21a5ff4c09f53c72ea931f3793d
- Run at: 2026-12-10T16:40:00Z
- Round: 2
- Reviewed: 2ba3a4c29548dc80aa2b80c926cc839fa475ce4e
- Touched workspaces: @borso-app/borsouvertures

Round 2 reads `git diff 40bc629fd91f5fa49e506db17c4555a9cf9236f6..HEAD`. It holds three commits: `afa2948f` (kaizen log), `d010049f` (visual validation report) and `2ba3a4c2` (the fix). Only `2ba3a4c2` changes code, in `apps/borsouvertures/site/src/openings/` (`loadOpenings.ts`, new `loadOpenings.test.ts`, `INVARIANTS.md`). It also adds one *Behaviour* bullet to the spec.

That is new scope. Round 1 cited `loadOpenings.ts` as unchanged and never read it as a changed file. So categories A, B and D are walked for it below. Categories C and E are rerun over the round-2 diff. Round 1 had no blocking finding. No commit message after the reviewed SHA dismisses a round-1 finding. So the round-1 table holds no row.

The spec is in the short form. With no plan, the amended bullet's files come from the diff. 0 use cases routed to /visual-validation; out of scope for this report. HEAD did not move during the review. No merge commit sits above the base (`git rev-list --merges` printed nothing).

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 5 (amended) | borsouvertures falls back to its bundled openings when the downloaded `openings.json` is a document of the wrong shape | apps/borsouvertures/site/src/openings/loadOpenings.ts:10-22 | `try {` / `return parseOpenings(body);` / `} catch (malformedError) {` / `return [];` then `if (downloaded.length > 0) return { ok: true, openings: downloaded };` falls through to `const fallback = parseOpenings(bundledOpeningsJson);` (:24) | PASS |
| A02 | Behaviour 5 (amended) | "The folder's invariant already said a malformed download counts as no download". The rule is now written for the parse step too | apps/borsouvertures/site/src/openings/INVARIANTS.md:34-36 | `- A download whose openings are malformed counts as no download, so the app` / `falls back to the bundled copy.` / `Held by: \`loadOpenings.test.ts\` › falls back to the bundled openings when the download is malformed, and says so once` | PASS |
| A03 | Behaviour 4 | borsouvertures still loads and lists its openings. A well-formed download is still served first, and a `null` download still falls back | loadOpenings.ts:11,21-22 | `if (body === null) return [];` keeps the old `if (body !== null)` branch. A non-empty parse returns `{ ok: true, openings: downloaded }` as before | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| — | none: round 1 had no blocking finding, and no commit after `40bc629f` dismisses a finding | — | — |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware apps/borsouvertures/site/src/openings/loadOpenings.ts apps/borsouvertures/site/src/openings/loadOpenings.test.ts` | exit 0, no output | PASS |
| B02 | No abbreviations / 1-letter locals | read loadOpenings.ts and loadOpenings.test.ts in full | `parseDownload`, `malformedError`, `downloaded`, `bundledOpenings`, `warn`. No abbreviation | PASS |
| B03 | Magic numbers and strings are named constants | read in full | the URL stays `OPENINGS_URL` (:6). The only new literal is the warning text at :15, a log message | PASS |
| B04 | No type assertion beyond `as const`/`as unknown`, no `any` | `grep -nP '\bany\b\|\bas (?!const\|unknown)\w'` on both files | none found | PASS |
| B05 | `noUncheckedIndexedAccess` | read in full | no index access. The test uses `.slice(0, 1)` | PASS |
| B06 | `useEffect` smell | `grep -nE '\buseEffect\('` on both files | none found | PASS |
| B07 | Standards checklist: "`reviewer` checks that a definition in a `VOCABULARY.md` and a rule in an `INVARIANTS.md` are still true" (01-naming.md:328) | INVARIANTS.md:34-36 against loadOpenings.ts:12-16 | the rule matches the code. A thrown parse becomes `[]`, and `[]` falls to the bundled copy. Introduced: this branch | PASS |
| B08 | Standards checklist: "`reviewer` checks that each test named under a rule asserts that rule" (01-naming.md:331) | probe: the base `loadOpenings.ts` from `40bc629f` was written over the working copy, the test was run, and the file was restored with `git checkout` (`git status` clean afterwards) | the named test fails on the old code: `× falls back to the bundled openings when the download is malformed, and says so once` with `TypeError: openings.json: opening.id is not a string`. Exit 1 on the old code, 0 on HEAD | PASS |
| B09 | Standards checklist: "`reviewer` checks that a test name states the behaviour and the condition" (10-testing.md:225) | loadOpenings.test.ts:17,24,30 | `serves the downloaded openings when the download is well formed`, `falls back … when there is no download`, `falls back … when the download is malformed, and says so once` | PASS |
| B10 | Standards checklist: comments, `get…`/`find…` verbs, file name says what it holds (01-naming.md:333,339,350) | read in full | no comment added. `parseDownload` returns `Opening[]`, which its verb covers. The file name `loadOpenings.ts` predates the branch and is unchanged. Every other `reviewer` bullet (layers, data fetching, styling, i18n, database, pre-commit) touches no changed line | PASS |
| B11 | Every `*.utils.ts` in the touched workspace has a sibling test | round 2 adds no `*.utils.ts` (`git diff --name-status 40bc629f..HEAD`) | round 1's B09 holds | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/borsouvertures | `pnpm --filter @borso-app/borsouvertures exec vitest run --project core --changed 40bc629fd91f5fa49e506db17c4555a9cf9236f6 --coverage --reporter=verbose` | 0 (10 files, 29 tests, incl. `site/src/openings/loadOpenings.test.ts` with 3 tests, `site/src/routes/OpeningTrainerPage.load-failure.test.tsx`) | PASS |
| C02 | @borso-app/borsouvertures | e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/borsouvertures | `scripts/mutate-changed.sh` | not run: round 2 changes no `.core`, `.utils` or `.adapter` file. `loadOpenings.ts` and its test carry no gated suffix | PASS |
| C04 | root lockfile | full core run | not run: round 2 changes neither `pnpm-lock.yaml` nor `package.json` | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | A downloaded `openings.json` of the wrong shape falls back to the bundled openings (Behaviour 5) | `it('falls back to the bundled openings when the download is malformed, and says so once', …)` at apps/borsouvertures/site/src/openings/loadOpenings.test.ts:30. The condition is set by `source.fetchOpeningsDocument.mockResolvedValue([{ id: 1 }]);` (:32). The assertion is `expect(await loadOpenings()).toEqual({ ok: true, openings: bundledOpenings });` (:34), and it fails on the pre-fix code (B08 probe) | PASS |
| D02 | A well-formed download is still served (Behaviour 4, the path the fix rewrote) | `it('serves the downloaded openings when the download is well formed', …)` at loadOpenings.test.ts:17. The assertion is `expect(await loadOpenings()).toEqual({ ok: true, openings: parseOpenings(downloaded) });` (:21), with a one-opening download that differs from the bundle | PASS |
| D03 | No download still falls back to the bundle (Behaviour 4, the `null` branch the fix rewrote) | `it('falls back to the bundled openings when there is no download', …)` at loadOpenings.test.ts:24. The assertion is `expect(await loadOpenings()).toEqual({ ok: true, openings: bundledOpenings });` (:27) | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the round-2 diff write to a database or keep state? | `loadOpenings.ts` is site code with no `insert(`, `update(`, `delete(`, `onConflict` or `transaction(`. Its only module-level binding is `const OPENINGS_URL = '/openings.json';` (:6). No `let`, `Map` or `Set` is added | PASS |

## Blocking findings

- none

## Non-blocking findings

- none

## Notes

- A download that parses to `[]` still falls back silently, while a download that throws warns once (loadOpenings.ts:15,22). Both come out the same for the user. Is the missing warning on an empty download intended?
- The spec's *Who it is for* still says "Users see no change". The amended bullet now changes what a user sees when the served file is the wrong shape: the app lists the bundled openings where it went blank before. No test breaks because of this.

## Verdict: PASS
