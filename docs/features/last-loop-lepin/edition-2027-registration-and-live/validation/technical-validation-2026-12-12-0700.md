# Technical validation — Runners register, pay and follow the 2027 edition on one site

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: [`../plan/plan.md`](../plan/plan.md)
- Branch: claude/festive-feynman-ga6014
- Base: 61c804c13ab540ebff376c16703c2bf263855312
- Run at: 2026-12-12T06:54:19Z
- Round: 1
- Reviewed: 8b3253240f8e4133b74fd6120c4c02c88017957d
- Touched workspaces: @borso-app/last-loop-lepin

This round reads only `git diff 61c804c13..8b3253240`, as the brief asks. The base is the `Reviewed:` SHA of `technical-validation-2026-12-12-0615.md`, which passed. No merge commit lies above the base (`git rev-list --merges` printed nothing). Three commits are in range. `df6bb9f62` only adds a visual report and a kaizen line, so it is skipped. `3bc4002cd` adds a table test over the four request closures and rewords one rule in `api/src/registration/INVARIANTS.md`, in answer to findings B08, B09 and E03 of the 0615 report. `8b3253240` changes four things. The live focus card shows the distance covered on the loop in place of the loop label. Kilometres on the map card and in admin use the locale's decimal separator. The started status is written into the `editionKeys.current()` cache. `HeadlineTicket` drops its `@FollowsBlueprint atom-plain` claim. The spec and the plan are unchanged in this range. None of these changes is named by a spec bullet. They come from visual run 0615 (row 12 and two observations) and from the 0615 technical notes, so category A rows cite those sources against the spec's *Result* (the canvas is the interface). Three use cases are routed to /visual-validation and are out of scope for this report.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Result ("The interface is the Design canvas"); visual 0615 row 12 | The live focus card reads `#bib · rank · km KM`, the distance covered on the current loop, as the canvas's `{{selKm}} KM` | site/src/components/organisms/RunnerFocusCard.tsx:68-73; site/src/routes/SpectatorPage.tsx:204-205 | `{listPresent(loopFraction).map((fraction) => t('live.focus.distance', { kilometres: formatCoveredKilometres(loopDistanceMetres, fraction, i18n.language), }),)}` and `loopFraction={progress.get(entry.runner.slug) ?? null}`. The fraction comes from the same `projectLoopProgressBySlug` map the COUREURS list reads (RunnerList.tsx:169), so both show one figure | PASS |
| A02 | Result; visual 0615 note "km format" | The map card and admin write kilometres with the locale's decimal separator (`5,80` in French) | CourseMap.tsx:260, EditionEditForm.tsx:171, StartedEditionCard.tsx:88 | `kilometres: formatLocaleKilometres(edition.gpx.distanceMeters, i18n.language),` and in the started card `formatLocaleKilometres(edition.gpx.distanceMeters, locale)`. The unlocalised `formatKilometres` is deleted from formatters.utils.ts, so no caller is left on the decimal point | PASS |
| A03 | Use cases, Organiser "race day"; visual 0615 note "stale edition status" | After DÉMARRER LA COURSE, the admin, which reads `useCurrentEdition` (AdminPage.tsx:70), shows the new status without a reload | site/src/lib/queries/editions.ts:38-50, 205 | `edition: rewriteEntityWithSlug(cached.edition, variables.slug, (edition) => ({ ...edition, status: variables.status, })),` called from `onMutate`. Rollback now restores `current` even when the list was never cached: `if (previousList !== undefined) queryClient.setQueryData(editionKeys.list(), previousList);` then `queryClient.setQueryData(editionKeys.current(), previousCurrent);` (lines 34-35) | PASS |
| A04 | 0615 note on B10 | `HeadlineTicket` no longer claims a blueprint it does not copy | site/src/components/atoms/HeadlineTicket.tsx:9 | `export function HeadlineTicket({` with no marker above it. Two other atoms carry none either (`Button.tsx`, `Show.tsx`), and no gate requires one | PASS |
| A05 | Edge "a seat holder misses the payment deadline … the first waitlisted runner gets it"; Edge "A runner withdraws"; INVARIANTS.md:50 | A handover never starts the holding of a request withdrawn, refunded, paid or expired after it read the waitlist | api/src/registration/registration.repository.ts:231-237 (unchanged); test at registration-sweep.service.test.ts:212-240 | `isNull(shotgunRequestsTable.holdingSince), ...listStillOpenConditions(),` with `isNull(expiredAt)`, `isNull(withdrawnAt)`, `notInArray(paymentStatus, SETTLED_PAYMENT_STATUSES)` (lines 223-228) | PASS |
| A06 | Edge "An organiser changes the seat count after opening: winners and waitlist are recomputed"; INVARIANTS.md:53 | The rule now says what the code does: the count is read again before the holding starts, and a save after that read is undone by the next sweep | INVARIANTS.md:53; seat-handover.service.ts:71-72 | `- A handover reads the seat count again just before it starts a holding; a save that lands after that read is undone by the next sweep, which releases the holding.` Code: `const released = await listWritten(actions.releaseHolding, async (id) => didReleaseHolding(id));` then `const seatsWon = await startHoldingFreedSeats(await readSettings(), now);` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 13 changed `.ts`/`.tsx` files | exit 0, no output | PASS |
| B02 | Type check | `pnpm --filter @borso-app/last-loop-lepin run typecheck` | exit 0 | PASS |
| B03 | No abbreviations or one-letter locals; function names describe the result | read the added lines | `writeTheStatusIntoTheCurrentEdition`, `rewriteEntityWithSlug`, `closeRequest`, `loopDistanceMetres`, `loopFraction`. `i18n` is the library's own name | PASS |
| B04 | Magic numbers and strings are named constants | read the added lines | No new literal in source. `formatCoveredKilometres` reuses `COVERED_DISTANCE_DIGITS` and `METRES_PER_KILOMETRE` (formatters.utils.ts:115-125). The literals `5_800`, `'5,8 KM'` sit in tests | PASS |
| B05 | Type assertions only `as const` / `as unknown`; no `any` | `grep -nP '\bany\b\|\sas\s(?!const)'` on added lines | Only prose matches ("as it is", "as the canvas … writes it") | PASS |
| B06 | `noUncheckedIndexedAccess` honoured | read the added lines | No new indexed access. `progress.get(entry.runner.slug) ?? null` (SpectatorPage.tsx:205) | PASS |
| B07 | `useEffect` is a smell | `grep -nE '\buseEffect\('` on changed files | Only CourseMap.tsx:235, pre-existing, untouched by this diff. The new distance text is computed in render (CourseMap.tsx:259-261) | PASS |
| B08 | Standards checklist: "`reviewer` checks that a definition in a `VOCABULARY.md` and a rule in an `INVARIANTS.md` are still true" (docs/standards/01-naming.md:336) | read in full | INVARIANTS.md:50 and 53 now match the code. Line 53 no longer claims "never handed over". `scripts/check-vocabulary-paths.sh` exit 0, so the `$closure` title resolves to the `it.each` test | PASS |
| B09 | Standards checklist: "`reviewer` checks that each test named under a rule asserts that rule" (docs/standards/01-naming.md:339) | probe, three runs | INVARIANTS.md:50-51 names `never starts the holding of a request $closure …`. Probe this session: `didStartHolding` with `isNull(expiredAt)` removed fails the `'expired'` case; with the `paymentStatus` condition removed fails `'paid'` and `'refunded'`; with `isNull(withdrawnAt)` removed fails `'withdrawn'`. File restored after each run, `git status` clean | PASS |
| B10 | Standards checklist: "`reviewer` checks that each test named under a rule asserts that rule" (docs/standards/01-naming.md:339) | read in full | `- A handover reads the seat count again just before it starts a holding; a save that lands after that read is undone by the next sweep, which releases the holding.` at api/src/registration/INVARIANTS.md:53. The rule makes two claims. Its named test, `starts no seat that a settings save took away …` (registration-sweep.service.test.ts:195-210), asserts only the re-read (`expect(settled.seatsWon).toEqual([]);`). No sweep test lowers the count after a holding started and asserts the next sweep releases it. The release is asserted only in the pure core, `releases the holding time of a request pushed back onto the waitlist` (domain/seat-allocation.core.test.ts:201-209). The gate allows one Held by line per rule. Introduced: this branch; Fix size: one file (split the rule in two and point the second at the core test, or add a sweep test) | FAIL (non-blocking) |
| B11 | Blueprint fidelity of changed files | read against `.claude/skills/blueprint/blueprint-index.md` | `RunnerFocusCard` keeps `organism-presentational`: it gains two plain props and reads no query. `rewriteEntityWithSlug` sits beside `replaceEntityBySlug` under `utils-pure-module`. `useTransitionEditionStatus` keeps `query-optimistic-mutation`: snapshot, optimistic write, rollback in `onError` | PASS |
| B12 | i18n in each declared locale | read en.json:672, fr.json:672, i18n-parity.core.test.ts:29 | `"distance": "{{kilometres}} KM"` in both, with the recorded reason `'one placeholder and the unit "KM", which both languages write the same'` | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin exec vitest run --project core --coverage` | 0. 117 files, 1481 tests passed. Coverage 100 % statements, branches (1263/1263), functions (863/863), lines (2489/2489) | PASS |
| C02 | @borso-app/last-loop-lepin | `pnpm exec vitest run --project core site/src/lib/formatters.utils.test.ts site/src/lib/queries/optimistic.utils.test.ts site/src/i18n/i18n-parity.core.test.ts --reporter=verbose` (C01's reporter names no file) | 0. Names `optimistic.utils.test.ts > rewriteEntityWithSlug > …` (3 tests), `i18n-parity.core.test.ts`, `formatters.utils.test.ts` | PASS |
| C03 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:e2e api/src/registration/registration-sweep.service.test.ts --reporter=verbose` | 0. 12 tests passed, including `never starts the holding of a request 'withdrawn' / 'expired' / 'paid' / 'refunded' …` | PASS |
| C04 | @borso-app/last-loop-lepin | `scripts/mutate-changed.sh 61c804c13ab540ebff376c16703c2bf263855312 apps/last-loop-lepin` | 0. 144 mutants killed, 0 survived: `formatters.utils.ts` 91, `optimistic.utils.ts` 10, `i18n-parity.core.ts` 43 | PASS |
| C05 | @borso-app/last-loop-lepin | every `*.utils.ts` the diff touches has a sibling test | `formatters.utils.test.ts`, `optimistic.utils.test.ts` both run in C02 | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Edge "A seat holder misses the payment deadline: the seat frees, the first waitlisted runner gets it". A waitlisted request that expired is not seated | `it.each([...])('never starts the holding of a request $closure after the handover read it as first on the waitlist', …)` case `'expired'` at api/src/registration/registration-sweep.service.test.ts:217-219, 233-239. Assertion: `expect(await didStartHolding(requestId, AFTER_OPENING)).toBe(false);` (line 238). Fails with the expiry condition removed (B09 probe) | PASS |
| D02 | Edge "A runner withdraws … the seat goes to the waitlist". A withdrawn request is not seated | same `it.each`, case `'withdrawn'` at line 213-215, assertion line 238. Fails with the withdrawal condition removed (B09 probe) | PASS |
| D03 | Edge "after paying, an organiser refunds by hand and marks it refunded". A refunded request is not seated | same `it.each`, case `'refunded'` at line 225-227, assertion line 238. Fails with the payment condition removed (B09 probe) | PASS |
| D04 | Happy path step 6, "taps Payé … her bib is confirmed". A paid request is not seated again by a handover | same `it.each`, case `'paid'` at line 221-223, assertion line 238. Fails with the payment condition removed (B09 probe) | PASS |
| D05 | Live focus card distance (A01), the formatter half: covered kilometres read `5,8 KM` in French and `5.8 KM` in English | `it.each([...])('reads as the canvas focus card writes it in $language', …)` at site/src/lib/formatters.utils.test.ts:110-117. Assertion: `expect(translate('live.focus.distance', { kilometres })).toBe(expected);` | PASS |
| D06 | Live focus card shows the distance on screen (A01), map card and admin show locale kilometres (A02), the admin shows the started status without a reload (A03) | routed to /visual-validation | routed to /visual-validation |

