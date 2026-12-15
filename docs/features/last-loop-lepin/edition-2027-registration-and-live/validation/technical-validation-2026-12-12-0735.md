# Technical validation — Runners register, pay and follow the 2027 edition on one site

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: [`../plan/plan.md`](../plan/plan.md)
- Branch: claude/festive-feynman-ga6014
- Base: 8b3253240f8e4133b74fd6120c4c02c88017957d
- Run at: 2026-12-12T07:31:32Z
- Round: 2
- Reviewed: f5018982f0c3247fcb79e0d28fa2e26ccc164583
- Touched workspaces: @borso-app/last-loop-lepin, scripts/browser (no workspace)

This round reads only `git diff 8b3253240..f5018982f`. Four commits are in range. `185bb6f07` and `b87b5352d` only add validation reports and kaizen lines, so they are skipped. `c16f5ff76` and `f5018982f` answer round 1's B10 and three of its notes. The spec and the plan are unchanged in this range. Round 1 had no blocking finding, and no commit message after `8b3253240` dismisses a finding, so the round-1 table holds one row per item the fix commits address. No fix commit carries new scope beyond those items. No merge commit lies above the base. 0 use cases routed to /visual-validation from this diff; the focus card's on-screen standing for a DNF runner stays with the visual run.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Use case 8 "The runner sheet shows … status: in race, DNF on loop N, or DNS"; Result (canvas `{{selKm}} KM`); round-1 note 1 | The focus card shows the distance covered on the loop while the map locates the runner, and falls back to the runner's standing (`DNF · L3`, `DNS`, `L3`) otherwise | site/src/components/organisms/runner-focus.core.ts:88-101; RunnerFocusCard.tsx:50-56, 77; SpectatorPage.tsx:206 | `if (inputs.loopFraction !== null) { return { key: 'live.focus.distance', … } }` then `const standing = selectStanding(inputs.status, inputs.isRaceOver); return { key: WHERE_KEY_BY_STANDING[standing.kind], loop: standing.loopIndex };`, and `isRaceOver={isOver}` passed from the page. `selectStanding` is the one the runner sheet already uses (runner-profile.core.ts:62), so both read the same standing | PASS |
| A02 | Use case 8 (an out runner is out); round-1 note 1 | An out runner's focus card points at no next node | runner-focus.core.ts:143; RunnerFocusCard.tsx:92-93 | `nextNode: entry.status.kind === 'in-race' ? selectNextNode(nodes) : null,` and the card renders `emptyValue` when `focus.nextNode === null` | PASS |
| A03 | Use cases, Organiser "race day"; round-1 note 3 | A failed status transition leaves no predicted `current` edition in the cache when none was cached before | site/src/lib/queries/editions.ts:29-40 | `if (previousCurrent === undefined) { void queryClient.resetQueries({ queryKey: editionKeys.current(), exact: true }); return; }` | PASS |
| A04 | INVARIANTS.md:53 (round-1 B10) | The rule's named test now asserts both claims, the re-read and the release at the next sweep | api/src/registration/INVARIANTS.md:54; registration-sweep.service.test.ts:195-220 | `Held by: … starts no seat that a settings save took away before the handover read the seat count again, and releases at the next sweep a seat a save took away after that read` | PASS |

