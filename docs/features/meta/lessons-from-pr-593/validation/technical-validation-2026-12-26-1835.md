# Technical validation — Friction inventory of PR #593

- Spec: [`../inventory.md`](../inventory.md), a kaizen sweep
- Plan: none, by design for a sweep
- Branch: claude/lessons-from-pr-593
- Base: 1014aa335baf6bfdcd536bc51fa15e96d9fcc555
- Run at: 2026-12-26T18:39:33Z
- Round: 2
- Reviewed: 155d56bd353037d7353a1179cb8675b028fbf35d
- Touched workspaces: @borso-app/pragma, root tooling, documents

This report reads only `e000dd4176a71a04f860b3115bef148b5ed660f1..HEAD`, the commits `dadf7b1e8` and `155d56bd3`. No merge is among them. The other rows stand in [the 18:16 report](./technical-validation-2026-12-26-1816.md) and the two before it. 0 use cases routed to /visual-validation; out of scope for this report.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 44 | The poster address carries the API's host at every place that shows it | apps/pragma/site/src/components/organisms/ConcertTicket.tsx:269; ConcertPublicPagePanel.tsx:210 | ``source={`${API_BASE}${concert.posterUrl}`}`` and ``source={`${API_BASE}${posterUrl}`}``. A grep of `posterUrl` over the site finds no other image. `API_BASE` is empty on one origin (api.client.ts:14), so production keeps its address | PASS |
| A02 | 44 | "whose site tests now take the API's shape" | apps/pragma/site/src/lib/queries/change-requests.queries.test.tsx:256 | `posterUrl: 'https://cdn.example/poster.png'` is still there. The tests of the panel, the ticket and the landing page do take the shape. Nothing breaks, because this test compares cached rows and renders no image. Fix size: one line | FAIL (non-blocking) |
| A03 | 18, 44 | The dantotsu's countermeasure names the host | docs/dantotsus/the-poster-address-that-changed-at-every-read.md:48 | "The site puts the API's host in front, because a preview's API answers on a host of its own." It matches the code | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A02, the poster is a broken picture on every preview | `dadf7b1e8` ConcertTicket.tsx:269 and ConcertPublicPagePanel.tsx:210, both prefixed with `API_BASE`. The preview build sets it to the API's host (.github/workflows/preview.yml:152). Read in the code, not seen on a screen: the preview's one upcoming concert has `"posterUrl":null` | PASS |
| R02 | D05, no site test gives the API's address with the API on another host | `dadf7b1e8` ConcertTicket.test.tsx:15, asserted at line 32. Probed: without the prefix in the ticket, the test goes red, expected `https://api.example.test/api/…`, received `/api/…`. The panel is D02 below | PASS |
| R03 | B05, the gate's header gave 0.01 s | `dadf7b1e8` scripts/check-docs-state-no-moment.sh:7 says 0.07 s. It took 0.06 s here | PASS |
| R04 | B06, a test name described a refetch that signs again | `dadf7b1e8` ConcertsLandingPage.test.tsx:193, `keeps the poster width when a member replaces the poster`. The test swaps `file=1.png` for `file=2.png` | PASS |
| R05 | Note dismissed by the message of `dadf7b1e8`: the poster of a past concert opens to whoever holds the concert's id, "which nobody can guess and which only shows a picture made to be public" | Both halves hold. The id is random, `uuid('id').primaryKey().defaultRandom()` (sessions.schema.ts:13), and `readPoster` answers only with the `posterS3Key` of a concert (concert-poster.service.ts:13 to 15), which is the picture of the public page | PASS |

The two other notes were acted on. The dantotsu now says 114 lines in 70 files, the count the last report measured. The decision of 2026-12-13 reads "stay, provisionally", which keeps the sense of its first wording, "stay for now".

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` over the five changed `.tsx` files | exit 0, no output | PASS |
| B02 | No type assertion, no `any` | `grep -nwE 'any\|as [A-Za-z]+'` over the same files | Only `as const`, an import alias and test names | PASS |
| B03 | Types | `pnpm --filter @borso-app/pragma run typecheck` | no error printed | PASS |
| B04 | Document gates | named paths, vocabulary paths, coupled lists, ADR numbers and criteria, English, dated records, spec records, numbered sequences, knowledge triggers, negative claims, media, moments, doc links, dantotsu front matter, `scripts/kaizen.sh balance` | all pass. Balance: added 225, removed 225 | PASS |
| B05 | Standards checklist | `ConcertTicket.tsx` and `ConcertPublicPagePanel.tsx` read against the `reviewer` bullets, for the changed lines | No finding | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed e000dd4176a71a04f860b3115bef148b5ed660f1 --coverage --reporter=verbose` | 0 (13 files, 464 tests, `ConcertTicket.test.tsx` among them). The coverage summary reads 0/0, so it measured no file | PASS |
| C02 | @borso-app/pragma | e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | root tooling | `pnpm exec vitest run scripts/check-docs-state-no-moment.test.ts --reporter=verbose` | 0 (1 file, 12 tests) | PASS |

Every `*.utils.ts` of pragma has a sibling test.

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | The public ticket loads the poster from the API's host | `it('loads the poster from the host of the API, as on a preview')` at ConcertTicket.test.tsx:15, line 32: ``toBe(`${API_ON_ANOTHER_HOST}${POSTER_URL}`)`` | PASS |
| D02 | The members' panel loads the poster from the API's host | None found. Probed: with `source={posterUrl}` back in `ConcertPublicPagePanel.tsx:210`, the panel, ticket, landing page and change-request tests all pass, 213 of 213. The panel's test checks `src` at line 179 with an empty `API_BASE`, so both forms give the same text. Non-blocking, because the code is right and nothing breaks if it ships. The gap is that the same defect could return on this one call site unseen. Fix size: one file | FAIL (non-blocking) |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None | Does the diff write to a database or keep state? | `git diff --stat` for the round lists no `*.service.ts`, `*.repository.ts` or `*.controller.ts`, and the diff adds no module-level variable to a source file | PASS |

## Blocking findings

None.

## Non-blocking findings

- A02 — One site test still gives the poster an absolute address, while row 44 says the site tests take the API's shape.
- D02 — No test holds the API's host on the poster of the members' panel. Removing the prefix there leaves every test green.

## Notes

- The dantotsu says the preview of PR #599 served the 1414 x 2000 poster of a real concert. I could not measure it again, because the only concert the preview's public list gives has no poster now.

## Verdict: PASS
