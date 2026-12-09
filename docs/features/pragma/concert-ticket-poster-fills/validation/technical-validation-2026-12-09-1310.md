# Technical validation — The concert poster fills its part of the ticket

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1)
- Branch: claude/brave-gauss-zk8kox
- Base: e8342197606029c6d2eaf602c8ea79d184577389
- Run at: 2026-12-09T13:19:08Z
- Round: 1
- Reviewed: f4de8b7134afc8cffa754b43b29f40472d2f8dfb
- Touched workspaces: @borso-app/pragma (api, cdk, site)

The diff holds three commits. One adds the 768 px loading-frame test, one adds the visual validation report, and one adds the preview poster change (spec bullets 8 and 9, the new ADR and the amended ADR-2026-08-09T1654). The code for spec bullets 1 to 7 predates this base and was validated in `technical-validation-2026-12-09-1241.md`. This report walks bullets 1 to 7 only where the diff touches them, which means bullet 5's tablet frame test and the concerts `INVARIANTS.md` edit. HEAD did not move during the review. No merge commit lies above the base. 0 use cases routed to /visual-validation in this diff; out of scope for this report.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 8 | "A new preview clones each concert's poster key" | apps/pragma/cdk/lib/stack.ts:256 | `columnsToNullify: { member: ['avatar_s3_key'] },` (the `session: ['poster_s3_key']` entry is removed) | PASS |
| A02 | 8 | "its API signs the poster against production's uploads bucket when its own bucket lacks the key, as for takes" | apps/pragma/api/src/uploads/uploads.core.ts:30-40; uploads.service.ts:85-92 | `const PRODUCTION_READABLE_PREFIXES = [TAKE_OBJECT_PREFIX, POSTER_OBJECT_PREFIX] as const;` and `hasProductionBucket && PRODUCTION_READABLE_PREFIXES.some((prefix) => objectKey.startsWith(`${prefix}/`))`. The service then asks `isStoredInOwnBucket(objectKey)` first. `mintPosterUrl` goes through `mintChartGetUrl` (concert-registrations.service.ts:62) | PASS |
| A03 | 8 | "It reads `poster/*` there and writes nothing" | apps/pragma/cdk/lib/stack.ts:65, 270-275 | `const PRODUCTION_READABLE_OBJECT_KEYS = ['take/*', 'poster/*'] as const;` and `actions: ['s3:GetObject'], resources: PRODUCTION_READABLE_OBJECT_KEYS.map((keys) => productionUploadsBucket.arnForObjects(keys))` | PASS |
| A04 | 9 | "A poster uploaded on a preview still goes to the preview's own bucket" | apps/pragma/api/src/uploads/uploads.adapter.ts:47 (unchanged) | `const bucket = readEnv('UPLOADS_BUCKET');` in `presignPutObject`, which takes no `source` | PASS |
| A05 | 9 | "and is read from there" | apps/pragma/api/src/uploads/uploads.service.ts:90-91 (unchanged) | `const isInOwnBucket = await isStoredInOwnBucket(objectKey); return isInOwnBucket ? 'own' : 'production';` | PASS |
| A06 | 8, ADR-2026-08-09T1654 amendment | The older ADR records that posters are no longer nulled | docs/adr/2026-08-09T1654-pragma-previews-clone-production.md:119-124 | `` `session.poster_s3_key` is no longer nulled. `` and `` `member.avatar_s3_key` is still nulled. `` | PASS |
| A07 | 5 | From 768 px the loading frame is as wide as an A4 poster at the 232 px cap (test added by this diff) | apps/pragma/site/src/components/organisms/ConcertTicket.tsx:62 (unchanged) | `'md:ticket-stacked:w-[min(100%,calc((100svh-232px-max(28px,env(safe-area-inset-bottom)))*210/297+4px))]'` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the five changed source and test files | no output, exit 0 | PASS |
| B02 | No abbreviations / 1-letter locals, names carry intent | read in full | `PRODUCTION_READABLE_PREFIXES`, `PRODUCTION_READABLE_OBJECT_KEYS`, `grantedResources`; no single-letter local | PASS |
| B03 | Magic numbers and strings are named constants | read in full | `'take/*'` and `'poster/*'` sit in `PRODUCTION_READABLE_OBJECT_KEYS` at stack.ts:65; the API side reuses `TAKE_OBJECT_PREFIX` and `POSTER_OBJECT_PREFIX` | PASS |
| B04 | Type assertions limited to `as const` / `as unknown`, no `any` | `grep -nP '\bany\b'` on changed files; read in full | none found; only `as const` at uploads.core.ts:30 and stack.ts:65 | PASS |
| B05 | `noUncheckedIndexedAccess` honoured | read in full | no new indexed access in source; the test reads `productionGrants[0]?.Resource` (stack.test.ts:410) | PASS |
| B06 | `useEffect` is a smell | `grep -nE '\buseEffect\('` on changed files | none found | PASS |
| B07 | Standards checklist (01-naming): "a rule in an `INVARIANTS.md` [is] still true" | read apps/pragma/api/src/concert-registrations/INVARIANTS.md in full | `- A preview clone nullifies `poster_s3_key`, since the preview cannot read` / `the production bucket.` at apps/pragma/api/src/concert-registrations/INVARIANTS.md:174-175. The branch removed that nulling at stack.ts:256 and granted the read at stack.ts:65, so the rule is now false. An agent that reads this folder's invariants before changing it, as CLAUDE.md requires, is told the opposite of what the code does. Introduced: this branch (it made the rule false). Fix size: one file (two lines) | FAIL (non-blocking) |
| B08 | Standards checklist (01-naming): "an invariant promising behaviour carries a `Held by:` line" | read apps/pragma/site/src/routes/concerts/INVARIANTS.md in full | the refetch promise at :15 now has `Held by: ... › keeps the poster width when a refetch signs the poster URL again`, and that test exists at ConcertsLandingPage.test.tsx:170 | PASS |
| B09 | Standards checklist (01-naming): a comment says what the code cannot | read in full | the diff adds no comment | PASS |
| B10 | Standards checklist (10-testing): "a test name states the behaviour and the condition" | read the new `it` names | `'lets a concert poster be read from production when the stage names a production bucket'` (uploads.core.test.ts:46); `'lets a preview API read takes and posters, and nothing else, from the production uploads bucket'` (stack.test.ts:399) | PASS |
| B11 | Standards checklist (02-purity): `.core.ts` vs `.utils.ts` | read in full | `canReadFromProductionBucket` stays in `uploads.core.ts`, a band rule about which objects a preview may read | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma exec vitest run --project core --changed e8342197606029c6d2eaf602c8ea79d184577389 --coverage --reporter=verbose` | 0 | PASS. 7 files, 83 tests, including `api/src/uploads/uploads.core.test.ts`, `cdk/test/stack.test.ts` and `site/src/routes/concerts/ConcertsLandingPage.test.tsx`. `uploads.core.ts` at 100% on every axis |
| C02 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:e2e --changed e8342197606029c6d2eaf602c8ea79d184577389 --reporter=verbose` | 0 | PASS. 54 files, 551 tests, including `api/src/uploads/uploads.controller.test.ts` and `api/src/concert-registrations/concert-registrations.controller.test.ts` |
| C03 | @borso-app/pragma | `scripts/mutate-changed.sh e8342197606029c6d2eaf602c8ea79d184577389 apps/pragma` | 0 | PASS. `uploads.core.ts`, 11 killed, 0 survived, score 100 |
| C04 | @borso-app/pragma | every `*.utils.ts` has a sibling `*.utils.test.ts` | 0 missing of 63 | PASS |