## Round-1 findings

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | B10 (non-blocking): INVARIANTS.md:53 named a test that asserted only the re-read | `c16f5ff76` registration-sweep.service.test.ts:211-219: `const handedOver = await settleSeats(savedAfterTheReread, AFTER_OPENING);` … `expect(handedOver.seatsWon).toEqual([requestId]);` … `expect(nextSweep?.released).toEqual([requestId]);` `expect((await readMine(louis)).status).toBe('waitlisted');`. The holding starts on a count of 2, the stored count stays 1, and the next sweep releases it. Run green in C03 | PASS |
| R02 | Note 1: the focus card dropped a stopped runner's standing | `c16f5ff76`, `f5018982f` runner-focus.core.ts:88-101, 143 (A01, A02); tests D01-D03 | PASS |
| R03 | Note 3: rollback wrote `undefined` to `current`, which TanStack Query skips | `c16f5ff76` editions.ts:35-38 (A03); tests D04-D05 | PASS |
| R04 | Visual note: `broken-images.sh` read only `href` on SVG `<image>` | `c16f5ff76` scripts/browser/broken-images.sh:9: `image.getAttribute('href') \|\| image.getAttributeNS('http://www.w3.org/1999/xlink', 'href') \|\| ''` then `.filter((source) => source !== '')`. `bash -n` exit 0; the scan string passes `node --check`. No test names the script (`grep -rl broken-images --include='*.test.ts'` empty), see Notes | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 7 changed `.ts`/`.tsx` files | exit 0, no output | PASS |
| B02 | Type check | `pnpm --filter @borso-app/last-loop-lepin run typecheck` | exit 0 | PASS |
| B03 | No abbreviations or one-letter locals; function names describe the result | read the added lines | `selectFocusWhereLabel`, `rollBackTheEditionCaches`, `savedAfterTheReread`, `whereLabel`, `isRaceOver` | PASS |
| B04 | Magic numbers and strings are named constants | read the added lines | `WHERE_KEY_BY_STANDING` names the i18n keys (runner-focus.core.ts:66-70). The xlink namespace URI in broken-images.sh is a single use inside an inline browser string. Literals `6_700`, `0.5` sit in tests as `LOOP_METRES` and arguments | PASS |
| B05 | Type assertions only `as const` / `as unknown`; no `any` | `grep -nP '\bany\b\|\sas\s(?!const)'` on added lines | Only `as const` (WHERE_KEY_BY_STANDING and test fixtures) | PASS |
| B06 | `noUncheckedIndexedAccess` honoured | read the added lines | `WHERE_KEY_BY_STANDING[standing.kind]` indexes a closed `as const` record by its own key union, total by type. Test: `const [nextSweep] = …; nextSweep?.released` | PASS |
| B07 | `useEffect` is a smell | `grep -nE '\buseEffect\('` on changed files | none found | PASS |
| B08 | Standards checklist: "`reviewer` checks that each test named under a rule asserts that rule" (docs/standards/01-naming.md:339) | read in full | INVARIANTS.md:53-54: both claims now asserted by the named test (R01) | PASS |
| B09 | Blueprint fidelity of changed files | read against `.claude/skills/blueprint/blueprint-index.md` | `selectFocusWhereLabel` carries `core-decision` and is a pure input-to-label decision. `RunnerFocusCard` keeps `organism-presentational`: one new plain prop, no query. `editions.test.ts` claims `test-query-hook` and drives a real `QueryClient` and `QueryObserver` | PASS |
| B10 | i18n in each declared locale | read runner-focus.core.test.ts:194-204 | The fallback keys reuse existing `live.where.*` keys, asserted in both `fr` (`DNF · B3`) and `en` (`DNF · L3`) | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin exec vitest run --project core --coverage` | 0. 118 files, 1488 tests passed. Coverage 100 % statements (2891/2891), branches (1267/1267), functions (864/864), lines (2494/2494) | PASS |
| C02 | @borso-app/last-loop-lepin | `pnpm exec vitest run --project core site/src/components/organisms/runner-focus.core.test.ts site/src/lib/queries/editions.test.ts --reporter=verbose` | 0. 18 tests, naming `selectFocusWhereLabel > …` (3), `buildRunnerFocus > points an out runner at no next node …`, `rollBackTheEditionCaches > …` (3) | PASS |
| C03 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:e2e api/src/registration/registration-sweep.service.test.ts --reporter=verbose` | 0. 12 tests passed, including `starts no seat that a settings save took away before the handover read the seat count again, and releases at the next sweep …` | PASS |
| C04 | @borso-app/last-loop-lepin | `scripts/mutate-changed.sh 8b3253240f8e4133b74fd6120c4c02c88017957d apps/last-loop-lepin` | 0. `runner-focus.core.ts` 59 mutants killed, 0 survived | PASS |
| C05 | @borso-app/last-loop-lepin | every `*.utils.ts` the diff touches has a sibling test | The diff touches no `*.utils.ts` | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Focus card distance while located (A01) | `it('shows the distance covered on the loop while the runner is located', …)` at site/src/components/organisms/runner-focus.core.test.ts:189-192. Assertion: `expect(readWhere('fr', RUNNING_LOOP_THREE, 0.5)).toBe('3,4 KM');` | PASS |
| D02 | Use case 8 on the focus card: DNF on loop N, DNS, in race, and the loop after the race ended (A01) | `it.each([...])('falls back to the standing of a runner the map does not locate, in $language', …)` at runner-focus.core.test.ts:194-205. Assertions: `expect(readWhere(language, OUT_AFTER_TWO_LOOPS, null)).toBe(out);`, `…ABSENT…toBe(absent)`, `…RUNNING_LOOP_THREE, null)).toBe(running)`, `…null, true)).toBe(over)` | PASS |
| D03 | An out runner gets no next node (A02) | `it('points an out runner at no next node and projects no arrival', …)` at runner-focus.core.test.ts:121-129. Assertion: `expect(focus.nextNode).toBeNull();`. Mutation run C04 kills the conditional | PASS |
| D04 | Failed transition with a cached `current` restores it (A03) | `it('puts back the current edition that was cached before the write', …)` at site/src/lib/queries/editions.test.ts:15-23. Assertion: `expect(queryClient.getQueryData(editionKeys.current())).toEqual(PREVIOUS_CURRENT);` | PASS |
| D05 | Failed transition with nothing cached drops the prediction and refetches (A03) | `it('drops the predicted current edition when nothing was cached before the write', …)` at editions.test.ts:25-33, assertion `expect(queryClient.getQueryData(editionKeys.current())).toBeUndefined();`; and `it('reads the current edition again for a screen that shows it', …)` at editions.test.ts:35-57, assertion `expect(readCurrent).toHaveBeenCalledOnce();` | PASS |
| D06 | INVARIANTS.md:53 release at the next sweep (A04) | registration-sweep.service.test.ts:195-220, assertion `expect(nextSweep?.released).toEqual([requestId]);` | PASS |

