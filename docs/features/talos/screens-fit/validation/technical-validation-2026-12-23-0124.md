# Technical validation — Every Talos screen fits, with no unnecessary text

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none
- Branch: claude/serene-ptolemy-trx06m
- Base: 95a0b8cc788213457d6e43ba4cf61ee678ee83bc
- Run at: 2026-12-23T01:45:00Z
- Round: 1
- Reviewed: 701e02038f70faed14ac8db416128dc507685c61
- Touched workspaces: @borso-app/talos (this report). The same diff also changes banana-rush, skull-king, `lint-rules/`, `scripts/`, hooks, CI and standards, which this spec does not name and this report does not grade.

Paths below are under `apps/talos/site/src/`, and organisms are under `components/organisms/`, unless written in full. "B<n>" is behaviour n of the spec.

12 use cases routed to /visual-validation; out of scope for this report. They are the D rows marked `routed`.

"Probe" means the code was changed, `vitest run --project core site/src` was run, and the file was restored. Both probe batches left all 723 tests green.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | B1 | Three tabs under the date, one body each | TodayOverview.tsx:14, 32-36 | `['today', 'week', 'focus']`; `today: TodayBody, week: WeekLoadPanel, focus: WeekFocus` | PASS |
| A02 | B1 | « Aujourd'hui » holds the learnings link, the next meeting and the todos | TodayOverview.tsx:25-27 | `<PendingLearningsLink /> <NextMeeting /> <DayTodos />` | PASS |
| A03 | B2 | Groups are dividers of a single list, `data-todo-list` stays | TodoMoments.tsx:32-55, TodoTopics.tsx:51-125, TodoBoard.tsx:53 | `<ListCard>{groups.map((group) => (<Fragment …><ListDivider>` | PASS |
| A04 | B3 | One history button with the total, one sheet newest first, chip and revoke kept | ProposalBoard.tsx:42-47, proposal-board.core.ts:49, ProposalHistorySheet.tsx:36-60 | `settled: shown.filter((proposal) => !isPending(proposal)).toSorted(compareNewestFirst)` | PASS |
| A05 | B3 | Same button on « Apprentissages » named « n tranchés », none on « Brouillons » or when empty | ProposalBoard.tsx:59-63, 80-84 | `if (decided.length === 0) return null;` `label={t('learnings.decided', …)}` `drafts: NoHistory` | PASS |
| A06 | B4 | Tabs « Correctif » and « Diff », comment in place of the content, two shorter sentences | LearningSheet.tsx:45-95, i18n/fr.json | `"learnings.next.accept": "Accepter fusionne la branche dans main."` `"learnings.next.refuse": "Refuser supprime la branche."` | PASS |
| A07 | B5 | Tabs « Pourquoi », « Brouillon », « Choix » when there are choices; « Accepter » beside « Refuser » without | ProposalDecisionForm.tsx:65, 106-115 | `tabs={hasOptions ? [...tabs, choicesTab] : tabs}`; `{hasOptions ? null : (<Button variant="primary"` | PASS |
| A08 | B6 | Commitment and sources in two tabs, each source once, no tab with only one | TodoDetail.tsx:148-156, CommitmentWithSources.tsx:46, source-reference.core.ts `mergeSources` | `mergeSources(ownSource, readSourceList(page.data?.frontMatter.sources))` | PASS |
| A09 | B6 | A page source opens on its own screen | SourceView.tsx:22 | `<SourceRow icon="source" page={buildPageHref(reference.path)}>` | PASS |
| A10 | B7 | Date full width, buttons below | TodoEditForm.tsx:42-60 | `className="w-full"` then `<div className="flex justify-end gap-2">` | PASS |
| A11 | B8 | Two tabs, delete at the bottom, the question in its place | CommitmentDetail.tsx:40-66 | `<div className="flex items-center gap-2 shrink-0 min-h-11 px-1">{isConfirming ? (` | PASS |
| A12 | B9 | Settled drafts in a sheet, the page holds the ready ones | DraftBoard.tsx:67-78 | `<DraftHistory count={settled.length}>`; `{ready.map((draft) => renderRow(draft, false))}` | PASS |
| A13 | B10 | Recipients, subject at heading size and four buttons outside the message frame | DraftView.tsx:85-134 | `<h1 className="m-0 text-heading …">`; `<LongText … isCard>`; `<div className="grid grid-cols-2 gap-2 shrink-0">` | PASS |
| A14 | B11 | « En retard · n » opens a sheet | LatePages.tsx:23-49 | `<SheetOpener label={label} onOpen={() => setIsOpen(true)} />` | PASS |
| A15 | B12 | Results replace everything under the field | BrainSearch.tsx:32, 50 | `{isSearchable ? null : <LatePages />}` | PASS |
| A16 | B13 | Two tabs, one list at a time | WeekView.tsx:48-94 | `value: 'pages'` / `value: 'links'` in `ContentTabs` | PASS |
| A17 | B14 | Tabs with counts, empty ones left out, title beside the arrow | BrainPageView.tsx:62-71, 110 | `if (paths.length === 0) return [];`; `<h1 …>{title}</h1>` | PASS |
| A18 | B14 | The title "is no longer repeated in the text" | BrainPageView.tsx:94-96, apps/talos/domain/markdown-page.core.ts:20-23, brain-page-title.core.ts `splitTitleLine` | The header takes the first `# ` line anywhere in the body, and `splitTitleLine` removes it only when it opens the body. Failing case: a page whose body is `Une note.\n\n# Serre\n\nVitres.` shows « Serre » beside the arrow and again in the text. Also, a title is now drawn as plain text: `# Point avec [[alice]]`, a link before, shows its brackets | FAIL (non-blocking) |
| A19 | B15 | Scan on one line; passkeys line, count and sheet; no card around sign-out; arrow back | ScanSettings.tsx:15-25, PasskeySettings.tsx:41-80, SessionSettings.tsx:12, SettingsOverview.tsx:15 | `<SheetOpener label={title} count={registeredPasskeys.length} …/>` | PASS |
| A20 | B16 | The screen is shorter by the banner's height | components/atoms/ScreenFrame.tsx:5, AppShell.tsx:39, components/molecules/OfflineBanner.tsx:9 | `100svh-5rem-var(--offline-banner-height,0px)`; `h-(--offline-banner-height)` | PASS |
| A21 | B17 | `block` no longer undoes `line-clamp-2` in the four rows | components/molecules/DraftRow.tsx:54, ProposalSwipeCard.tsx:64, FocusCandidateCard.tsx:50, HistoryRow.tsx:38 | `<span className="mt-0.5 text-caption text-ink-muted line-clamp-2">` | PASS |
| A22 | B18 | Five texts deleted or cut | i18n/fr.json, MemoryShortcuts.tsx:22 | Keys `auth.tagline`, `focus.choice.overloaded`, `settings.notifications.enabled` and `.disabled` removed; `"proposals.board.empty": "Rien à décider"`; `<nav aria-label={t('memory.shortcuts.title')}>` with no label drawn | PASS |
| A23 | B19 | A past brief and a review open straight in the viewer | HistoryEntry.tsx:39 | `<ViewerText>`, which carries `data-text-viewer=""` (components/atoms/ViewerText.tsx:11) | PASS |
| A24 | B19 | Elsewhere the text shows the lines that fit, and a tap opens the viewer | BrainPageView.tsx:135, DraftView.tsx:88, CommitmentWithSources.tsx:33, PendingProposal.tsx:51, 62 | `<LongText title={title} isCard>` in the five places | PASS |
| A25 | Product choices | A long press on the page title still shows the path | BrainPageView.tsx:84-91, ActionSheet.tsx:71 | `subject: { kind: 'page', path }`; `{file}` drawn under the title | PASS |
| A26 | Goal | No API, data or action changes | `git diff --name-status <base>...HEAD -- apps/talos` | Only files under `apps/talos/site/src/` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 93 changed talos `.ts`/`.tsx` files | exit 0, nothing printed | PASS |
| B02 | No `any`, no assertion beyond `as const` and `as unknown` | `grep -nP '\bany\b'`, `grep -nP '\bas (?!const\b\|unknown\b)'` on the same files | Only test titles in English prose match | PASS |
| B03 | Typecheck | `pnpm run typecheck` in `apps/talos` | exit 0 | PASS |
| B04 | Standards checklist, every `reviewer` bullet | Changed source files read in full. No talos `VOCABULARY.md` or `INVARIANTS.md` changed | No finding. In particular `100svh` sizes the page flow and `dvh` stays on overlays, routes own no layout, each disable reason names its line, and « Lire tout le texte » is a screen-reader name | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/talos | `pnpm --filter @borso-app/talos exec vitest run --project core --changed 95a0b8cc788213457d6e43ba4cf61ee678ee83bc --coverage --reporter=verbose` (32 files, 239 tests, coverage 100 %, `HistoryEntry.test.tsx` and `ProposalCard.test.tsx` among them) | 0 | PASS |
| C02 | @borso-app/talos | `scripts/mutate-changed.sh 95a0b8cc788213457d6e43ba4cf61ee678ee83bc apps/talos`. Stryker stops at its first test run: `trackClippedText marks a text taller than its frame: ResizeObserver is not defined`. See below | 1 | FAIL (blocking) |
| C03 | @borso-app/talos | e2e: not run: no api/ or domain/ file changed | n/a | PASS |
| C04 | @borso-app/talos | every `*.utils.ts` has a sibling test | 0 | PASS |

