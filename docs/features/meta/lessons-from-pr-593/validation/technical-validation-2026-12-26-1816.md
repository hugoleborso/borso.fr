# Technical validation — Friction inventory of PR #593

- Spec: [`../inventory.md`](../inventory.md), a kaizen sweep
- Plan: none, by design for a sweep
- Branch: claude/lessons-from-pr-593
- Base: 1014aa335baf6bfdcd536bc51fa15e96d9fcc555
- Run at: 2026-12-26T18:31:05Z
- Round: 1, on the revision made since the round-2 report that passed
- Reviewed: e000dd4176a71a04f860b3115bef148b5ed660f1
- Touched workspaces: @borso-app/pragma, mois-des-darons, talos, root tooling, documents

This report covers the two commits made since the last review, `350f1ca7e` and `e000dd417`. The merge `61edb02c2` brought PR #597 and is left out. The other rows stand in [the 16:46 report](./technical-validation-2026-12-26-1646.md) and [the 17:07 report](./technical-validation-2026-12-26-1707.md). 0 use cases routed to /visual-validation by the inventory.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 18 | The lists carry a stable poster address | apps/pragma/api/src/concert-registrations/concert-registrations.service.ts:72, 251 | `posterUrl: buildPosterAddress(concert.id, concert.posterS3Key),` in the public list and in the announcement | PASS |
| A02 | 18 | "That route signs the address when a browser asks for the picture, and redirects to it" (dantotsu), on every deployed site | apps/pragma/api/src/concert-registrations/concert-registrations.core.ts:72; apps/pragma/site/src/components/organisms/ConcertTicket.tsx:268; ConcertPublicPagePanel.tsx:209 | The API answers a path with no host, `/api/concert-registrations/concerts/<id>/poster?file=<name>`, and the site puts it in the image as it is, `source={concert.posterUrl}`. A preview's API is on another host (`.github/workflows/preview.yml:152`), and its site host answers 404 to `/api/` (infra/cdk/test/unit/cf-host-routing-function.test.ts:147). Failing case: on `pragma-pr-<n>.preview.borso.fr`, a concert with a poster requests `https://pragma-pr-<n>.preview.borso.fr/api/concert-registrations/concerts/<id>/poster?file=a.png` → 404, a broken picture on the public page and in the concert's panel. Before this branch the signed address was absolute and the picture showed. Production and local development share one origin and are not affected. The calendar link of the same ticket already does it right, `buildConcertCalendarUrl(API_BASE, …)` (concert-ticket.core.ts:62). Read in the code, not seen on a preview: the API of PR #599's preview answered 404 to `/upcoming`, so none was serving. Introduced: this branch. Fix size: 2 call sites | FAIL (blocking) |
| A03 | 18 | The browser keeps the redirect four of the five minutes of the signature | concert-registrations.types.ts:104; controller.ts:59 | `UPLOAD_URL_EXPIRES_SECONDS - SECONDS_PER_MINUTE`, sent as `private, max-age=240` | PASS |
| A04 | 18 | "No other list signs an address" (dantotsu) | apps/pragma/api/src | `grep -rn mintChartGetUrl` finds the poster route and `uploads.controller.ts:22`, which signs one file | PASS |
| A05 | 43 | `scripts/kaizen.sh balance` refuses an inventory that holds a question | scripts/kaizen.sh:137 | `grep -E '^\+\|.*\| question[^|]*\|$'` over the added lines, then `exit 1`. On this branch it passes, added 222, removed 223 | PASS |
| A06 | 43 | The skill no longer opens a draft for a question | .claude/skills/after-task-kaizen/SKILL.md:57 | "merge it once clean, unless it deploys an application. He then merges. Never hold a fix for that." | PASS |
| A07 | 05, 42, 43 | The seeds of mois-des-darons and talos keep their ids, except the events of talos | apps/mois-des-darons/test/dev-database.setup.ts:24; apps/talos/test/dev-database.setup.ts:75 | `await seedWithStableIds('talos', …)`. Measured by running `dev:db` twice for each: the 172 id values of mois-des-darons are identical, and in talos only the 106 `memory_event.id` differ. No `stable_` default is left | PASS |
| A08 | 01, 43 | No ADR, spec or plan states a moment, and the gate reads whole files | scripts/check-docs-state-no-moment.sh:21 | `git ls-files -z -- "${DOCUMENTS[@]}" \| xargs -0 grep -niE "$MOMENT"`. The gate exits 0 on the tree, and refuses the tree before the commit. CI runs it at ci.yml:136 | PASS |
| A09 | 05 | The fix of the last report's D03 | apps/pragma/test/stable-seed.test.ts:49 | `expect(crypto.randomUUID()).not.toContain(COUNTED_ID_PREFIX);`. Probed: with the restore removed, the test goes red on this line | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` over the changed `.ts` files | exit 0, no output | PASS |
| B02 | No type assertion, no `any` | `grep -nwE 'any\|as [A-Za-z]+'` over the same files | Only `as const`, SQL and prose | PASS |
| B03 | Types | `typecheck` in pragma, mois-des-darons and talos | exit 0 for each | PASS |
| B04 | Document gates and dead code | named paths, vocabulary paths, coupled lists, ADR numbers and criteria, English, racy pipelines, spec records, numbered sequences, doc links, dantotsu front matter, dated records, knowledge triggers, negative claims, knip | all exit 0 | PASS |
| B05 | Standards checklist: "a new check on the commit answers *Earning the run*" | read in full | `one run takes 0.01 s` at scripts/check-docs-state-no-moment.sh:7 was measured on added lines. The gate now reads every document, and one run took 0.07 s here. Introduced: this branch. Fix size: one line | FAIL (non-blocking) |
| B06 | Standards checklist: "a test name states the behaviour and the condition" | read beside the change | `keeps the poster width when a refetch signs the poster URL again` at apps/pragma/site/src/routes/concerts/ConcertsLandingPage.test.tsx:188 describes a refetch the API no longer makes. Introduced: this branch, by the change of address. Fix size: one file | FAIL (non-blocking) |

