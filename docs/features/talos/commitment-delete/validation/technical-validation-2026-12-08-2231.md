# Technical validation — Delete a commitment

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (the brief passed `none`)
- Branch: claude/talos-commitment-delete
- Base: 30075403f9f57e8cc936246aa11d935c49db91c2 (the brief's `300754034ac4…` named no commit; `git rev-parse 30075403` resolved it)
- Run at: 2026-12-08T22:33:23Z
- Round: 1
- Reviewed: ee48a282ab4ad2c98a974b706d1719082dcd0468
- Touched workspaces: @borso-app/talos (site only)

Scope. The base is the branch head right after `main` was merged in, so the diff is the single commit `ee48a282` ("fix(talos): leave a detail page opened directly to its list"). It answers visual validation row 12 of `visual-validation-2026-12-08-2214.md`. `git rev-list --merges <base>..HEAD` prints nothing. The API, the operation and the list action sheets were reviewed by the two earlier technical validation reports on this branch and are not in this diff, so categories A and D hold only the spec bullet this diff changes, "Confirming deletes the commitment and goes back.", plus the direct-load edge case visual row 12 raised. Pure deferrals in *Out of scope* (create path, undo, wikilinks, external contract) get no row. 0 use cases routed to /visual-validation in this diff's scope (the 375 px evidence is unchanged by this diff). HEAD stayed at the reviewed SHA for every run.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviours / PWA | "Confirming deletes the commitment and goes back." (arrived from a list) | apps/talos/site/src/components/organisms/CommitmentDetail.tsx:47-50, apps/talos/site/src/lib/back-navigation.core.ts:19 | `deleteCommitment.mutate({ path });` / `goBack();` and `if (entryIndex > FIRST_ENTRY_INDEX) return { kind: 'go-back' };` | PASS |
| A02 | Behaviours / PWA, visual row 12 | Same claim when the page is the first entry of the tab (opened from a notification or a link): it must leave the deleted commitment | apps/talos/site/src/lib/back-navigation.core.ts:16-21, back-navigation.hook.ts:9-13, CommitmentDetail.tsx:20 | `const entryIndex = routerState.success ? routerState.data.idx : FIRST_ENTRY_INDEX;` / `return { kind: 'replace', href: fallbackHref };` / `replace: (href) => void navigate(href, { replace: true }),` / `useBackNavigation(COMMITMENT_LIST_ROUTE)` | PASS |
| A03 | Visual row 12 note | « Retour » on a directly opened commitment page did nothing | CommitmentDetail.tsx:34 | `<Button variant="quiet" size="icon" aria-label={t('brain.page.back')} onClick={goBack}>` | PASS |
| A04 | Route constant | The fallback is the « Engagements » route the app actually serves | apps/talos/site/src/App.tsx:106-107, wikilinks.core.ts:5 | `export const COMMITMENT_LIST_ROUTE = '/commitments';` / `<Route path={COMMITMENT_LIST_ROUTE} element={<CommitmentsPage />} />` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <11 changed files>` | exit 0, no output | PASS |
| B02 | knip (unused exports and files) | `pnpm exec knip --preprocessor ./scripts/knip/skip-untracked-files.ts` | exit 0, no output | PASS |
| B03 | No abbreviations / 1-letter locals | read in full | `goBack`, `entryIndex`, `routerState`, `fallbackHref`, `laterPaths`, `offset`; none found | PASS |
| B04 | Magic numbers and strings are named constants | read in full | `FIRST_ENTRY_INDEX = 0` (back-navigation.core.ts:3), `PREVIOUS_ENTRY = -1` (back-navigation.hook.ts:4), `BRAIN_ROUTE`, `COMMITMENT_LIST_ROUTE` (wikilinks.core.ts:4-5), `FIRST_ENTRY_KEY` (router-history.test-utils.ts:1) | PASS |
| B05 | No `any`, assertions limited to `as const` / `as unknown` | `grep -nP '\bany\b'` and `grep -nE ' as [A-Za-z{]'` on changed files | none found | PASS |
| B06 | `noUncheckedIndexedAccess` | `grep -nE '\[[0-9]+\]'` and read in full | none; `const [firstPath, ...laterPaths] = paths;` is typed `readonly [string, ...string[]]` (router-history.test-utils.ts:3-4) | PASS |
| B07 | `useEffect` is a smell | `grep -nE '\buseEffect\('` on changed files | none found; the hook reads `window.history.state` inside the click handler (back-navigation.hook.ts:10) | PASS |
| B08 | Standards checklist (03): "untrusted input is parsed with Zod rather than annotated into shape" | read in full | `const routerHistoryStateSchema = z.object({ idx: z.number().int() });` and `routerHistoryStateSchema.safeParse(historyState)` at back-navigation.core.ts:4,17; `historyState: unknown` | PASS |
| B09 | Standards checklist (01): "a `build…`, `project…` or `select…` returns what its verb says" | read in full | `selectBackStep(...): BackStep` returns a derived union, no I/O (back-navigation.core.ts:16); `applyBackStep` dispatches to a visitor | PASS |
| B10 | Standards checklist (01): "a comment documents something the code cannot say" | read in full | no comment added besides `// @FollowsBlueprint` markers | PASS |
| B11 | Standards checklist (01): "a file name says what the file holds" | read in full | `back-navigation.core.ts`, `back-navigation.hook.ts`, `router-history.test-utils.ts` hold exactly that | PASS |
| B12 | Standards checklist (02): "the choice between `.core.ts` and `.utils.ts`" | read in full | Where « Retour » leads when the page was opened directly is a product rule visual row 12 judged, so `.core.ts` matches the "would a product manager recognise it" test in 02-purity-and-core-files.md:139 | PASS |
| B13 | Standards checklist (10): "a test name states the behaviour and the condition" | read the 9 new or changed `it(` names | e.g. `'lands on the commitments list after deleting a commitment opened directly'` (CommitmentDetail.test.tsx:101), `'replaces the page with the fallback when the entry carries no router state'` (back-navigation.core.test.ts:20) | PASS |
| B14 | Standards checklist (05): "a route composes organisms and owns no layout primitive" | App.tsx diff | only route paths moved to constants (App.tsx:106-107, 115) | PASS |
| B15 | Remaining `reviewer` bullets (VOCABULARY/INVARIANTS, repositories, transactions, rate limits, i18n keys, styling, pre-commit checks, disable comments, prop booleans, pointer writes) | diff scope | no changed `VOCABULARY.md`, `INVARIANTS.md`, API, styling, i18n catalogue, hook script or disable comment | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/talos | `pnpm --filter @borso-app/talos exec vitest run --project core --changed 30075403f9f57e8cc936246aa11d935c49db91c2 --coverage --reporter=verbose` | 0 (21 files, 181 tests; names back-navigation.core.test.ts, CommitmentDetail.test.tsx, TodoDetail.test.tsx, BrainPageView.test.tsx) | PASS |
| C02 | @borso-app/talos | e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/talos | `scripts/mutate-changed.sh 30075403f9f57e8cc936246aa11d935c49db91c2 apps/talos` | 0; back-navigation.core.ts 15/15 killed, wikilinks.core.ts 47/47 killed, score 100.00 | PASS |
| C04 | @borso-app/talos | every `*.utils.ts` has a sibling `*.utils.test.ts` | loop over `lib/*.utils.ts` and `components/*/*.utils.ts`: none missing; the diff adds no `.utils.ts` | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Confirm on the commitment page, arrived from a list: deletes and goes back | `it('deletes the commitment once confirmed, goes back and says so')` at apps/talos/site/src/components/organisms/CommitmentDetail.test.tsx:87, history `['/liste', COMMITMENT_HREF]`; fails on `await flushUntil(() => screen.queryByText('liste') !== null);` (:93, throws on timeout) and the DELETE path `toEqual` (:95-97) | PASS |
| D02 | Confirm on a commitment page opened directly: lands on the list, deleted page not left in history | `it('lands on the commitments list after deleting a commitment opened directly')` at CommitmentDetail.test.tsx:101, history `[COMMITMENT_HREF]`; fails on `expect(window.location.pathname).toBe('/commitments');` (:110) and `expect(window.history.length).toBe(entriesBefore);` (:111) | PASS |
| D03 | « Retour » on a commitment page opened directly leads to the list | `it('lands on the commitments list with the back arrow when opened directly')` at CommitmentDetail.test.tsx:123; fails on `expect(window.location.pathname).toBe('/commitments');` (:129) | PASS |
| D04 | « Retour » after arriving from a list still goes back, not to the fallback | `it('goes back to where the owner came from with the back arrow')` at CommitmentDetail.test.tsx:114; fails on `expect(window.location.pathname).toBe('/liste');` (:120) | PASS |
| D05 | The decision itself: index above 0 goes back, index 0 or no router state replaces | back-navigation.core.test.ts:7, :13, :20; fails on `toEqual({ kind: 'go-back' })` (:8-10) and `toEqual({ kind: 'replace', href: FALLBACK_HREF })` (:14-17, :22) | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Write paths and per-process state | `git diff <base>...HEAD -- '*.service.ts' '*.repository.ts' '*.controller.ts'` prints 0 lines; `grep -nE '^\+(let \|const [a-zA-Z]+ = new (Map\|Set))'` on the app diff prints nothing. The new module-level values are constants (`FIRST_ENTRY_INDEX`, `PREVIOUS_ENTRY`, the route strings) | PASS |

## Blocking findings

- none

## Non-blocking findings

- none

## Notes

- The spec says only "goes back". Where back leads on a page opened directly (the « Engagements » list, by replace) is the implementer's reading of visual row 12, and the spec does not name it. Should the spec carry that sentence so the next visual run checks it against text rather than against the fix?
- The same change reaches two screens the spec does not name. The todo page's « Retour » and « Supprimer » now land on `/todos?list=<list>` on a direct load (TodoDetail.tsx:41, covered at TodoDetail.test.tsx:155 and :167). The second-brain page's « Retour » now lands on `/brain` (BrainPageView.tsx:67), and no test opens that page directly. Each replaces a back arrow that did nothing, so it reads as a defect fix rather than a product call. Is a direct-load test on BrainPageView wanted, given that the fallback there has no assertion?
- `back-navigation.hook.ts:6` claims `// @FollowsBlueprint hook-stateful-helper`, "Hook Owning State And Returning Callbacks", yet the hook owns no state and only returns one callback. No blueprint in the index fits a stateless callback hook. Should the marker be dropped, or should a blueprint for this shape be recorded?

## Verdict: PASS
