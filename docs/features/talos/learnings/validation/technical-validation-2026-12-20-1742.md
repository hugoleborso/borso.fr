# Technical validation — The owner sees each learning Talos drew from a friction, and accepts or refuses it on one screen

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1, no plan by design)
- Branch: claude/talos-apprentissages
- Base: a1a1fcbcaf4af04e933bfafbd73e29e68c75f3ae (the round-1 `Reviewed:` SHA)
- Run at: 2026-12-20T17:51:51Z
- Round: 2
- Reviewed: 53846d49db2626f34bd9dbfd2b8a1b77c09aafd4
- Touched workspaces: @borso-app/talos

Round 2 reads `git diff a1a1fcbc..53846d49`, two commits. No merge commit sits in that range (`git rev-list --merges` printed nothing). The fix commits carry new scope. Commit 825b163 amends spec S2: « Apprentissages » becomes a view of « Décider », and a long press opens the action sheet with « Discuter ». It also adds files round 1 never read (`LearningList.tsx`, the `ProposalBoard.tsx` and `AppShell.tsx` changes, `SegmentedFilter.tsx`, the long press in `LearningRow.tsx`). Categories A and D are walked again for the amended S2 bullets and those files. S0, S1, S3.1, S3.2 and S4 are unchanged since round 1 and are not walked again. 5 use cases routed to /visual-validation; out of scope for this report (S2.1 page does not scroll at 375 × 667 and only the list scrolls, S2.2 colored dot drawn, S2.2 two-line cut, S2.3 diff in monospace scrolling on its own, S3.1 terracotta dot drawn).

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | S2.1 | The « Décider » toggle reads « Propositions · N », « Apprentissages · N » and « Brouillons · M » | apps/talos/site/src/components/organisms/ProposalBoard.tsx:18,22,48-51 | `const BOARD_VIEWS: readonly ProposalBoardView[] = ['proposals', 'learnings', 'drafts'];` ; `learnings: 'proposals.board.view.learnings',` ; `learnings: proposals.data === undefined ? undefined : partitionLearnings(proposals.data, today).pending.length,` | PASS |
| A02 | S2.1 | `/learnings` opens the tab on « Apprentissages » | apps/talos/site/src/routes/LearningsPage.tsx:6; ProposalBoard.tsx:37-39 | `return <ProposalBoard initialView="learnings" />;` ; `const [view, setView] = useState<ProposalBoardView>(initialView);` | PASS |
| A03 | S2.1 | `/learnings` lights the « Décider » tab | apps/talos/site/src/components/organisms/AppShell.tsx:24 | `{ to: PROPOSALS_PATH, labelKey: 'nav.proposals', icon: 'proposals', aliases: [LEARNINGS_PATH] },` | PASS |
| A04 | S2.2 | One row per pending learning newest first; decided ones fold under « N tranchés », each with its status | apps/talos/site/src/components/organisms/LearningList.tsx:83,87-88,57 | `{pending.map((learning) => renderRow(learning, false))}` ; `<FoldedSection label={t('learnings.decided', { count: decided.length })}>` `{decided.map((learning) => renderRow(learning, true))}` ; `{...(isDecided ? { trailing: t(selectStatusLabelKey(learning.status)) } : {})}` | PASS |
| A05 | S2.3 | A tap opens the sheet with Refuser, Accepter and Commenter | LearningList.tsx:58,92-94 | `onOpen={() => setOpenSlug(learning.slug)}` ; `<LearningSheet learning={opened} isUndecided={pending.includes(opened)}` | PASS |
| A06 | S2.4 | A long press opens the shared action sheet: « Discuter » first on `proposition: etat/propositions/<slug>`, then Accepter and Refuser on a pending learning, then Ouvrir | LearningList.tsx:59-72; ActionSheet.tsx:86,105; learning-board.core.ts:54-61 | `subject: { kind: 'proposal', slug: learning.slug },` `...(isDecided ? [] : LEARNING_SHEET_ACTIONS.map(…))`, `{ ...PROPOSAL_SHEET_OPEN_ACTION, onSelect: () => setOpenSlug(learning.slug) },` ; the sheet draws `{isDiscussable ? (` before `{(sheet.actions ?? []).map(` | PASS |
| A07 | S2.5 | Accepter and Refuser call the decision endpoint, the sheet closes | LearningList.tsx:43-45,95-98 | `decideProposal.mutate({ slug, decision });` ; `decideProposal.mutate({ slug: opened.slug, ...payload }); closeSheet();` | PASS |
| A08 | S2.6 | The sheet of a decided learning shows its status, its decision lines and « Revenir sur ma décision » | apps/talos/site/src/components/organisms/LearningSheet.tsx:47-51 | `{isUndecided ? null : (` `<span className="ml-auto">` `<Chip tone={selectStatusTone(learning.status)}>` (decision lines and the revoke button unchanged since round 1) | PASS |
| A09 | S2.7 | With nothing to decide, the view says so in one line | LearningList.tsx:79-80 | `{pending.length === 0 ? (` `<p className="m-0 py-2 text-body-sm text-ink-muted">{t('learnings.empty')}</p>` | PASS |
| A10 | S2.8 | « Propositions » no longer lists learnings | ProposalBoard.tsx:27; proposal-board.core.ts:47 | `proposals: PendingProposalList,` reads `partitionProposals`, which keeps `const shown = proposals.filter((proposal) => !isLearning(proposal));` | PASS |
| A11 | S4.1 | `CONTRAT.md` follows the move | apps/talos/CONTRAT.md:126,465 | `The PWA lists learnings in the « Apprentissages » view of « Décider », opened at \`/learnings\`, and nowhere else.` ; `a toggle « Propositions · N », « Apprentissages · N » and « Brouillons · M », on « Propositions » at every visit except at \`/learnings\`` | PASS |
| A12 | S2 | Spec amended after round 1 | docs/features/talos/learnings/spec/spec.md:30-39 | Commit 825b163 rewrote S2.1 to S2.8 and S3.1. No plan exists, so the files are taken from the diff. | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A07 empty fenced block | `53846d49` apps/talos/domain/proposal.core.ts:59 `const FENCED_BLOCK_PATTERN = /```[^\n]*\n([\s\S]*?)\n?```/;`, held by `it('reads an empty fenced block as no diff')` at apps/talos/domain/proposal.core.test.ts:196, `expect(parseProposal('x', empty)?.learning?.diff).toBe('');` | PASS |
| R02 | A11 switch label « (N) » (dismissed) | `53846d49` message: "la spec révisée (S2.1) nomme la bascule « Apprentissages · N » dans Décider ; l'ancienne bascule À trancher / Tranchés n'existe plus." Checked: spec.md S2.1 reads `The « Décider » toggle reads « Propositions · N », « Apprentissages · N » and « Brouillons · M »`, and `LearningBoard.tsx` is deleted in 825b163 with its `learnings.view.*` keys. The claim holds. | PASS |
| R03 | A15 / D23 decision lines and revoke on the row (dismissed) | `53846d49` message: "la spec révisée (S2.6) place lignes de décision et « Revenir sur ma décision » dans la fiche". Checked: spec.md S2.6 reads `The sheet of a decided learning shows its status, its decision lines and « Revenir sur ma décision ».` The claim holds. | PASS |
| R04 | C03 surviving mutant | `53846d49` apps/talos/site/src/lib/queries/cache-updates.core.ts:75 `const decided = proposals?.find((proposal) => proposal.slug === slug);`; `scripts/mutate-changed.sh` now scores 100.00 on cache-updates.core.ts (see C03) | PASS |
| R05 | D29 S3.3 counter not held | `53846d49` `it('lowers the count of « Jour » as soon as a learning is decided, before the answer')` at apps/talos/site/src/components/organisms/LearningList.test.tsx:228; `await flushUntil(() => tree.container.textContent.includes('1 apprentissage à trancher'));` (line 244) while the POST is held, `expect(sentDecisions).toEqual([]);` (line 245). Probe: the round-1 mutation (`selectPendingCountKey(…) && "pendingProposalCount"` at proposals.queries.ts:53) now turns this test red, `× lowers the count of « Jour » …`, exit 1. Restored. | PASS |
| R06 | B05 hand-written `ProposalRecord` (dismissed) | `53846d49` message: "page-rendering.core.ts est un fichier core pur qui n'importe aucun schéma de base (docs/standards/02-purity-and-core-files.md)". Checked: `docs/standards/02-purity-and-core-files.md` holds no rule against a `.core.ts` taking a table type (`grep -n -i schema` finds only Zod schemas at lines 192, 207, 209, 274). Two core files in the same folder do exactly that: `import type { memoryStateTable } from './memory-records.schema';` at apps/talos/api/src/memory/memory-files.core.ts:1 with `export type StoredState = Pick<typeof memoryStateTable.$inferSelect, 'key' \| 'value'>;` at :60, and `type EntityRow = typeof memoryEntityTable.$inferSelect;` at memory-plans.core.ts:11. The reason cites a rule that does not exist, and that false reason ships in the history. The finding is still open: `ProposalRecord` at page-rendering.core.ts:213-222 restates six columns of `memoryProposalTable` (memory-records.schema.ts:48). | FAIL (blocking) |
| R07 | Note: `isPending` with two meanings | `53846d49` apps/talos/site/src/components/organisms/LearningSheet.tsx:19 `readonly isUndecided: boolean;` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <14 changed .ts/.tsx files>` | exit 0, no output | PASS |
| B02 | Type assertions only `as const` / `as unknown`, no `any` | `grep -nP '\bany\b'` and `grep -nP '\bas (?!const\b\|unknown\b)[A-Za-z{\[]'` on the changed files | only English prose in test titles and one Stryker comment ("any fallback", "as written", "as soon"); no assertion, no `any` type | PASS |
| B03 | Formatting and typecheck | `pnpm exec oxfmt --check <changed files> fr.json`; `pnpm --filter @borso-app/talos run typecheck` | "All matched files use the correct format." exit 0; typecheck exit 0 | PASS |
| B04 | Standards checklist: "`reviewer` checks that a file name says what the file holds" (01-naming) | read in full | `export const LEARNINGS_PATH = '/learnings';` and `export const LEARNING_SHEET_ACTIONS` at apps/talos/site/src/components/organisms/learning-board.core.ts:5,54. The file still says "learning board" while 825b163 deleted `LearningBoard.tsx`; it now serves `LearningList.tsx`, `ProposalBoard.tsx`, `AppShell.tsx` and `PendingLearningsLink.tsx`. Introduced: this branch; Fix size: 7 call sites (`grep -rln learning-board.core apps/talos/site/src`) | FAIL (non-blocking) |
| B05 | Standards checklist: a route composes organisms and owns no layout primitive (05-frontend) | read in full | `return <ProposalBoard initialView="learnings" />;` at apps/talos/site/src/routes/LearningsPage.tsx:6 | PASS |
| B06 | Standards checklist: a control taking a drag writes nothing on `pointerdown` (05-frontend) | read in full | `const press = usePressGesture({ onLongPress });` at apps/talos/site/src/components/molecules/LearningRow.tsx:30. The shared hook opens the sheet on its long-press timer. It writes nothing. | PASS |
| B07 | Standards checklist: a key's dotted path names the screen and the element (09-i18n) | read in full | `"proposals.board.view.learnings": "Apprentissages",` `"learnings.decided_one": "{{count}} tranché",` at apps/talos/site/src/i18n/fr.json:500-502 | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/talos | `pnpm --filter @borso-app/talos exec vitest run --project core --changed a1a1fcbcaf4af04e933bfafbd73e29e68c75f3ae --coverage --reporter=verbose` | 0 (37 files, 359 tests, coverage 100% on proposal.core.ts, learning-board.core.ts, cache-updates.core.ts; ran LearningList.test.tsx, ProposalBoard.test.tsx, PendingLearningsLink.test.tsx, learning-board.core.test.ts, proposal.core.test.ts, cache-updates.core.test.ts) | PASS |
| C02 | @borso-app/talos | `pnpm --filter @borso-app/talos run test:e2e --changed a1a1fcbcaf4af04e933bfafbd73e29e68c75f3ae --reporter=verbose` (domain/proposal.core.ts changed) | 0 (32 files, 297 tests, proposals.controller.test.ts and today.controller.test.ts included) | PASS |
| C03 | @borso-app/talos | `scripts/mutate-changed.sh a1a1fcbcaf4af04e933bfafbd73e29e68c75f3ae apps/talos` | 0. "Final mutation score of 100.00 is greater than or equal to break threshold 100", 283 mutants killed across proposal.core.ts, learning-board.core.ts and cache-updates.core.ts | PASS |
| C04 | @borso-app/talos | every `*.utils.ts` has a sibling `*.utils.test.ts` | the diff adds no `*.utils.ts`; none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | S2.1 toggle reads « Apprentissages · N » | `it('lists the learnings to decide newest first, …')` at apps/talos/site/src/components/organisms/LearningList.test.tsx:148; `await flushUntil(() => tree.container.textContent.includes('Apprentissages · 2'));` with two pending learnings, one decided and one `action` proposal served | PASS |
| D02 | S2.1 toggle reads « Propositions · N » and « Brouillons · M » | `ProposalBoard.test.tsx:191-192`: `flushUntil(() => …includes('Propositions · 2'))`, `expect(tree.container.textContent).toContain('Brouillons · 1');`. Learnings left out of N through `partitionProposals`, held by `it('leaves learnings to their own screen')` at proposal-board.core.test.ts:105 | PASS |
| D03 | S2.1 `/learnings` opens the tab on « Apprentissages » | (none found). Every test mounts `<ProposalBoard initialView="learnings" />` directly (LearningList.test.tsx:107). Probe: `initialView="proposals"` at LearningsPage.tsx:6 left `vitest run --project core site/` green, 104 files and 725 tests. Failing case: the Sunday notification opens `/learnings` → the board shows « Propositions » and no learning, and no test fails. Restored. | FAIL (blocking) |
| D04 | S2.1 `/learnings` lights the « Décider » tab | (none found). No test reads `aliases` or `aria-current` anywhere in the site (`grep -rn "aliases\|aria-current" --include=*.test.tsx` printed nothing). Probe: removing `aliases: [LEARNINGS_PATH]` at AppShell.tsx:24 left the site core suite green, 725 tests. Failing case: at `/learnings` no tab is lit, and no test fails. Restored. | FAIL (blocking) |
| D05 | S2.2 pending learnings one row each, newest first | LearningList.test.tsx:150-154; `expect(rows.map((row) => row.textContent)).toEqual([expect.stringContaining('Le scan calcule la reprise'), expect.stringContaining('Ancien correctif'), …` | PASS |
| D06 | S2.2 decided learnings fold under « N tranchés », each with its status | `it('shows a decided learning …')` at LearningList.test.tsx:196-197; `await flushUntil(() => tree.container.textContent.includes('1 tranché'));` `expect(tree.container.querySelector('details li')?.textContent).toContain('Refusée');`. Newest first in the fold: learning-board.core.test.ts:9 (round 1) | PASS |
| D07 | S2.3 the sheet shows the diff, branch and commit, and Accepter with a comment | `it('opens the diff and the branch on a tap, …')` at LearningList.test.tsx:161; `expect(sheet?.querySelector('[data-learning-diff]')?.textContent).toBe(…)` and `expect(sentDecisions).toEqual([{ slug: '2026-12-13-appris-reprise', decision: 'acceptee', comment: 'garde le test' }]);` | PASS |
| D08 | S2.4 a long press opens the action sheet with « Discuter », Accepter, Refuser and Ouvrir | `it('offers « Discuter », accept and refuse on a long press, …')` at LearningList.test.tsx:205; `expect(labels).toEqual(expect.arrayContaining(['Discuter', 'Accepter', 'Refuser', 'Ouvrir']));` (line 220) and `expect(sentDecisions).toEqual([{ slug: '2026-12-13-appris-reprise', decision: 'refusee' }]);` | PASS |
| D09 | S2.4 « Discuter » comes first and opens Claude Code on `proposition: etat/propositions/<slug>` | **structural:** ActionSheet.tsx:86 draws `{isDiscussable ? (` before `{(sheet.actions ?? []).map(` at :105; the subject is `{ kind: 'proposal', slug: learning.slug }` at LearningList.tsx:62, whose reference is held by `expect(selectSubjectReference({ kind: 'proposal', slug: '2026-10-04-atelier' })).toBe('proposition: etat/propositions/2026-10-04-atelier')` at lib/discussion-subject.core.test.ts:12 | PASS |
| D10 | S2.4 Accepter and Refuser appear only on a pending learning | (none found). The only long-press test uses a pending learning. Probe: `...(false` in place of `...(isDecided` at LearningList.tsx:64 left the site core suite green, 725 tests. Failing case: a long press on a `refusee` learning under « 1 tranché » offers Accepter, which posts a decision on an already decided row, and no test fails. Restored. | FAIL (blocking) |
| D11 | S2.5 accepting fires the routine with `proposition: <slug>`, refusing fires nothing | proposals.controller.test.ts:182 and proposal.core.test.ts:213 (round 1 D19, D20; unchanged files) | PASS |
| D12 | S2.5 the sheet closes and the row leaves the pending list | LearningList.test.tsx:182-184; `await flushUntil(() => tree.container.textContent.includes('Apprentissages · 0'));` `expect(openedSheet()).toBeNull();` | PASS |
| D13 | S2.6 the sheet of a decided learning shows its decision lines and « Revenir sur ma décision » | LearningList.test.tsx:199-201; `expect(openedSheet()?.textContent).toContain('2026-12-12 09:00 : refusée');` then `click(findButton(openedSheet() ?? document, 'Revenir sur ma décision'));` and `flushUntil(() => …includes('Apprentissages · 1'))` | PASS |
| D14 | S2.6 the sheet of a decided learning shows its status | (none found). Line 197 asserts « Refusée » on the folded row, not in the sheet; line 199 matches the lowercase decision line. Probe: `{true ? null : (` in place of `{isUndecided ? null : (` at LearningSheet.tsx:47 (the status chip never drawn) left the site core suite green, 725 tests. Failing case: open a `refusee` learning → the sheet shows no « Refusée » chip, and no test fails. Restored. | FAIL (blocking) |
| D15 | S2.7 with nothing to decide, the view says so | LearningList.test.tsx:184; `expect(tree.container.textContent).toContain('Rien à trancher.');` | PASS |
| D16 | S2.8 « Propositions » leaves learnings out | `it('leaves learnings to their own screen')` at proposal-board.core.test.ts:105; `expect([...parts.pending, ...parts.expired, ...parts.decided]).toEqual([]);` | PASS |
| D17 | S3.3 deciding lowers the count at once | see R05; LearningList.test.tsx:244-245 | PASS |
| D18 | S3.3 an undo raises it back | **structural:** the undo goes through `useCancelProposalDecision`, which calls the same `overlayProposalStatus` with `pendingCountDelta: 1`, and the key is chosen by the one `selectPendingCountKey(previousList, change.slug)` at proposals.queries.ts:53 that R05's test now holds | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Round-2 diff | New write path or per-process state | `git diff a1a1fcbc..HEAD --name-only -G "insert\(\|update\(\|delete\(\|onConflict\|transaction\(\|^(let\|const) [a-zA-Z]+ = new (Map\|Set)\|^let " -- apps/talos/api apps/talos/domain` printed nothing. The long-press decision goes through the same `decideProposal` conditional write round 1 E02 held. | PASS |

## Blocking findings

- R06: the commit dismissing B05 cites `02-purity-and-core-files.md` for a rule it does not hold. `memory-files.core.ts:60` and `memory-plans.core.ts:11` in the same folder derive core types from `$inferSelect`. `ProposalRecord` still restates six columns.
- D03: no test opens `/learnings`. Mounting the route on « Propositions » leaves the suite green.
- D04: no test checks that `/learnings` lights « Décider ». Dropping the alias leaves the suite green.
- D10: no test checks that a decided learning's long press leaves out Accepter and Refuser. Removing the `isDecided` guard leaves the suite green.
- D14: no test checks the status chip in a decided learning's sheet (S2.6). Never drawing it leaves the suite green.

## Non-blocking findings

- B04: `learning-board.core.ts` keeps the name of the deleted `LearningBoard`. It now serves the list, the board, the shell and the home link.

## Notes

- `apps/talos/VOCABULARY.md:57` still says a learning is "decided on the « Apprentissages » screen". The round-2 diff did not touch the file, and the spec now makes « Apprentissages » a view of « Décider ». Should the definition read "view" now?
- One test could close D03 and D04 together. It would mount the app at `/learnings` and assert « Apprentissages » pressed and the « Décider » tab current. D10 and D14 each need one assertion on a decided learning in `LearningList.test.tsx`.
- R06 is graded on the false reason, as round 2 requires. The underlying B05 finding stays non-blocking. Deriving `ProposalRecord` from `Pick<typeof memoryProposalTable.$inferSelect, …>` is enough to close both, and so is a corrected dismissal.

## Verdict: FAIL