C02 in detail. The core project loads `scripts/vitest-jsdom-missing-apis.js`, which defines `ResizeObserver` (`apps/talos/vitest.config.ts`). Stryker uses `apps/talos/vitest.mutation.config.ts`, which has no `setupFiles`. So `lib/clipped-text.adapter.test.ts:25` and `:31` fail there. Reproduce with `pnpm exec vitest run --config vitest.mutation.config.ts site/src/lib/clipped-text.adapter.test.ts` in `apps/talos`: 2 failed, 2 passed. CI's `mutation` job runs the same script, so it should fail the same way (inferred).

Nothing else hides behind it. With a `ResizeObserver` stub added in that test's `beforeEach`, `clipped-text.adapter.ts` scores 12 killed of 12. `proposal-board.core.ts` and `source-reference.core.ts`, run alone, score 109 of 109.

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | B1: tabs in the order « Aujourd'hui », « Semaine », « Focus » | (none found). Probe: `DAY_MODES` reversed at TodayOverview.tsx:14, suite green | FAIL (non-blocking) |
| D02 | B1: « Aujourd'hui » holds the learnings link | (none found). `PendingLearningsLink.test.tsx` mounts the link alone. Failing case: delete `<PendingLearningsLink />` at TodayOverview.tsx:25, and « Jour » no longer leads to a waiting learning. Probed, suite green | FAIL (blocking) |
| D03 | B1: « Aujourd'hui » holds the meeting and the todos | App.test.tsx:346 `expect(card?.textContent).toBe("14:00Revue trimestrielle Atlas+2 autres réunions aujourd'hui")`; « lists the todos Talos picked for today… » App.test.tsx:363 `toStrictEqual(['Appeler Brunoprêt', …])` | PASS |
| D04 | B1: « Semaine » holds the score and seven days | « shows the week on its toggle… » App.test.tsx:419, 422 `toContain('4/5')`, `expect(rows).toHaveLength(7)` | PASS |
| D05 | Product choice: the meeting shows on « Aujourd'hui » only | Checked for « Focus » alone (App.test.tsx:483). Probe: `<NextMeeting />` also drawn on « Semaine », suite green | FAIL (non-blocking) |
| D06 | B1: « Focus » holds the chips and « Focus de la semaine » | App.test.tsx:480-489 `not.toContain('Focus de la semaine')` before the tap, `'revue atlas, à pousser'` after; App.focus.test.tsx:403 `a[href="/focus"]` | PASS |
| D07 | B1: the page never scrolls, only the list of the tab does | routed to /visual-validation | n/a |
| D08 | B2: one list, groups as dividers, in both views | App.todo.test.tsx:137 `if (lists.length > 1) throw new Error('more than one list')`; labels at :201 and :247 | PASS |
| D09 | B2: title, tabs and quick add stay still | routed to /visual-validation | n/a |
| D10 | B3: expired and decided in one sheet, newest first, chip and revoke kept | ProposalBoard.test.tsx:307, assertions :320-334 `expect(rows).toEqual([…Refusée…, …Expirée…])`, `findButton(tree, 'Historique (1)')` | PASS |
| D11 | B3: « n tranchés » opens the decided learnings | LearningList.test.tsx:149, 206 `expect(openedSheet()?.querySelector('li')?.textContent).toContain('Refusée')` | PASS |
| D12 | B3: no button when there is nothing to show | LearningList.test.tsx:225 `expect(findButton(tree.container, '1 tranché')).toBeUndefined()` | PASS |
| D13 | B3: no button on « Brouillons » | (none found). Failing case: `drafts: ProposalHistory` at ProposalBoard.tsx:83 shows the proposals' history over the drafts. Probed, suite green | FAIL (blocking) |
| D14 | B3: the gesture hint stays under the list | Presence at ProposalBoard.test.tsx:206; its stillness is routed to /visual-validation | n/a |
| D15 | B4: two tabs, the comment takes the place of the content, two sentences | LearningList.test.tsx:170-181 `toContain('Accepter fusionne la branche dans main.')`, `toContain('Refuser supprime la branche.')`, `querySelector('[data-learning-diff]')).toBeNull()` before « Diff » and once commenting | PASS |
| D16 | B4: only the lines of the diff scroll | routed to /visual-validation | n/a |
| D17 | B5: tabs, one button per choice, no « Accepter » with choices | ProposalDecisionForm.test.tsx:66-68 `toEqual(['Pourquoi', 'Choix', 'Commenter', 'Refuser'])` | PASS |
| D18 | B5: « Accepter » beside « Refuser » without choices | ProposalDecisionForm.test.tsx:111 `toEqual(['Commenter', 'Refuser', 'Accepter'])` | PASS |
| D19 | B5: the comment replaces the content and travels with the decision | ProposalDecisionForm.test.tsx:85-89 and :100 `toEqual([{ decision: 'acceptee', option: 'jeudi', comment: 'le soir' }])` | PASS |
| D20 | B5: decision always in view | routed to /visual-validation | n/a |
| D21 | B5: back arrow on the left | routed to /visual-validation | n/a |
| D22 | B6: two tabs, each source once, a page source is a link to its screen | TodoDetail.test.tsx:111-123; source-reference.core.test.ts:72 | PASS |
| D23 | B6: no tab with only one of the two | TodoDetail.test.tsx:135 `querySelector('[role="group"]')).toBeNull()` | PASS |
| D24 | B7: date on its own line, buttons below | TodoDetail.test.tsx:148-150 | PASS |
| D25 | B7: nothing wider than the phone | routed to /visual-validation | n/a |
| D26 | B8: sources in a second tab; the question, then « Annuler » | CommitmentDetail.test.tsx:81-84, 91-94 | PASS |
| D27 | B8: the question does not move the page | routed to /visual-validation | n/a |
| D28 | B9: settled drafts in the sheet only | DraftView.test.tsx:109, 113 `not.toContain('Un café ?')`, then `querySelector('dialog li')` holds it | PASS |
| D29 | B10: the message has its own frame, without the subject or the buttons | DraftView.test.tsx:101-103 `expect(message?.contains(findButton(tree, 'Copier') ?? null)).toBe(false)` | PASS |
| D30 | B10: the buttons stay in view | routed to /visual-validation | n/a |
| D31 | B11: late pages in a sheet, most late first | App.memory.test.tsx:269-279 `toStrictEqual([…])` on `dialog[open]` rows | PASS |
| D32 | B12: results replace the rest, clearing brings it back | App.memory.test.tsx:323-330 `not.toContain('En retard')`, `a[href="/brain/graph"]` null | PASS |
| D33 | B13: one list per tab | App.graph.test.tsx:227-235 `expect(rows).toHaveLength(2)`, then the link row after the tap | PASS |
| D34 | B14: tabs, counts, empty tab left out, no tab without link, title once, no path | BrainPageView.test.tsx:95-113 `toStrictEqual(['Page', 'Liens sortants\n2'])`, `queryByText(PROJECT)).toBeNull()`, `queryByRole('group')).toBeNull()` | PASS |
| D35 | Product choice: a long press on the page title shows the path | (none found). Probe: `{...press.handlers}` removed at BrainPageView.tsx:101, suite green | FAIL (non-blocking) |
| D36 | B15: passkeys on one line with the count and a sheet; no « Session » card; arrow back | App.test.tsx:287-302 `'Passkeys1'`, `toStrictEqual(['Scan', 'Notifications'])`, `main a[aria-label="Retour"]` | PASS |
| D37 | B15: the passkeys sheet holds « Ajouter » | (none found). Probe: the button removed when passkeys are supported, suite green | FAIL (non-blocking) |
| D38 | B15: the screen fits | routed to /visual-validation | n/a |
| D39 | B16: the screen gives back the banner's height, only while offline | App.test.tsx:589-597 `className).toContain('var(--offline-banner-height')` | PASS |
| D40 | B16: the page does not scroll offline | routed to /visual-validation | n/a |
| D41 | B17: no display class undoes the clamp in the four rows | components/molecules/preview-lines.test.tsx:62-63 `not.toMatch(DISPLAY_CLASS)` | PASS |
| D42 | B18: no tagline; no heading over the tiles | AuthPanel.test.tsx:71 `querySelectorAll('p')).toHaveLength(0)`; App.memory.test.tsx:330 | PASS |
| D43 | B18: the overload sentence, « Activées » and « Désactivées » are gone | **structural:** the keys are absent from i18n/fr.json and translation keys are typed, so a call to one fails the typecheck (B03) | PASS |
| D44 | B18: « Rien à décider » replaces the longer sentence | ProposalBoard.test.tsx:224 `toContain('Rien à décider')` also matches the old sentence. Probe: old sentence restored in fr.json, suite green | FAIL (non-blocking) |
| D45 | B19: a past brief or review opens in the viewer, arrow outside | HistoryEntry.test.tsx:28-30 | PASS |
| D46 | B19: a tap on a longer text opens the viewer, which holds the text and one button; a text that fits opens nothing | components/molecules/LongText.test.tsx:38-41, 58 | PASS |
| D47 | B19: this holds on a memory page, a commitment, and the reason and draft of a proposal | (none found). Only the draft message is checked, by `[data-long-text]` at DraftView.test.tsx:100. Failing case: `LongText` replaced by a plain `div` in BrainPageView.tsx, CommitmentWithSources.tsx and PendingProposal.tsx, so a 1000 px page overflows its frame with no way to open it. Probed, suite green | FAIL (blocking) |
| D48 | B19: the lines that fit show without scrolling | routed to /visual-validation | n/a |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep state? | `git diff --name-status <base>...HEAD -- apps/talos` lists no file under `api/` or `domain/`, and `grep -nE '^(let\|const) [a-zA-Z]+ = new (Map\|Set)\|^let '` on the changed files prints nothing | PASS |

## Blocking findings

- C02 — the mutation gate stops on `clipped-text.adapter.test.ts`, because its config has no `ResizeObserver`
- D02 — no test holds the learnings link on « Aujourd'hui »
- D13 — no test holds the absence of the history button on « Brouillons »
- D47 — no test holds the text viewer on a memory page, a commitment or a proposal

## Non-blocking findings

- A18 — a title that does not open the page is drawn twice, and marks in a title show raw
- D01 — the order of the three tabs is untested
- D05 — the meeting being absent from « Semaine » is untested
- D35 — the long press on a page title is untested
- D37 — « Ajouter » in the passkeys sheet is untested
- D44 — the assertion on « Rien à décider » also accepts the old sentence

## Notes

- The code is right today in every missing-test row. A row is blocking when the regression it lets through takes away a way in or shows the wrong content, and non-blocking when it changes order, wording or a secondary path.
- `incoming` and `outgoing` in `components/atoms/Icon.tsx:101-102` lost their last users with the old `PageLinkList`. Should they go?
- `CommitmentWithSources` is still typed `JSX.Element | null` and never returns null itself. Is that intended?
- « Brouillons » and « Second brain » are not in a `ScreenFrame`, so a long list scrolls the page, title included. The spec asks only that one list scrolls, so this is no finding. Is it the wanted look?
- The other applications and the tooling changed on this branch need their own report.

## Verdict: FAIL
