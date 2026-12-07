# Technical validation — List concert sign-ups newest first

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: absent (Tier 1, no plan)
- Branch: claude/brave-allen-ytr0t5
- Base: 29b29b814fc77465c867c1e2f2968abf087652b6
- Run at: 2026-12-07T19:44:40Z
- Round: 1
- Reviewed: 6fa02746d0c5d40b4e1c362c49f7f140cb18c1b7
- Touched workspaces: @borso-app/pragma

The spec is in the short form (*What a member sees*, *Evidence*, *Out of scope*). Category A and D rows are built from its numbered bullets and its *Evidence* bullets, files taken from the diff. *Out of scope* bullets are deferrals and get no row. HEAD stayed at the reviewed SHA for every run. No merge commit sits above the base. 0 use cases routed to /visual-validation; out of scope for this report.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A00 | Plan | plan absent; files taken from the diff | n/a | n/a | UNVERIFIABLE (non-blocking) |
| A01 | Behaviour 1, Evidence 1 | `GET /api/concert-registrations/concerts/:sessionId/registrations` answers registrations ordered by `registered_at` descending | apps/pragma/api/src/concert-registrations/concert-registrations.repository.ts:183-187 | `.from(concertRegistrationTable)` / `.where(eq(concertRegistrationTable.sessionId, sessionId))` / `.orderBy(desc(concertRegistrationTable.registeredAt));` | PASS |
| A02 | Behaviour 1 | The order reaches the response unchanged | apps/pragma/api/src/concert-registrations/concert-registrations.service.ts:313-318; concert-registrations.core.ts:107 | `listRegistrationsOfConcert(sessionId),` ... `return projectRegistrationList(registrations, members, songs);`; `return registrations.map((registration) => {` | PASS |
| A03 | Evidence 2 | The site renders the array in the order the API sends it, no front-end change | apps/pragma/site/src/components/organisms/ConcertRegistrationsCard.tsx:85,140; apps/pragma/site/src/lib/queries/concert-registrations.queries.ts:196 | `const registeredPeople = registrations.data?.registrations ?? [];` ... `{registeredPeople.map((registration) => (`; `return response.json();` (no `select`, no sort, no `setQueryData` on this key) | PASS |
| A04 | Behaviour 2 | Order follows `registered_at`, the moment the sign-up was stored; an answer added later does not move the fan | apps/pragma/api/src/concert-registrations/concert-registrations.service.ts:115; concert-registrations.repository.ts:11-13 | `registeredAt: params.now,` set on insert only; `export type RegistrationAnswerShape = Partial<` / `Pick<ConcertRegistrationRow, 'comingForMemberId' \| 'wishedSongId'>` so `updateRegistrationAnswersWithin` cannot write `registeredAt` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware apps/pragma/api/src/concert-registrations/concert-registrations.repository.ts apps/pragma/api/src/concert-registrations/concert-registrations.controller.test.ts` | exit 0, no output | PASS |
| B02 | No abbreviations / 1-letter locals, names carry intent | read diff | new locals `signUps`, `signUp`, `registrationId`, `listed`; none abbreviated | PASS |
| B03 | Magic numbers and strings are named constants | read diff | production change is one token (`asc` to `desc`); test literals are fixture data | PASS |
| B04 | No type assertion beyond `as const` / `as unknown`, no `any` | `grep -nP '\bany\b\|\bas (?!const\|unknown)'` on repository.ts | none found | PASS |
| B05 | `noUncheckedIndexedAccess` honoured | read diff | no indexed access added | PASS |
| B06 | `useEffect` is a smell | `grep -nE '\buseEffect\('` on changed files | none found (no site file changed) | PASS |
| B07 | Standards checklist: "a repository returns rows, arrays and counts rather than a shape it derived" (04-backend-architecture.md:251) | repository.ts read in full | `listRegistrationsOfConcert` still returns `ConcertRegistrationRow[]` from `REGISTRATION_PROJECTION`; Introduced: n/a | PASS |
| B08 | Standards checklist: "a test name states the behaviour and the condition" (10-testing.md:225) | controller.test.ts diff | `it('lists the registrations of a concert newest first', …)` at controller.test.ts:403 | PASS |
| B09 | Standards checklist: "a definition in a `VOCABULARY.md` and a rule in an `INVARIANTS.md` are still true" (01-naming.md:317) | `grep -i 'oldest\|ascending\|in the order'` on apps/pragma/VOCABULARY.md and concert-registrations/INVARIANTS.md | no ordering claim in either; INVARIANTS.md:8-10 lists `registered_at` as a column only | PASS |
| B10 | Other `reviewer` bullets (02, 03, 05, 06, 07, 08, 09, 11, 12, 14) | read against the diff | no site file, schema, i18n key, effect, disable comment, multi-table write or hook check changed; nothing to apply | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm exec vitest run --project core --changed $(git rev-parse 29b29b81…) --coverage --reporter=verbose` (in apps/pragma) | 0; 3 files, 15 tests (main.test.ts, stale-scope-coverage.test.ts, tool-coverage.test.ts). No core test covers the repository, which is e2e territory | PASS |
| C02 | @borso-app/pragma | `DATABASE_URL=$(../../scripts/local-postgres.sh start pragma) pnpm exec vitest run --project back-e2e --project back-e2e-assistants --changed $(git rev-parse 29b29b81…) --reporter=verbose` | 0; 53 files, 549 tests, including `api/src/concert-registrations/concert-registrations.controller.test.ts` (33 tests) and `lists the registrations of a concert newest first` | PASS |
| C03 | @borso-app/pragma | mutation (`scripts/mutate-changed.sh`) | not run: no `.core`, `.utils` or `.adapter` file changed | PASS |
| C04 | @borso-app/pragma | every `*.utils.ts` has a sibling `*.utils.test.ts` | loop over `git ls-files 'apps/pragma/**/*.utils.ts'` printed no MISSING | PASS |
| C05 | lockfile | `pnpm-lock.yaml` / catalog unchanged | not in `--name-status` | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Behaviour 1: the list answers the most recent sign-up first and the oldest last | `it('lists the registrations of a concert newest first', …)` at apps/pragma/api/src/concert-registrations/concert-registrations.controller.test.ts:403. Inserts Ana (11-01), Cleo (11-03), Bea (11-02) out of order, so neither insertion order nor ascending order passes. Assertion at :425 `expect(listed.registrations.map(({ firstName }) => firstName)).toEqual(['Cleo', 'Bea', 'Ana']);` | PASS |
| D02 | Behaviour 1: the card shows that order | **structural:** the card maps the response array with no sort, ConcertRegistrationsCard.tsx:140 `{registeredPeople.map((registration) => (`, and the query returns `response.json()` untouched (concert-registrations.queries.ts:196) | PASS |
| D03 | Behaviour 2: an answer added later does not move the fan | **structural:** `RegistrationAnswerShape` (repository.ts:11-13) is `Pick<…, 'comingForMemberId' \| 'wishedSongId'>`, so the only update path on the table (`updateRegistrationAnswersWithin`, repository.ts:167-177) cannot write `registeredAt` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write or keep state? | `git diff <base>...HEAD -- '*.service.ts' '*.repository.ts' '*.controller.ts' \| grep -nE 'insert\(\|update\(\|delete\(\|onConflict\|transaction\('` printed nothing (exit 1); module-level `let`/`new Map\|Set` grep on the api diff printed nothing. The only change is the `orderBy` of a read (repository.ts:187) | PASS |

## Blocking findings

- none

## Non-blocking findings

- none

## Notes

- A00: the plan is absent by design (Tier 1). Files were taken from the diff.
- Two sign-ups with the same `registered_at` have no tie-breaker in `.orderBy(desc(concertRegistrationTable.registeredAt))` (repository.ts:187), so Postgres may return them in either order between two reads. Should a second key (such as `id`) fix their relative order, or is a swap between equal timestamps acceptable? The spec does not say, and `registeredAt` is `params.now` per request, so a tie needs two sign-ups in the same millisecond.
- The edited assertion at controller.test.ts:296 now sorts the emails before comparing. That test is about two addresses both being stored, not order, so the change keeps its claim.

## Verdict: PASS_EXCEPT_UNVERIFIABLE