0 use cases routed to /visual-validation from this diff; out of scope for this report.

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | New write statements | `git diff 8b3253240..f5018982f -- '*.service.ts' '*.repository.ts' '*.controller.ts'` | Empty. Only a test file under `api/` changed; it calls existing `settleSeats` and `sweepRegistrations` | PASS |
| E02 | Per-process state | `grep -nE '^(let\|const) [a-zA-Z]+ = new (Map\|Set)\|^let '` on changed files | none found. `WHERE_KEY_BY_STANDING` is a frozen constant in browser code | PASS |
| E03 | `editionKeys.current()` reset on rollback against a second status mutation | Two writes on one cache | Both status mutations still run under `scope: EDITIONS_WRITE_SCOPE` (editions.ts), so a reset from the first settles before the second snapshots | PASS |

## Blocking findings

- None.

## Non-blocking findings

- None.

## Notes

- `scripts/browser/broken-images.sh` has no test, and none was expected for a browser probe script. Its change was checked by reading and by a syntax check only. Has the visual run that found the `xlink:href` miss been re-run against it?
- Round 1's E03 note (one stray "Tu as une place" push when a settings save races a handover) is unchanged by this diff. The new test stubs the push service but asserts no push on the handover after the re-read. Is one wrong push per racing save acceptable to the operator?
- `buildRunnerFocus` still gives a next node to an `in-race` runner after the race is over (`isRaceOver` is not read there). This predates the diff. Does the spectator page show the focus card once the edition is finished?

## Verdict: PASS
