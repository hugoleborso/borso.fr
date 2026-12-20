# Technical validation — The owner sees each learning Talos drew from a friction, and accepts or refuses it on one screen

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1, no plan by design)
- Branch: claude/talos-apprentissages
- Base: 067f6c5cab05c015e4d8fe1becfedb30e4657f26
- Run at: 2026-12-20T17:38:29Z
- Round: 1
- Reviewed: a1a1fcbcaf4af04e933bfafbd73e29e68c75f3ae
- Touched workspaces: @borso-app/talos

The spec is in the short form (sections S0 to S4, *Data shape*, *Out of scope*), so categories A and D are built from its bullets in order. *Out of scope* (moving the weekly grouped proposals, merging the branch) is a deferral and gets no row. 5 use cases routed to /visual-validation; out of scope for this report (S2.1 page does not scroll at 375 × 667 and only the list scrolls, S2.2 two-line cut, S2.2 colored dot drawn, S2.3 diff in monospace scrolling on its own, S3.1 bronze dot drawn under the header). No merge commit sits above the base (`git rev-list --merges` printed nothing).

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | S0.1 | A proposal page is rendered from its columns first, then the other attributes, a column winning | apps/talos/api/src/memory/page-rendering.core.ts:227-239 | `['categorie', proposal.category],` … `...expiry,` … `return renderRecordPage({ ...columns, ...proposal.attributes, ...columns }, proposal.body);` | PASS |
| A02 | S0.1 | `expire` only when set | apps/talos/api/src/memory/page-rendering.core.ts:228-229 | `proposal.expiresOn === null ? [] : [['expire', proposal.expiresOn]];` | PASS |
| A03 | S0.2 | The same rendering serves the list | apps/talos/api/src/memory/memory-files.service.ts:44,78 | `renderProposalPage({ ...row, attributes: decodeAttributes(row.attributes) })` ; `proposal: async () => renderProposals(await listProposals()),` | PASS |
| A04 | S0.2 | The same rendering serves the decision and its cancellation | apps/talos/api/src/memory/memory-pwa.service.ts:119 (read by `editProposal`, proposals.service.ts:55) | `markdown: renderProposalPage({ ...row, attributes: decodeAttributes(row.attributes) }),` | PASS |
| A05 | S0.2 | The same rendering serves the page read by slug | apps/talos/api/src/memory/memory-page.core.ts:59-62 | `if (proposal !== null) { const attributes = decodeAttributes(proposal.attributes); return { type: 'proposal', markdown: renderProposalPage({ ...proposal, attributes }) };` | PASS |
| A06 | Data shape | `Proposal` gains `learning?: { destination, branch, commit, diff }`, set for `apprentissage` | apps/talos/domain/proposal.core.ts:40,115 | `learning: learningSchema.optional(),` ; `...(category === LEARNING_CATEGORY ? { learning: readLearning(frontMatter, body) } : {}),` | PASS |
| A07 | Data shape | `diff` is the content of the first fenced block of `## Diff`, else the section text; missing is `''` | apps/talos/domain/proposal.core.ts:59,83-85 | `const FENCED_BLOCK_PATTERN = /```[^\n]*\n([\s\S]*?)\n```/;` … `return match === null ? section : String(match[1]);` Failing case (probe run): body `## Diff\n\n```diff\n```\n` (an empty fenced block) → `learning.diff === '```diff\n```'`, where the spec gives the block's content, `''`. The pattern needs a line break before the closing fence, so an empty block falls through to the raw section and the sheet shows the two fence lines instead of « Aucun diff joint. ». | FAIL (blocking) |
| A08 | Data shape | `GET /api/today` gains `pendingLearningCount`; `pendingProposalCount` no longer counts learnings | apps/talos/api/src/today/today.service.ts:30-33 | `const pending = proposals.filter((proposal) => isProposalPending(proposal, date));` … `pendingProposalCount: pending.filter((proposal) => !isLearning(proposal)).length,` `pendingLearningCount: pending.filter(isLearning).length,` | PASS |
| A09 | S1.1, S1.2 | A pending learning never expires; other categories expire as before | apps/talos/domain/proposal.core.ts:127-129 | `if (isLearning(proposal)) return false;` `return (proposal.expiresOn ?? NEVER_EXPIRES) < today;` | PASS |
| A10 | S2 | Screen at `/learnings` | apps/talos/site/src/App.tsx:101; learning-board.core.ts:4 | `<Route path={LEARNINGS_PATH} element={<LearningsPage />} />` ; `export const LEARNINGS_PATH = '/learnings';` | PASS |
| A11 | S2.1 | A title, a two-way switch « À trancher (N) » and « Tranchés (M) », then the list | apps/talos/site/src/i18n/fr.json:489; LearningBoard.tsx:59 | `"learnings.view-count": "{{name}} · {{count}}",` Failing case: two pending learnings → the switch reads « À trancher · 2 » (asserted as such at LearningBoard.test.tsx:133), where the spec's label is « À trancher (2) ». The format copies `proposals.board.view-count` (fr.json:357), and CONTRAT.md now describes « À trancher · N », so the spec and the contract disagree. | FAIL (blocking) |
| A12 | S2.2 | One row per learning: date, dot and destination label, fix, what happened; both parts newest first | apps/talos/site/src/components/organisms/LearningBoard.tsx:76-86; learning-board.core.ts:15-28 | `destinationLabel={t(look.labelKey)}` `fix={learning.title}` `whatHappened={selectReasonText(learning.why)}` ; `pending: learnings.filter(isPending).toSorted(compareNewestFirst),` | PASS |
| A13 | S2.3 | A tap opens a sheet: what happened in full, the fix, branch and commit, the diff, Refuser and Accepter with an optional comment | apps/talos/site/src/components/organisms/LearningSheet.tsx:57-90 | `<p className="m-0 text-body-sm text-ink">{selectReasonText(learning.why)}</p>` … `{t('learnings.branch')} {details.branch} · {details.commit}` … `<ProposalDecisionForm slug={learning.slug} options={NO_OPTIONS} …` | PASS |
| A14 | S2.4 | Accept and Refuse call `POST /api/proposals/:slug/decision`; accepting fires the routine; refusing fires nothing; the sheet closes | apps/talos/site/src/components/organisms/LearningBoard.tsx:99-102; api/src/proposals/proposals.service.ts:107 | `decideProposal.mutate({ slug: opened.slug, ...payload }); closeSheet();` ; `if (!isDecisionActionable(params.decision)) return proposal;` | PASS |
| A15 | S2.5 | A decided row shows its status and its decision lines, and offers « Revenir sur ma décision » as the proposals board does | apps/talos/site/src/components/organisms/LearningBoard.tsx:84; LearningSheet.tsx:91-104 | Row: `{...(isDecidedView ? { trailing: t(selectStatusLabelKey(learning.status)) } : {})}`. Decision lines and the revoke button live only in the sheet: `{learning.decisions.map((decision) => (` … `<RevokeDecisionButton`. Failing case: a `refusee` learning with decision `2026-12-12 09:00 : refusée` under « Tranchés » → the row shows « Refusée » but neither the decision line nor « Revenir sur ma décision » until the owner taps it. The proposals board shows both on the row itself (PendingProposalList.tsx:131-135 through `DecidedProposalRow`). The status half holds. | FAIL (blocking) |
| A16 | S2.6 | With nothing to decide, « À trancher » says so in one line | apps/talos/site/src/components/organisms/LearningBoard.tsx:72-73 | `<p className="m-0 py-2 text-body-sm text-ink-muted">{t(EMPTY_LABEL_KEY[view])}</p>` ; fr.json `"learnings.empty": "Rien à trancher."` | PASS |
| A17 | S2.7 | « Décider » no longer lists learnings | apps/talos/site/src/components/organisms/proposal-board.core.ts:47 | `const shown = proposals.filter((proposal) => !isLearning(proposal));` | PASS |
| A18 | S3.1, S3.2 | One line under the header of « Jour » with « N apprentissages à trancher », a link to `/learnings`; absent at 0 or before load | apps/talos/site/src/components/organisms/PendingLearningsLink.tsx:13-21; TodayOverview.tsx:30 | `const count = today.data?.pendingLearningCount ?? 0;` `if (count === 0) return null;` `<Link to={LEARNINGS_PATH}` ; `<DayHeader />` `<PendingLearningsLink />` | PASS |
| A19 | S3.3 | Deciding lowers the count at once, an undo raises it back | apps/talos/site/src/lib/queries/proposals.queries.ts:53-57 | `const countKey = selectPendingCountKey(previousList, change.slug);` `return { ...old, [countKey]: Math.max(0, old[countKey] + change.pendingCountDelta) };` | PASS |
| A20 | S4.1 | `CONTRAT.md` documents the category, attributes, sections, the `/learnings` route for the Sunday notification, and that Talos never sets `expiree` | apps/talos/CONTRAT.md:97,126,410 | `#### Learnings: one proposal per friction, category \`apprentissage\`` ; `` `expire` is ignored … and Talos never sets it to `expiree`. `` ; `{ title: "Talos", message: "N apprentissages à trancher", url: "/learnings" } when learnings wait` | PASS |
| A21 | S4.2 | `VOCABULARY.md` names the term | apps/talos/VOCABULARY.md:55-57 | `## Learning` `The fix Talos drew from one friction, a proposal of category \`apprentissage\` that never expires` | PASS |
| A22 | S4.3 | The seeds carry fictional learnings | apps/talos/test/dev-live-seed.json:766-768 | `"slug": "etat/propositions/{{day-0}}-appris-date-reprise",` `"category": "apprentissage",` (three pending, one `refusee`) | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <29 changed .ts/.tsx files>` | exit 0, no output | PASS |
| B02 | Type assertions only `as const` / `as unknown`, no `any` | `grep -nP '\bany\b'` and `grep -nP '\bas (?!const\b\|unknown\b)[A-Z{\[]'` on the changed files | only `expect.any(String)` (test matcher) and the English word "any" in test titles and one comment; no assertion | PASS |
| B03 | Formatting (oxfmt) after the npx prettier run the kaizen log records | `pnpm exec oxfmt --check <changed files> dev-live-seed.json fr.json` | "All matched files use the correct format." exit 0 | PASS |
| B04 | Typecheck | `pnpm --filter @borso-app/talos run typecheck` | exit 0 | PASS |
| B05 | Standards checklist: "`reviewer` checks that a derived type is derived, so a row type comes from `$inferSelect`" (03-typing) | read in full | `export interface ProposalRecord { readonly category: string; readonly status: string; readonly title: string; readonly priority: string; readonly createdOn: string; readonly expiresOn: string \| null; …` at apps/talos/api/src/memory/page-rendering.core.ts:213-222 restates six columns of `memoryProposalTable` by hand; `Pick<typeof memoryProposalTable.$inferSelect, 'category' \| 'status' \| 'title' \| 'priority' \| 'createdOn' \| 'expiresOn' \| 'body'> & { attributes: AttributeMap }` would follow a column rename. Introduced: this branch; Fix size: one file | FAIL (non-blocking) |
| B06 | Standards checklist: "`reviewer` checks that a definition in a `VOCABULARY.md` … [is] still true" (01-naming) | read in full | `## Learning` at apps/talos/VOCABULARY.md:55 and the `Proposal`/`MEMORY-CONTRACT.md` sentence match the code (`isLearning`, `pendingLearningCount`, `renderProposalPage`) | PASS |
| B07 | Standards checklist: size on `svh`, `dvh` only on a sheet (08-styling) | read in full | `h-[calc(100svh-…)]` at LearningBoard.tsx:48; `max-h-[30dvh]` at LearningSheet.tsx:76 sits inside `BottomSheet`, where `dvh` is allowed | PASS |
| B08 | Standards checklist: more than two visual variants through a lookup record (08-styling) | read in full | `const DESTINATION_LOOK: Readonly<Record<string, DestinationLook>> = {` at learning-board.core.ts:36 | PASS |
| B09 | Standards checklist: a route composes organisms and owns no layout primitive (05-frontend) | read in full | `return <LearningBoard />;` at apps/talos/site/src/routes/LearningsPage.tsx:6 | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/talos | `pnpm --filter @borso-app/talos exec vitest run --project core --changed 067f6c5cab05c015e4d8fe1becfedb30e4657f26 --coverage --reporter=verbose` | 0 (42 files, 434 tests, coverage 100% on the six gated files; ran LearningBoard.test.tsx, PendingLearningsLink.test.tsx, learning-board.core.test.ts, proposal.core.test.ts, page-rendering.core.test.ts, memory-page.core.test.ts, cache-updates.core.test.ts, proposal-board.core.test.ts) | PASS |
| C02 | @borso-app/talos | `pnpm --filter @borso-app/talos run test:e2e --changed 067f6c5cab05c015e4d8fe1becfedb30e4657f26 --reporter=verbose` | 0 (32 files, 297 tests, proposals.controller.test.ts and today.controller.test.ts included) | PASS |
| C03 | @borso-app/talos | `scripts/mutate-changed.sh 067f6c5cab05c015e4d8fe1becfedb30e4657f26 apps/talos` | 1. `[Survived] ArrayDeclaration site/src/lib/queries/cache-updates.core.ts:75:33` `- const decided = (proposals ?? []).find(…)` `+ const decided = (proposals ?? ["Stryker was here"]).find(…)`; "Final mutation score 99.84 under breaking threshold 100". The mutant is equivalent (a string has no `slug`), so the shape is the fix: `proposals?.find((proposal) => proposal.slug === slug)`. CI fails on it as written. | FAIL (blocking) |
| C04 | @borso-app/talos | every `*.utils.ts` has a sibling `*.utils.test.ts` | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | S0.1 columns first, column wins over attribute | `it('writes the columns first, then the other attributes, a column winning over an attribute')` at apps/talos/api/src/memory/page-rendering.core.test.ts:295; ROW attributes hold `['statut', 'expiree']`, assertion `'statut: proposee',` inside `toBe([...].join('\n'))` | PASS |
| D02 | S0.1 `expire` only when set | `it('leaves the expiry out when the column is empty')` at page-rendering.core.test.ts:314; `expect(renderProposalPage({ ...ROW, expiresOn: null })).not.toContain('expire:');` | PASS |
| D03 | S0.2 list | `it('lists a proposal Talos wrote with its fields in columns only, …')` at apps/talos/api/src/proposals/proposals.controller.test.ts:154; `expect(proposals.find(…)).toEqual({ slug: LEARNING_SLUG, category: 'apprentissage', status: 'proposee', …` | PASS |
| D04 | S0.2 decision on a column-only row | `it('accepts a learning and fires the routine with its slug so Talos merges the branch')` at proposals.controller.test.ts:182; `expect(await response.json()).toMatchObject({ status: 'acceptee' });` | PASS |
| D05 | S0.2 cancellation | **structural:** cancellation reads the same `readMemoryProposal` as the decision (proposals.service.ts:55 inside `editProposal`, used by both `decideProposal` and `cancelProposalDecision`), which renders through `renderProposalPage` at memory-pwa.service.ts:119 | PASS |
| D06 | S0.2 page read by slug | `it('renders a record from its attributes, and a proposal from its columns first')` at apps/talos/api/src/memory/memory-page.core.test.ts:29; `expect(selectRecord(null, { ...PROPOSAL, attributes: '{}' }, null)?.markdown).toBe('---\ntype: proposition\ncategorie: idee…` | PASS |
| D07 | S0.3 regression row (columns set, attributes holding only extras, fenced diff) listed as pending | proposals.controller.test.ts:154 with `writeLearningAsTalos` (line 82, attributes `destination`, `branche`, `commit`, body with ```` ```diff ````); `status: 'proposee',` in the `toEqual` | PASS |
| D08 | Data shape: `learning` read from attributes and the fenced diff | `it('reads the destination, the branch, the commit and the fenced diff')` at apps/talos/domain/proposal.core.test.ts:174; `toStrictEqual({ destination: 'controle', branch: …, diff: '--- a/scripts/reprise.py\n…' })` | PASS |
| D09 | Data shape: unfenced section kept, missing value `''` | `it('keeps an unfenced diff section as written and gives empty values for missing keys')` at proposal.core.test.ts:183; `toStrictEqual({ destination: '', branch: '', commit: '', diff: '+ une ligne' })` | PASS |
| D10 | Data shape: no `learning` on another category | `it('gives no learning to another category')` at proposal.core.test.ts:196; `.not.toHaveProperty('learning')` | PASS |
| D11 | Data shape: `pendingLearningCount` on `/api/today`, learnings left out of `pendingProposalCount` | `it('counts what the badges and the memory tiles show, and reads the last scan')` at apps/talos/api/src/today/today.controller.test.ts:31, a pending learning past its `expiresOn` added; `pendingProposalCount: 2,` `pendingLearningCount: 1,` | PASS |
| D12 | S1.1 a learning stays pending whatever its `expires_on` | `it('keeps a learning pending past its expiry, until the owner decides')` at proposal.core.test.ts:235; `expect(isProposalPending(learning, '2027-03-01')).toBe(true);` | PASS |
| D13 | S1.2 other categories expire as before | `it('drops a proposal past its expiry')` at proposal.core.test.ts:227; `expect(isProposalPending(buildProposal({ expiresOn: '2026-10-04' }), '2026-10-05')).toBe(false);` | PASS |
| D14 | S2.1 title and switch with counts | `it('lists the learnings to decide newest first, …')` at apps/talos/site/src/components/organisms/LearningBoard.test.tsx:125; `flushUntil(() => …includes('À trancher · 2'))` and `expect(tree.container.textContent).toContain('Tranchés · 1');` (asserts the « · » form, see A11) | PASS |
| D15 | S2.2 row content | LearningBoard.test.tsx:125; `expect(rows[0]?.textContent).toContain('Contrôle');` `…toContain('« la date de reprise est encore fausse »');` | PASS |
| D16 | S2.2 pending newest first, decided newest first | `it('keeps only learnings, pending ones past their expiry included, newest first in each part')` at apps/talos/site/src/components/organisms/learning-board.core.test.ts:9; `expect(decided.map((item) => item.slug)).toEqual(['2026-12-12-e', '2026-12-11-d']);` | PASS |
| D17 | S2.3 sheet shows diff, branch and commit | `it('opens the diff and the branch on a tap, and accepts the learning with a comment')` at LearningBoard.test.tsx:146; `expect(sheet?.querySelector('[data-learning-diff]')?.textContent).toBe('-debut = 2025\n+debut = calculer_debut()');` `expect(sheet?.textContent).toContain('apprendre/reprise · 139ae83');` | PASS |
| D18 | S2.3 optional comment sent | LearningBoard.test.tsx:164; `expect(sentDecisions).toEqual([{ slug: '2026-12-13-appris-reprise', decision: 'acceptee', comment: 'garde le test' }]);` | PASS |
| D19 | S2.4 accept fires the routine with `proposition: <slug>` | proposals.controller.test.ts:182; `body: JSON.stringify({ text: \`phrase\nproposition: etat/propositions/${LEARNING_SLUG}\` })` | PASS |
| D20 | S2.4 refusing fires nothing | `it('leaves a refusal to the memory alone')` at proposal.core.test.ts:213; `expect(isDecisionActionable('refusee')).toBe(false);`, the only gate before `launchProposalRun` (proposals.service.ts:107), category-blind | PASS |
| D21 | S2.4 sheet closes and the row leaves « À trancher » | LearningBoard.test.tsx:167-169; `expect(openedSheet()).toBeNull();` `expect(tree.container.textContent).toContain('Rien à trancher.');` | PASS |
| D22 | S2.5 decided row shows its status | `it('shows a decided learning with its status, and cancels its decision from the sheet')` at LearningBoard.test.tsx:173; `expect(…querySelector('[data-learning-list] li')?.textContent).toContain('Refusée');` | PASS |
| D23 | S2.5 decision lines and « Revenir sur ma décision » | LearningBoard.test.tsx:187-189 asserts them in the sheet, not on the row: `expect(openedSheet()?.textContent).toContain('2026-12-12 09:00 : refusée');`. No test holds the row form the spec names (A15) | FAIL (blocking) |
| D24 | S2.6 empty « À trancher » | LearningBoard.test.tsx:169; `expect(tree.container.textContent).toContain('Rien à trancher.');` | PASS |
| D25 | S2.7 « Décider » leaves learnings out | `it('leaves learnings to their own screen')` at apps/talos/site/src/components/organisms/proposal-board.core.test.ts:105; `expect([...parts.pending, ...parts.expired, ...parts.decided]).toEqual([]);` | PASS |
| D26 | S3.1 line with count, link to `/learnings` | `it('shows how many learnings wait, as a link to their screen')` at apps/talos/site/src/components/organisms/PendingLearningsLink.test.tsx:44; `expect(link?.textContent).toBe('3 apprentissages à trancher');` `expect(link?.getAttribute('href')).toBe('/learnings');` | PASS |
| D27 | S3.2 absent with none pending | `it('shows nothing when no learning waits')` at PendingLearningsLink.test.tsx:54; `expect(tree.container.querySelector('a')).toBeNull();` | PASS |
| D28 | S3.2 absent before the count loads | **structural:** `const count = today.data?.pendingLearningCount ?? 0; if (count === 0) return null;` at PendingLearningsLink.tsx:13-14 | PASS |
| D29 | S3.3 deciding lowers `pendingLearningCount` at once, undo raises it back | Only the key choice is tested: `expect(selectPendingCountKey([learning, action], 'l')).toBe('pendingLearningCount');` at apps/talos/site/src/lib/queries/cache-updates.core.test.ts:95. Probe: replacing proposals.queries.ts:53 with `selectPendingCountKey(previousList, change.slug) && "pendingProposalCount"` (learnings then lower the proposals counter) left `vitest run --project core site/` green, 104 files and 723 tests. No test decides a learning with a cached today overview of `pendingLearningCount: 1` and asserts 0, then 1 after the undo | FAIL (blocking) |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Diff-wide | New write path or per-process state | `git diff <base>...HEAD -G "insert\(\|update\(\|delete\(\|onConflict\|transaction\(\|^(let\|const) [a-zA-Z]+ = new (Map\|Set)\|^let " --name-only -- apps/talos/api apps/talos/domain` printed nothing | PASS |
| E02 | `decideProposal` → `proposal.status` op, now reached by learnings (apps/talos/api/src/proposals/proposals.service.ts:62-68) | Check-then-write | Held by one conditional write, `.where(and(eq(memoryProposalTable.slug, slug), eq(memoryProposalTable.status, expectedStatus)))` `.returning(…)` at apps/talos/api/src/memory/memory-write.repository.ts:195-196; concurrent test `it('lets one of two decisions sent together win, and refuses the other without firing')` at proposals.controller.test.ts:359, `expect(statuses).toEqual([200, 409]);` `expect(fetcher).toHaveBeenCalledTimes(1);` | PASS |

## Blocking findings

- A07: an empty fenced block under `## Diff` yields `diff === '```diff\n```'` instead of `''`, because `FENCED_BLOCK_PATTERN` (proposal.core.ts:59) needs a line break before the closing fence.
- A11: the switch reads « À trancher · N » / « Tranchés · M » where the spec says « À trancher (N) » / « Tranchés (M) » (fr.json:489). CONTRAT.md now documents the « · » form, so the spec and the contract disagree.
- A15 / D23: a decided learning's row shows only its status. Its decision lines and « Revenir sur ma décision » appear only in the sheet, while the spec asks for them on the row, as the proposals board's `DecidedProposalRow` shows them.
- C03: a surviving mutant at cache-updates.core.ts:75 (`proposals ?? []`) fails `mutate-changed.sh`, so CI fails. It is equivalent, and `proposals?.find(…)` removes it.
- D29: no test holds S3.3. Pointing the optimistic counter at `pendingProposalCount` for learnings leaves the whole site core suite green.

## Non-blocking findings

- B05: `ProposalRecord` (page-rendering.core.ts:213-222) restates six `memory_proposal` columns by hand instead of picking them from `$inferSelect`.

## Notes

- Does S0.3's "attributes holding only `branche` and `commit`" need the exact shape? The regression row at proposals.controller.test.ts:82 also carries `destination` and uses category `apprentissage` rather than the weekly grouped row's category. The property under test (no column copied into `attributes`) holds either way, so D07 is graded PASS.
- `LearningSheet` takes a prop `isPending` that means "not yet decided" and passes `isPending={isWriting}` to `ProposalDecisionForm`, where the same name means a request is in flight (LearningSheet.tsx:84-87). No standard bullet covers two meanings for one prop name across adjacent components. Would `isUndecided` read better?
- The kaizen log of this branch records `npx prettier --write` across apps/talos. B03 confirms the 31 changed files are oxfmt-clean. The reformatted hunks in the test files (wrapped `useTestSecrets({...})`, `requestJson(..., {...})`) are oxfmt-stable and carry no behaviour.

## Verdict: FAIL