`pnpm-lock.yaml` and the catalog are unchanged, so no lockfile run is needed.

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 5: from 768 px, the loading frame is as wide as an A4 poster at the 232 px cap | `it('keeps an A4 frame while the poster loads, then sizes the poster part to the poster')` at apps/pragma/site/src/routes/concerts/ConcertsLandingPage.test.tsx:139, `expect(ticket?.className).toContain('md:ticket-stacked:w-[min(100%,calc((100svh-232px-max(28px,env(safe-area-inset-bottom)))*210/297+4px))]')` at :149-151, before `fireEvent.load(poster)`. This closes D07 of the 12:41 report | PASS |
| D02 | 8: a new preview clones each concert's poster key | `describe('pragma preview schema cloning')` at apps/pragma/cdk/test/stack.test.ts:183, `expect(readSchemaCloneConfig(synthAppStack('preview'))).toEqual({ ... columnsToNullify: { member: ['avatar_s3_key'] } })` at :194-211. Re-adding the `session` entry fails the `toEqual` | PASS |
| D03 | 8: the API signs a poster against production when the preview's bucket lacks it | `it('lets a concert poster be read from production when the stage names a production bucket')` at apps/pragma/api/src/uploads/uploads.core.test.ts:46, `expect(canReadFromProductionBucket('poster/session-1/poster-1.png', true)).toBe(true);` at :47. The fallback that follows the decision is key-agnostic and held by `it('signs a take absent from the preview bucket against the production bucket')` at uploads.controller.test.ts:125, `expect(await signTakeRead('take/song-1/take-1.webm')).toContain('pragma-prod-uploads');` at :131 | PASS |
| D04 | 8: only `poster/` keys join takes, and a lookalike prefix stays in the own bucket | `it('keeps every other object, and a key that only starts like a take, in the own bucket')` at uploads.core.test.ts:55, `expect(canReadFromProductionBucket('posters/session-1.png', true)).toBe(false);` at :58 | PASS |
| D05 | 8: it reads `poster/*` in production's bucket | `it('lets a preview API read takes and posters, and nothing else, from the production uploads bucket')` at apps/pragma/cdk/test/stack.test.ts:399, `expect(grantedResources).toContain(':::pragma-prod-uploads/poster/*');` at :412 | PASS |
| D06 | 8: it writes nothing in production's bucket | same test, `expect(productionGrants).toHaveLength(1);` at :408, `expect(productionGrants[0]?.Action).toBe('s3:GetObject');` at :409 and `expect(grantedResources.match(/pragma-prod-uploads\//g)).toHaveLength(2);` at :413. Deletes go to the own bucket per `it('deletes from the own bucket only, even on a stage that reads takes from production')` at uploads.adapter.test.ts:266, `Bucket: BUCKET` at :271 | PASS |
| D07 | 8 (ADR consequence): production itself never reads from another bucket | uploads.core.test.ts:46, `expect(canReadFromProductionBucket('poster/session-1/poster-1.png', false)).toBe(false);` at :48 | PASS |
| D08 | 9: a poster uploaded on a preview goes to the preview's own bucket | **structural:** `presignPutObject` reads only `readEnv('UPLOADS_BUCKET')` at apps/pragma/api/src/uploads/uploads.adapter.ts:47, and `PresignPutParams` (:35-40) has no `source` field, so no upload can name production | PASS |
| D09 | 9: a poster on the preview's own bucket is read from there | `it('signs a take recorded on the preview against the preview bucket')` at uploads.controller.test.ts:134, `expect(await signTakeRead('take/song-1/take-1.webm')).toContain('pragma-test-uploads');` at :138. After the prefix decision that D03 holds, `resolveReadSource` (uploads.service.ts:85-92) never reads the key's prefix again, so the take case holds the poster case | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep state? | `git diff e8342197...HEAD --name-status` lists no `*.service.ts`, `*.repository.ts` or `*.controller.ts`. The one new module-level binding is `const PRODUCTION_READABLE_PREFIXES = [...] as const` (uploads.core.ts:30), a read-only constant, not per-instance state. The S3 read adds one `HeadObject` per poster read on a preview and writes nothing | PASS |

## Blocking findings

- None.

## Non-blocking findings

- B07: apps/pragma/api/src/concert-registrations/INVARIANTS.md:174-175 still says a preview clone nulls `poster_s3_key` because the preview cannot read the production bucket. This branch made both halves false.

## Notes

- `apps/pragma/api/src/uploads/INVARIANTS.md` states no rule for reading from production. That gap was already there for takes and now covers posters too. Should the rule that a preview reads `take/` and `poster/` keys from production when its own bucket lacks them be written there, with its `Held by:` lines (uploads.core.test.ts:46, uploads.controller.test.ts:125)?
- The `poster/` prefix is written twice. It appears as `POSTER_OBJECT_PREFIX = 'poster'` in the API (concert-registrations.types.ts:42) and as `'poster/*'` in the CDK (stack.ts:65), and `take/` has the same split from before. If one changes, the other does not follow, and no test compares them. Is that acceptable, given the two workspaces share no module?
- ADR-2026-12-09T1308 says a preview created before this change keeps its null poster keys. The posters therefore show only on a new preview, which the operator may not expect on the current PR's preview.

## Verdict: PASS
