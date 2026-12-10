# Technical validation — The brief as a notification, « Talos propose », the Sunday focus and the graph rebuilt

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: [`../plan/plan.md`](../plan/plan.md)
- Branch: tv-rest-r2 (a local checkout of `67f6c0cf` from `origin/claude/talos-pwa-redesign-rest`)
- Base: 62e7cbb7c575ea2a49b5aed7c28d2181875464b9
- Run at: 2026-12-08T10:47:24Z
- Round: 2
- Reviewed: 67f6c0cf84892c88927f12f43fa7beca413b6a7d
- Touched workspaces: @borso-app/talos

This round reads only `git diff 2207151277d8c27b45a2f77b133c861448548968..HEAD`, the round-1 `Reviewed:` SHA. `git rev-parse HEAD` printed the reviewed SHA before and after the test runs. `git rev-list --merges 22071512..HEAD` prints `c3d5e74c`, whose parents are `f237f48d` and `8a653c3c`, both commits of this branch. It merges the branch's own fix line, not `main`, so the diff and `--changed 22071512` carry only the fix commits. The fixes carry no new scope: every source file they touch was read in round 1.

No commit message after `22071512` dismisses a round-1 finding (`git log 22071512..HEAD --format=%B`). The one blocking finding (A27) gets its R row. The three round-1 non-blocking findings (A39, A41, B11) and the round-1 note on `listKnownSlugs` were fixed. Their changed lines get A rows below, read against the spec rows they cite.

