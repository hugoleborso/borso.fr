# Technical validation — A typo and a deploy no longer reach Sentry as crashes

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1, passed as `none`)
- Branch: claude/pensive-gates-gch1fz
- Base: fcf17e6a90e5a7fd7152f3f465e5642bff7a25d1
- Run at: 2026-12-23T10:41:25Z
- Round: 2
- Reviewed: 44c031672c17469835f1a88a7a9be42077da5bd0
- Touched workspaces: @borso-app/last-loop-lepin

This round reads the diff since `cb1281bda03c73cdc4428373485a3a8d28f73524`. One commit there belongs to this feature, `7f3608cae`. The merge `ea854df21` brought the forgotten-password work from `main` into the same app. That work is not reviewed here, though the test runs include it. The other commits since the reviewed SHA change pragma, talos and borsouvertures only.

No commit message after the reviewed SHA dismisses a finding of this feature. The commit claims to close all three.

0 use cases routed to /visual-validation; out of scope for this report. The fix changes no site source file, only one site test.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 4, extended by the branch | The new `storedInstantSchema` refuses an instant Postgres cannot hold | apps/last-loop-lepin/api/src/helpers/validation/stored-value.schema.ts:5-7 | `function isInstantPostgresHolds(value: string): boolean { return new Date(value).getUTCFullYear() > 0; }` has no upper bound. Failing case, probed: `9999-12-31T23:59:59-23:59` is year 10000 in UTC. As `endsAt` of `POST /api/admin/editions`, as `finishedAt` of `PUT /api/admin/punches/<existing id>` and as `shotgunOpensAt` of `PUT /api/admin/editions/lepin-2026/settings`, it answers 500, with `PostgresError code=22009 routine=DateTimeParseError` logged for the insert and the update. Expected 400. Non-blocking: only an organiser can send it, it needs the last day of year 9999 with a negative offset, and the database raises it rather than a service, so it is outside the letter of behaviour 4 | FAIL (non-blocking) |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | C04, blocking: a mutant survived at `end-following-start.hook.ts:14` | `7f3608cae` site/src/components/organisms/end-following-start.hook.test.tsx:91, `it('keeps an end typed by hand through each digit of a new start year')`, `expect(readField('End')).toBe('20/05/2027 00:00')`. The mutation run of C04 below kills all 8 mutants of the hook | PASS |
| R02 | A08, non-blocking: `POST /api/self-punches` answered 500 for an unknown edition | `7f3608cae` api/src/punch/self-punch.controller.ts:39, `if (error instanceof EditionNotFoundError) { return context.json({ error: error.message }, 404);`. The round-1 case, probed again through `POST /api/admin/runners` with `editionSlug: 'no-such'`, answers 404 `edition "no-such" not found` | PASS |
| R03 | A09, non-blocking: a year 0 and a null character answered 500 | `7f3608cae` api/src/helpers/validation/stored-value.schema.ts:10,14. Probed: year 0 answers 400 on edition creation, edition update, punch correction, passage and settings. A null character in `displayName` answers 400 on creation and update. The upper end of the range is A01 | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 10 `.ts` and `.tsx` files of `7f3608cae` | exit 0, no output | PASS |
| B02 | No `any`, no type assertion | `grep -nP '\bany\b\| as (?!const)'` on the same files | Six matches: five in prose or test titles, one import alias. No assertion | PASS |
| B03 | Standards checklist | `edition-settings.schema.ts`, `edition.schema.ts`, `stored-value.schema.ts`, `passage.schema.ts`, `punch.schema.ts` and `self-punch.controller.ts` read in full | No finding beyond A01, where the name `isInstantPostgresHolds` says more than the function checks | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:core --changed cb1281bda03c73cdc4428373485a3a8d28f73524 --coverage --reporter=verbose` | 0. Names `stored-value.schema.test.ts` and `end-following-start.hook.test.tsx`. Coverage 100% | PASS |
| C02 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:e2e --changed cb1281bda03c73cdc4428373485a3a8d28f73524 --reporter=verbose` | 0. 37 files, 394 tests, among them `self-punch.controller.test.ts` | PASS |
| C03 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin exec vitest run --project core`, because the merge moved the lockfile | 0. 145 files, 1763 tests | PASS |
| C04 | @borso-app/last-loop-lepin | `scripts/mutate-changed.sh fcf17e6a90e5a7fd7152f3f465e5642bff7a25d1 apps/last-loop-lepin/site/src/components/organisms apps/last-loop-lepin/api/src/media`, the folders of the two gated modules whose tests the fix touches | 0. Score 100, 96 mutants killed of 96 | PASS |
| C05 | @borso-app/last-loop-lepin | every `*.utils.ts` has a sibling test | none missing under `api/src`, `domain` and `site/src` | PASS |
| C06 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run typecheck` | 0 | PASS |

## D. Test coverage of spec

Only the claims the fix adds. Round 1 covered the rest.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 4: a self-punch that names an edition that does not exist | `it('answers 404, never 500, for an edition that does not exist')` at api/src/punch/self-punch.controller.test.ts:196, `expect(response.status).toBe(404)` | PASS |
| D02 | 4: the shared schemas refuse a year 0 and a null character | `it.each([…, '0000-05-15T05:00:00Z', …])('refuses %s, which has no offset or falls in year 0')` at api/src/helpers/validation/stored-value.schema.test.ts:10, `.toBe(false)`, and `it('refuses the null character Postgres cannot store, and says so')` at line 25, `.toBe('no null character')` | PASS |
| D03 | 4: an edition, a punch correction, a passage and the settings use those schemas | No test. Failing case, run: with `storedInstantSchema` put back to `z.iso.datetime({ offset: true })` and `storedTextSchema` to `z.string()` in the four schema files, the core tests under `api/src` (552) and the e2e tests of `edition`, `punch` and `passage` (95) all pass, while the routes answer 500 again as in round 1. Non-blocking, as the finding it guards was | FAIL (non-blocking) |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Write paths of `7f3608cae` | Does the fix add or change a write or a state? | No service or repository file is in the commit. `self-punch.controller.ts` gains one branch in its catch, and the schemas narrow inputs before any write. `registerSelfPunch` keeps the claim round 1 checked in its E02 | PASS |
| E02 | Module-level state of `7f3608cae` | Per-process state | The only new module-level values are the constant `NULL_CHARACTER = '\u0000'` and two schemas, at stored-value.schema.ts:3,10,14. None changes at run time | PASS |

## Blocking findings

None.

## Non-blocking findings

- A01 — an instant that falls in year 10000 in UTC still answers 500 on an edition, a punch correction and the settings.
- D03 — no test fails if a route stops using the new schemas.

## Notes

- The round-1 question on the text of the blueprint `test-node-adapter` is settled. `7f3608cae` rewrote it to "stays under node whatever the project defaults to".
- The round-1 question on `BORSOFR-16` stays open. Does the event come from stale sessions that each fail once? The next deploy with a migration is the first real evidence.
- The spec still names only plain `Error`s thrown by services. The refusals of A01, R02 and R03 go beyond it.

## Verdict: PASS