3 use cases routed to /visual-validation; out of scope for this report.

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | New write statements | `git diff 61c804c13..8b3253240 -- '*.service.ts' '*.repository.ts' '*.controller.ts'` | Empty. The only new `update(` is the test helper `closeRequest` (registration-sweep.service.test.ts:51-59), which seeds a closure, not a production path | PASS |
| E02 | `didStartHolding` (registration.repository.ts:231-237) against a withdrawal, an expiry, a mark-paid or a refund landing after the handover read the waitlist | Check-then-write | Held by one conditional `UPDATE … WHERE holding_since IS NULL AND expired_at IS NULL AND withdrawn_at IS NULL AND payment_status NOT IN (…)` whose row count decides. Each of the four conditions now has a test that fails without it (B09 probe). Closes 0615 B09 | PASS |
| E03 | `settleSeats` seat count read (seat-handover.service.ts:72) against `replaceEditionSettings` | Check-then-write on the seat count | The count is still a read. A save that commits between `readSettings()` and `didStartHolding` seats one waitlisted runner. INVARIANTS.md:53 now states this and names the next sweep's `didReleaseHolding` (line 71) as the remedy. Who holds a seat is computed on read (Q.O.D. 3), and no confirmed bib moves. The rule is now true, which was the 0615 E03 finding | PASS |
| E04 | Per-process state | `grep -nE '^(let\|const) [a-zA-Z]+ = new (Map\|Set)\|^let '` on changed files | No api source changed. The `new Map` in `projectLoopProgressBySlug` (course-map-markers.core.ts:203) is a local, built per render in the browser | PASS |
| E05 | `editionKeys.current()` optimistic write (editions.ts:38-50) against a second status mutation | Two writes on one cache | Both status mutations run under `scope: EDITIONS_WRITE_SCOPE` (editions.ts:7, used at the `useMutation` of `useTransitionEditionStatus`), so TanStack Query runs them one after the other, and each snapshot is taken after the previous one settled | PASS |