Every other `reviewer` bullet was read against the changed sources, with no finding. The new rule in `INVARIANTS.md` is true of the API, and the test it names asserts it.

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed 1014aa335baf6bfdcd536bc51fa15e96d9fcc555 --coverage --reporter=verbose` | 0 (679 files, 7132 tests, coverage 100 %) | PASS |
| C02 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:e2e --changed 1014aa335baf6bfdcd536bc51fa15e96d9fcc555 --reporter=verbose` | 0 (75 files, 849 tests, `concert-registrations.controller.test.ts` and `stable-seed.test.ts` among them) | PASS |
| C03 | @borso-app/mois-des-darons | `pnpm --filter @borso-app/mois-des-darons run test:e2e --changed 1014aa335baf6bfdcd536bc51fa15e96d9fcc555 --reporter=verbose` | 0 (23 files, 209 tests). `test:core --changed` selects no file | PASS |
| C04 | @borso-app/talos | `test:core --changed` with the same base | 0, no file selected: only `test/dev-database.setup.ts` changed, and A07 ran it. e2e not run: no api/ or domain/ file changed | PASS |
| C05 | root tooling | `pnpm exec vitest run scripts/check-docs-state-no-moment.test.ts scripts/kaizen.test.ts --reporter=verbose` | 0 (2 files, 30 tests) | PASS |

No `*.utils.ts` changed.

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | An unchanged list answers 304 while a concert has a poster | `it('signs a poster upload under its concert and shows the poster once it is set')` at concert-registrations.controller.test.ts:928, line 971: `expect(secondRead.status).toBe(304)`, ten minutes later. Probed: with the time in the address and the earlier checks loosened, it answers 200 and goes red | PASS |
| D02 | The route redirects to the signed file and the browser keeps it four minutes | Same test, lines 959 to 961: `toBe(302)`, `toContain(signed.s3Key)`, `toBe('private, max-age=240')` | PASS |
| D03 | The address changes with the poster | `it('names a poster by its concert and its file, …')` at concert-registrations.core.test.ts:244: `…/poster?file=a%26b.png` | PASS |
| D04 | No poster, a practice, an unknown concert | `it('has no poster to show for a concert without one, …')` at controller.test.ts:981: `[404, 'no-poster']`, then `[422, 'not-a-concert']` twice | PASS |
| D05 | The site shows the poster when its API is on another host | None found. The site's tests give an absolute `https://cdn.example/poster.png`, a shape the API no longer sends, so none can catch A02 | FAIL (blocking) |
| D06 | The gate reads a line already in a file | `it.each(…)('refuses a moment added to %s')` at check-docs-state-no-moment.test.ts:60: `toContain(…:3:…)`. **structural:** `git ls-files` at line 21 of the gate names files and no range | PASS |
| D07 | A sweep with a question is refused | `it('refuses a sweep whose inventory leaves the operator a question')` at scripts/kaizen.test.ts:96: `expect(stdout).toContain('\| 18 \| the poster')` and `expect(status).toBe(1)` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `patchAnnouncement` → `updateConcertAnnouncement` (concert-registrations.service.ts:277) | Check-then-write | Existing path; the diff only drops `now`. The key check reads the request, `isPosterKeyAcceptable(params.posterS3Key, params.sessionId)`, and no stored count. One `UPDATE` of one row | PASS |
| E02 | `limitPosterReads` (concert-registrations.controller.ts:64) | Per-process state | `buildAudienceRateLimiter(CONCERT_POSTER_READ_BUDGET)` counts per Lambda instance, which its blueprint states and accepts. No spec sets a limit for the application | PASS |
| E03 | `seedMonth` (mois-des-darons test-seed.service.ts:34) | Check-then-write | `for (const member of SEED_MEMBERS) …` signs members up one after the other. Test route and local seed only | PASS |

## Blocking findings

- A02 — On every pragma preview, a concert's poster is a broken picture: the address has no host, and the preview's site host answers 404 to `/api/`. Prefix it with `API_BASE`, as the calendar link does.
- D05 — No site test gives the poster address the shape the API sends, with the API on another host.

## Non-blocking findings

- B05 — The gate's header still gives the cost of reading added lines, 0.01 s.
- B06 — A site test describes a poster address signed again at each refetch, which no longer happens.

## Notes

- The dantotsu says the gate listed 116 lines in 72 files. The shipped gate over the tree just before the commit, `61edb02c2`, lists 114 lines in 70 files. Which tree gave 116?
- `docs/features/meta/skills-into-structure/spec/spec.md:42` records an operator decision of 2026-12-13. It said five skills "stay for now" and now says they "stay". Did he mean it to be lasting?
- The new route shows the poster of a past concert to anyone who holds the concert's id. Before, the public list gave only upcoming ones. An image in the members' panel sends no session on a preview, so a gate would break it there. Is that opening accepted?

## Verdict: FAIL