Category D for this round covers the use cases whose code moved. 0 newly routed use cases. The round-1 routing stands: 54 use cases routed to /visual-validation; out of scope for this report.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | P2.4, P2.8 | A tap on a card without options accepts it. Only a tap during **its own** decision's write does nothing | apps/talos/site/src/components/organisms/PendingProposalList.tsx:44-46, 79 | `const isDecisionWriting = (slug: string): boolean =>` / `(decideProposal.isPending && decideProposal.variables.slug === slug) \|\|` / `(cancelDecision.isPending && cancelDecision.variables.slug === slug);` then `isWriting={isDecisionWriting(proposal.slug)}` | PASS |
| A02 | X2, G3.7 | The canvas count line follows the plural with `_one` and `_other` | apps/talos/site/src/i18n/fr.json:460-467; AroundView.tsx:172-176 | `"graph.around.meta_one": "{{count}} lien · $t(graph.around.closed, {\"count\": {{closed}} })"`, `"graph.around.closed_one": "{{count}} terminé"`, and the call site passes `count: layout.totalCount,` | PASS |
| A03 | X2, G4 | The neglected dot name follows the plural | fr.json:482-483; NeglectedView.tsx:139-143 | `"graph.neglected.dot-name_one": "{{title}}, proximité {{closeness}}, {{count}} jour sans contact"` with `count: point.silentDays,` | PASS |
| A04 | G3.7 | « · K affichés » is added with more than 12 neighbours, and not with 12 or fewer | apps/talos/site/src/components/organisms/around-placement.core.ts:116, 149 | `const shape: AroundShape = ordered.length <= RING_LIMIT ? 'ring' : 'columns';` and `return layout.shape === 'columns' ? 'graph.around.meta-shown' : 'graph.around.meta';` (`RING_LIMIT = 12` at :33) | PASS |
| A05 | G3.6 | Each ring neighbour is labelled. The fit zoom keeps room for the count line so a lone neighbour's label stays clear | around-placement.core.ts:133-145 | `const META_LINE_ROOM_PX = 40;` and `(canvas.height / HALVING - LABEL_ROOM_DOWN_PX - META_LINE_ROOM_PX) / reachDown,` | PASS |
| A06 | G3.12 | The second chip ends with « Centrer › » | fr.json:471; AroundView.tsx:201 | `"graph.around.recentre": "Centrer ›",` read by `action={t('graph.around.recentre')}` | PASS |
| A07 | G5.1 | The people line reads the people the graph links to the topic. It never claims « aucune personne liée » from a graph it has not read | apps/talos/site/src/components/organisms/TopicsView.tsx:27-31, 38-39 | `const peopleState = linked === undefined && !graph.isPending ? (<QueryState isPending={false} onRetry={() => void graph.refetch()} />) : null;` and `linked === undefined ? null : summarizePeople(listTopicPeople(linked, topic.page));` | PASS |
| A08 | G5.1 | The muted line joins the weather words and the people, either one alone when the other is missing | apps/talos/site/src/components/organisms/graph-topics.core.ts:41-47 | `const parts = [weatherWords, people].filter((part) => part !== null);` / `return parts.length === 0 ? undefined : parts.join(LINE_SEPARATOR);` | PASS |
| A09 | X5 | « Revenir sur ma décision » is 44 px or more | apps/talos/site/src/components/molecules/RevokeDecisionButton.tsx:18; atoms/button.variants.ts:17 | `<Button variant="quiet" size="md" …>` and `md: 'min-h-11 px-4',` (`min-h-11` is 2.75 rem, 44 px) | PASS |
| A10 | P4.4 | A removed draft reads as absent. This now includes the lint's known slugs | apps/talos/api/src/memory/memory-search.repository.ts:146-149 | `.from(memoryDraftTable)` / `.where(or(isNull(memoryDraftTable.removed), eq(memoryDraftTable.removed, false))),` | PASS |
| A11 | P3 (ready drafts list) | The renamed keys still reach the same strings | ReadyDraftList.tsx:23, 34; ReadyDraftCard.tsx:58; fr.json:364-369 | `t('drafts.list.empty')`, `t('drafts.card.label', …)`, `t('drafts.card.open')` against `"drafts.list.empty": "Aucun brouillon prêt"`, `"drafts.card.label": "{{channel}} · {{recipients}}"`, `"drafts.card.open": "Ouvrir"`. `pnpm --filter @borso-app/talos run typecheck` exit 0, and no old key remains (`grep -rn "drafts.delete.label\|drafts.delete.open\|drafts.delete.empty" apps/talos/site/src` prints nothing) | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A27 (blocking). Tap card A, then card B, before A's decision answers, and B's tap was swallowed | `76eca634` apps/talos/site/src/components/organisms/PendingProposalList.tsx:44-46, 79. The guard reads the card's own slug against the in-flight mutation's `variables.slug`. Covering test `it("accepts a second card tapped while the first card's decision is still writing", …)` at apps/talos/site/src/components/organisms/ProposalBoard.test.tsx:223 holds A's `POST` open, taps B, then asserts `expect(decisionPaths).toEqual(['/api/proposals/2026-10-04-cv/decision', '/api/proposals/2026-10-04-salle/decision']);` (:247). Probe: with line 79 put back to `isWriting={isWriting}`, that test failed (1 failed, exit 1). The file was restored after the probe and `git status --short apps/` printed nothing | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <the 15 changed .ts/.tsx files under apps/talos>` | exit 0 | PASS |
| B02 | Typecheck | `pnpm --filter @borso-app/talos run typecheck` | exit 0. It covers the narrowing of `decideProposal.variables.slug` under `isPending` and the plural keys read through `ParseKeys` | PASS |
| B03 | knip | `pnpm run knip` | exit 0, no report | PASS |
| B04 | No abbreviations / 1-letter locals | read the diff | `isDecisionWriting`, `peopleState`, `linked`, `parts`, `META_LINE_ROOM_PX`, `holdResponse`, `releasers`. None found | PASS |
| B05 | Magic numbers and strings are named constants | read the diff | The new 40 px is `META_LINE_ROOM_PX` (around-placement.core.ts:133). The test-only numbers (`250`, `80`) sit in a test | PASS |
| B06 | Type assertions and `any` | `grep -nP '\bany\b\|\bas (?!const\|unknown)[A-Z]'` on the changed sources | none found | PASS |
| B07 | `noUncheckedIndexedAccess` | read the diff | No new indexed access in sources. Tests use `lone.placed[0]?.y ?? 0` (around-placement.core.test.ts:113) and `RELATIONS.toReconnect[1]` inside a fixture spread, which typecheck accepts | PASS |
| B08 | `useEffect` is a smell | `grep -nE '\buseEffect\('` on the changed components | Only `AroundView.tsx:109`, a line this round did not change. Round 1 read it, so no row is raised | PASS |
| B09 | Standards checklist (09): « a key's dotted path names the screen and the element » | read the fr.json additions | `drafts.list.empty`, `drafts.card.open`, `drafts.card.label`, `graph.around.closed_*`, `graph.around.shown_*`, `graph.neglected.dot-name_*` each name a screen and an element. This closes round-1 B11 | PASS |
| B10 | Standards checklist (01): « a `find…` returns `null` …, a `build…`, `project…` or `select…` returns what its verb says » | read the changed functions | `selectMetaKey` still returns a key. `joinTopicLine` now returns `string \| undefined`, and its verb « join » claims no sentinel. `listKnownSlugs` returns rows | PASS |
| B11 | Standards checklist (04): « a repository returns rows, arrays and counts rather than a shape it derived » | memory-search.repository.ts:146-149 | the filter is a `WHERE` clause, and the function still returns `slugLists.flat().map((row) => row.slug)` as before | PASS |
| B12 | Standards checklist (10): « a test name states the behaviour and the condition » | read the 6 new tests | e.g. `'lints a link to a removed draft as broken'`, `'leaves the people out of the topics until the graph is read, and offers a retry when it fails'`, `'adds the shown count above 12 neighbours, even when every one of them is shown'` | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/talos | `pnpm --filter @borso-app/talos exec vitest run --project core --changed 2207151277d8c27b45a2f77b133c861448548968 --coverage --reporter=verbose` | 0. 25 files, 184 tests. They name the fix's tests, among them `ProposalBoard.test.tsx > accepts a second card tapped while the first card's decision is still writing`, `App.graph.test.tsx > counts one link, one closed link and one silent day in the singular`, `App.graph.test.tsx > leaves the people out of the topics until the graph is read, and offers a retry when it fails`, `around-placement.core.test.ts > keeps a lone neighbour 80 px from the top…`, `graph-topics.core.test.ts > leaves the people out while the graph is not read…`. Coverage 100 % (88/88 statements, 40/40 branches) on `around-placement.core.ts` and `graph-topics.core.ts` | PASS |
| C02 | @borso-app/talos | `pnpm --filter @borso-app/talos run test:e2e --changed 2207151277d8c27b45a2f77b133c861448548968 --reporter=verbose` (the diff touches `api/`) | 0. 33 files, 264 tests, among them `api/src/agent/agent.controller.test.ts > the draft.delete operation > lints a link to a removed draft as broken` | PASS |
| C03 | @borso-app/talos | `scripts/mutate-changed.sh 2207151277d8c27b45a2f77b133c861448548968 apps/talos` | 0. `around-placement.core.ts` 100.00 (111 killed), `graph-topics.core.ts` 100.00 (51 killed), « Final mutation score of 100.00 » | PASS |
| C04 | lockfile | `pnpm-lock.yaml` and the catalog are not in the round-2 diff | not run: no dependency moved | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | P2.4 / P2.8: a tap on card B while card A's decision writes accepts B | `it("accepts a second card tapped while the first card's decision is still writing", …)` at apps/talos/site/src/components/organisms/ProposalBoard.test.tsx:223; `expect(decisionPaths).toEqual([… '/api/proposals/2026-10-04-salle/decision'])` (:247). Shown to fail without the fix (R01) | PASS |
| D02 | X2: one link and one closed link read in the singular | `it('counts one link, one closed link and one silent day in the singular', …)` at apps/talos/site/src/App.graph.test.tsx:221; `expect(tree.container.textContent).toContain('1 lien · 1 terminé');` (:223) | PASS |
| D03 | X2: one silent day reads in the singular | same test; `).toBe('Alice Martin, proximité 3, 1 jour sans contact');` (:241) | PASS |
| D04 | X2: several links keep the plural, with one closed | App.graph.test.tsx:133; `expect(mounted.container.textContent).toContain('3 liens · 1 terminé');` | PASS |
| D05 | G3.7: « K affichés » with more than 12 neighbours, even when all are shown | `it('adds the shown count above 12 neighbours, even when every one of them is shown', …)` at around-placement.core.test.ts:127; `expect(columns.shownIds.size).toBe(13);` / `expect(selectMetaKey(columns)).toBe('graph.around.meta-shown');` | PASS |
| D06 | G3.7: with exactly 12, the line has no shown count | same test; `placeNeighbours(neighbours(12), …)` then `expect(selectMetaKey(ring)).toBe('graph.around.meta');` | PASS |
| D07 | G3.6: a lone neighbour's label clears the count line | `it('keeps a lone neighbour 80 px from the top, so its label clears the count line', …)` at around-placement.core.test.ts:112; `expect(250 + top * selectFitZoom(lone, { width: 375, height: 500 })).toBeCloseTo(80);` | PASS |
| D08 | G5.1: a failed graph shows a retry, never « aucune personne liée » | `it('leaves the people out of the topics until the graph is read, and offers a retry when it fails', …)` at App.graph.test.tsx:275; `expect(tree.container.textContent).not.toContain('aucune personne liée');` (:279) | PASS |
| D09 | G5.1: after the retry, the people line reads the graph | same test; `await flushUntil(() => mounted.container.textContent.includes('à pousser · Alice Martin'));` / `expect(mounted.container.textContent).not.toContain('Réessayer');` (:284-285) | PASS |
| D10 | G5.1: the line is the weather alone without people, and absent with neither | `it('leaves the people out while the graph is not read, and the line out when nothing is left', …)` at graph-topics.core.test.ts:38; `expect(joinTopicLine('à pousser', null)).toBe('à pousser');` / `expect(joinTopicLine(null, null)).toBeUndefined();` | PASS |
| D11 | P4.4: a removed draft reads as absent in the lint | `it('lints a link to a removed draft as broken', …)` at apps/talos/api/src/agent/agent.controller.test.ts:526; `issues: expect.not.arrayContaining([brokenToDraft])` before the delete, `issues: expect.arrayContaining([brokenToDraft])` after it (:540-545) | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Write paths in the round-2 diff | List every write path | `git diff 22071512..HEAD -- '*.service.ts' '*.repository.ts' '*.controller.ts'` shows only `memory-search.repository.ts:146-149`, a `select` with a new `where`. No `insert(`, `update(`, `delete(`, `onConflict` or `transaction(` added or touched. The round-1 E rows stand unchanged | PASS |
| E02 | Per-process state | `grep -nE '^(let\|const) [a-zA-Z]+ = new (Map\|Set)\|^let '` on the changed api source | exit 1, none. The site change drops the module constant `EMPTY_GRAPH` and adds none | PASS |

## Blocking findings

- None.

## Non-blocking findings

- None.

## Notes

- `isDecisionWriting` reads `decideProposal.variables`, which TanStack Query sets to the **latest** `mutate` call of that observer. After a tap on A, then on B, `variables.slug` is B. A has already left the list (optimistic), so no card is left unguarded today. Would a card that stays visible while its decision writes, such as a future one without optimistic removal, lose its own guard as soon as another card is tapped?
- The topics list shows the `QueryState` retry above the list when `/api/graph` fails. G5.1 names no error state for the people line. Should the spec record this behaviour so `/visual-validation` checks it at 375 px?
- `RevokeDecisionButton` still disables on the global `isWriting` (PendingProposalList.tsx:43, 136). P2.8 scopes only the card's tap, and the spec says nothing of the revoke button during another write, so no row was raised.
- Friction for this review went to `docs/kaizen/tv-rest-r2.md`, because `scripts/kaizen.sh` names the file after the local branch `tv-rest-r2`.

## Verdict: PASS