## Blocking findings

- None.

## Non-blocking findings

- B10 — INVARIANTS.md:53 makes two claims, the re-read and the release by the next sweep, and its named sweep test asserts only the re-read.

## Notes

- The focus card no longer shows a runner's standing. Before this diff, a runner who did not finish read `#3 · 3e · DNF · L3` and one who did not start read `DNS` (`WHERE_KEY_BY_STANDING`, removed from RunnerFocusCard.tsx). `projectLoopProgressBySlug` skips an entry whose `runnerDistanceFraction` is null (course-map-markers.core.ts:206). If that is null for a stopped runner, the card now reads `#3 · 3e · —`. The canvas shows only `{{selKm}} KM`, so the change matches the approved interface. CLAUDE.md counts the removal of anything a user sees as a product call, so was it put to the operator, and does /visual-validation check the focus card on a DNF runner?
- E03 carries a stray push. In the window it describes, the seated runner also gets "Tu as une place" for a seat the next sweep takes back. The spec says nothing about that push. Is one wrong push per racing settings save acceptable?
- `onError` in `useTransitionEditionStatus` restores `current` with `setQueryData(…, previousCurrent)`. When nothing was cached, `previousCurrent` is `undefined`, and TanStack Query skips an `undefined` write. So the `current` that `writeTheCurrentEditionDerivedFrom` derived from the list stays after a failed transition, and the mutation has no `onSettled` invalidation. This predates the diff. Has a failed DÉMARRER LA COURSE been driven to see what the admin shows?
- The 0615 B10 note suggested `molecule-headline-band` for `HeadlineTicket`. The implementer found no fitting blueprint and removed the claim instead. That leaves a seven-element component under `atoms/`. No standard bullet forces a marker or a move.

## Verdict: PASS
