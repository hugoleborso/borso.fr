# Technical validation — Every Talos screen fits, with no unnecessary text

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none
- Branch: claude/serene-ptolemy-trx06m
- Base: 8311f3d8198ae730d1bfd69b508bb55fe5cd9e10
- Run at: 2026-12-23T05:50:20Z
- Round: 1
- Reviewed: 73bda887f4afa0659e2c720ff385fc377e45c7cd
- Touched workspaces: @borso-app/talos

This report reads only `git diff 8311f3d8198ae730d1bfd69b508bb55fe5cd9e10...HEAD -- apps/talos`, 97 files from commits 24d4409dd, c3df81258 and 73bda887f. The brief says the rest passed an earlier review. Category A therefore holds the behaviours this diff changes: 3, 4, 5, 6, 8, 10, 12, 14 and 19, and the product choice on the neighbours of « Graphe ». Behaviours 1, 2, 7, 9, 11, 13, 15, 16, 17 and 18 are not graded again.

9 use cases routed to /visual-validation; out of scope for this report. They are the page fit and the still blocks of behaviours 3, 4, 5, 6, 8, 10, 12, 14 and 19 at both widths. The spec lists no routing itself, so this split is the validator's.

Paths starting with `api/` or `domain/` are under `apps/talos/`. `organisms/`, `molecules/` and `atoms/` are under `apps/talos/site/src/components/`, and `lib/` is under `apps/talos/site/src/`. "Probe" means a temporary test or edit, run and then removed.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Goal | "It changes no API, no data and no action." | api/src/memory/page-titles.service.ts, seven slices | Input: `GET /api/pages/second-brain/projets/x`. The answer now carries `pageTitles`, and so do the todos, proposals, commitments, history and search answers. The names of draft recipients, the page titles and the search excerpts change too. The spec says none of this happens. The fields are additive and nothing breaks, so the fix is an amendment of the spec | FAIL (non-blocking) |
| A02 | B3 | The history button "sits at the right of the title" | atoms/PageTitle.tsx:42 | `<div data-title-trailing="" className="shrink-0 -my-1.5">` inside `flex items-center justify-between` with the `h1` | PASS |
| A03 | B4 | The sheet keeps the title and the decision buttons in place from one tab to the other | organisms/LearningSheet.tsx:103, atoms/BottomSheet.tsx | `height="full"` gives `h-[85dvh]`, one height whatever the tab holds | PASS |
| A04 | B5, B19 | The reason and the draft show the lines that fit, and open in the viewer | organisms/PendingProposal.tsx:63 | `<LongText title={t('proposals.draft')} frame="sunk">` | PASS |
| A05 | B6 | The todo card stays at the top, its context below | organisms/TodoDetail.tsx:112 | `<div className="flex flex-col max-h-36">` around a `LongText` of the title | PASS |
| A06 | B6 | « Sources » lists the source of the todo and those of the commitment, each once | organisms/CommitmentWithSources.tsx | `mergeSources(ownSource, readSourceList(page.data?.frontMatter.sources))`, now named through `{ ...ownTitles, ...page.data?.pageTitles }` | PASS |
| A07 | B8 | « Engagement » shows its text and « Sources » its list | organisms/CommitmentWithSources.tsx:61-66 | `isTitleAlone ? [] : [{ value: 'commitment', … }]`. The tab leaves only when the text holds nothing but the title, which the header already shows | PASS |
| A08 | B10 | The recipients, the subject and the four buttons stay still, the subject in the heading size | organisms/DraftView.tsx:65-72 | `<DraftRecipients …/>`, then `<div className="flex flex-col shrink-0 max-h-18">` around `<h1 className="m-0 text-heading …">` | PASS |
| A09 | B12 | The results take the place of the other blocks, right under the field | organisms/BrainSearch.tsx:85-93 | Only the text of a row changed: `excerpt={selectExcerptText(result.excerpt, result.title, result.pageTitles)}` | PASS |
| A10 | B14 | The title takes the place of the path beside the arrow | organisms/BrainPageView.tsx:118 | `<MarkdownHeading html={renderTitleToSafeHtml(title, pageTitles)} …/>` | PASS |
| A11 | B14 | The title "is no longer repeated in the text" | organisms/brain-page-title.core.ts:8-9 | `const titleIndex = findTitleLineIndex(lines)`, the same function `readPageTitle` uses in domain/markdown-page.core.ts | PASS |
| A12 | B14 | Both link tabs show their list with their counts | organisms/BrainPageView.tsx, `buildLinkTab` | `if (paths.length === 0) return [];` and a label of the name and `String(paths.length)` | PASS |
| A13 | B19 | A tap on a longer text opens the viewer | molecules/LongText.tsx:38-41 | `querySelector(…CLIPPED_ATTRIBUTE…) === null) return; … setIsOpen(true)` | PASS |
| A14 | Product choice | The neighbours of « Graphe », grouped by role, are one list with dividers | organisms/NeighbourList.tsx:24-30 | One `<ScrollingList>` holding a `<ListDivider>` per role | PASS |
| A15 | Product choice | A long press on the title still shows the path | organisms/BrainPageView.tsx:95-98 | `openActionSheet({ title: titleText, subject: { kind: 'page', path } })` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <the 94 changed .ts and .tsx files>` | exit 0, nothing printed | PASS |
| B02 | Assertions limited to `as const` and `as unknown`, no `any` | `grep -nP` over the same files | Every hit is prose in a test name or a comment. `pnpm --filter @borso-app/talos run typecheck` also prints no error | PASS |
| B03 | Wide event tells the whole story (CLAUDE.md, *Logging invariant*) | read in full | `'memory.titles_asked': paths.length + pathsLeft.length, 'memory.titles_found': titles.size` at api/src/memory/page-titles.service.ts:16-17. Case: page X links to a meeting titled `Point avec [[a]]`. Probe: three titles are answered, and the event says asked 3, found 2. The second read is counted as asked and never as found, so a healthy request reads as a missing page. Introduced: this branch. Fix size: one file | FAIL (non-blocking) |
| B04 | Standards checklist, every other `reviewer` bullet | the changed source files and VOCABULARY.md read against the bullets | No other finding | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/talos | `pnpm --filter @borso-app/talos exec vitest run --project core --changed 8311f3d8198ae730d1bfd69b508bb55fe5cd9e10 --coverage --reporter=verbose --maxWorkers=2` | 0. 71 files, 723 tests, coverage 100%. It names `page-titles.core`, `around-label.core`, `plain-text.core`, `BrainPageView`, `DraftView`, `CommitmentDetail` | PASS |
| C02 | @borso-app/talos | `pnpm --filter @borso-app/talos run test:e2e --changed 8311f3d8198ae730d1bfd69b508bb55fe5cd9e10 --reporter=verbose` (the project fixes one worker) | 0. 27 files, 241 tests, `page-titles.service.test.ts` among them | PASS |
| C03 | @borso-app/talos | `scripts/mutate-changed.sh 8311f3d8198ae730d1bfd69b508bb55fe5cd9e10 apps/talos` | 0. 21 files, 1185 killed, 1 timed out, 0 survived | PASS |
| C04 | @borso-app/talos | every `*.utils.ts` has a sibling `*.utils.test.ts` | None is missing | PASS |

`git rev-list --merges 8311f3d8198ae730d1bfd69b508bb55fe5cd9e10..HEAD` prints nothing.

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | B3: the button sits at the right of the title | `centres its trailing button on the title, without adding to the height of the header` at atoms/PageTitle.test.tsx:12: `expect(slot?.parentElement?.contains(screen.getByRole('heading'))).toBe(true)` | PASS |
| D02 | B4: one height on both tabs | `opens the diff and the branch on a tap, and accepts the learning with a comment` at organisms/LearningList.test.tsx:162: `expect(sheet?.querySelector('.h-\\[85dvh\\]')).not.toBeNull()` | PASS |
| D03 | B5, B19: a long reason and a long draft open in the viewer | `opens a reason and a draft longer than the screen in the viewer on a tap` at organisms/ProposalView.test.tsx:158: `expect(readViewer()).toContain(DONE_DRAFT)` | PASS |
| D04 | B6: a long todo title leaves the context in view | `caps a long title, read whole in the viewer, so the commitment stays in view` at organisms/TodoDetail.test.tsx:127: `toContain('max-h-36')` | PASS |
| D05 | B6: both kinds of sources in one tab, each once | `shows its commitment, then its source and the commitment sources in one tab, each once` at organisms/TodoDetail.test.tsx:105: `toEqual(['sources/2026/10/02/appel-acme', 'gmail 1a0f81ddd8619d54', 'https://exemple.fr/fil'])` | PASS |
| D06 | B6: with only one of the two, no tab | `draws no tab when the todo has a source and no commitment` at organisms/TodoDetail.test.tsx:137: `querySelector('[role="group"]')).toBeNull()` | PASS |
| D07 | B8: the text, then the sources in a second tab | `lists its sources in a second tab` at organisms/CommitmentDetail.test.tsx:125: `expect(screen.queryByText('À envoyer lundi.')).toBeNull()` after the tap | PASS |
| D08 | B8, B19: a long commitment opens in the viewer | `opens a text longer than the screen in the viewer on a tap` at organisms/CommitmentDetail.test.tsx:138: `getByRole('dialog', { name: 'Le devis Acme' })` | PASS |
| D09 | B10: many recipients leave the message in view | `keeps the message in view under six recipients, all of them one tap away` in organisms/DraftView.test.tsx: `not.toContain('Carole')`, then the six names in the sheet | PASS |
| D10 | B10: the message has its own frame, apart from subject and buttons | `marks a draft sent, goes back to the list, and puts it back from the toast` in organisms/DraftView.test.tsx: `expect(message?.contains(tree.container.querySelector('h1'))).toBe(false)` | PASS |
| D11 | B12: results replace the blocks, and clearing brings them back | `shows the results of a search in place of everything under the field, until it is cleared` in App.memory.test.tsx: `not.toContain('En retard')`, then `includes('En retard')` | PASS |
| D12 | B14: the title replaces the path and is said once | `reads in tabs, a tab without a link left out, its title said once in place of the path` in organisms/BrainPageView.test.tsx: `expect(screen.getAllByText('Serre')).toHaveLength(1)` and `queryByText(PROJECT)).toBeNull()` | PASS |
| D13 | B14: a tab with no link is not drawn, counts shown | Same test: `toStrictEqual(['Page', 'Liens sortants\n2'])` | PASS |
| D14 | B14: a page with no link has no tabs | `draws no tab on a page without any link` in organisms/BrainPageView.test.tsx: `queryByRole('group')).toBeNull()` | PASS |
| D15 | B14, B19: a long page opens in the viewer | `opens a text longer than the screen in the viewer on a tap` in organisms/BrainPageView.test.tsx: `getByRole('dialog', { name: 'Serre' })` | PASS |
| D16 | Product choice: a long press shows the path | `shows the path of the page on a long press of its title` in organisms/BrainPageView.test.tsx: `expect(sheet.textContent).toContain(MEETING)` | PASS |
| D17 | B19: a past brief and a review open straight in the viewer | `opens straight into the text viewer, with the back arrow outside of it` at organisms/HistoryEntry.test.tsx:11: `expect(viewer?.textContent).toContain('Une bonne semaine.')` | PASS |
| D18 | Product choice: neighbours in one list with dividers | the « Liste » view test of App.graph.test.tsx: `expect(lists.size).toBe(1)` and `toHaveLength(5)` | PASS |
| D19 | Commit 73bda887f, not in the spec: a page is named by its title everywhere | None on eight site files. Probe: `pageTitles` removed from PendingProposal.tsx:54, PendingProposalList.tsx:64, LearningSheet.tsx:55, LearningEntries.tsx:57, HistoryEntry.tsx:58, OpenCommitmentRow.tsx:34, TodoTopics.tsx:82 and BrainSearch.tsx:88-93. All 111 site test files still pass. A reason `Voir [[…/berenice-castelnau]]` would then read « Berenice Castelnau », the defect D8 of the last visual review, with nothing red. The parameter is optional, so the types say nothing either | FAIL (non-blocking) |

## E. Scale

The diff adds no write. It adds a read of titles after four existing writes, which get their rows below.

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `decideProposal` → `recordPwaChanges`, then `launchProposalRun` (api/src/proposals/proposals.service.ts:130-132) | Is what follows the write still certain to run? | `const proposal = await attachPageTitlesToOne(readDecidedProposal(outcome), listPathsInReason);` now sits between the stored decision and the launch. Case: accept a proposal whose reason links to a page, while the title read fails once. Probe with `listPageHeads` rejecting once: first POST 500, second POST 409, routine fired 0 times. The decision is stored as accepted and Talos never does the work. At the base nothing that can fail stood between the two, and `launchProposalRun` catches its own errors. Introduced: this branch. Fix size: one file, by launching before naming | FAIL (blocking) |
| E02 | `decideProposal` and `cancelProposalDecision` → `didChangeProposalFromStatus` (api/src/memory/memory-write.repository.ts) | Check-then-write | Held by one conditional update, `.where(and(eq(slug), eq(status, expectedStatus))).returning(…)`. Concurrent tests `lets one of two decisions sent together win, and refuses the other without firing` and `lets one of two cancellations sent together win, and refuses the other` at proposals.controller.test.ts:359 and :380 | PASS |
| E03 | `changeDraftStatus` (api/src/drafts/drafts.service.ts:94-101, rule at drafts.core.ts:171) | Check-then-write | `isDraftStatusChangeAllowed` reads a draft rendered before the write. Case: `PATCH /api/drafts/cafe` with `envoye` and with `abandonne` at once. Probe: 200 and 200, where the same two in sequence give one 409. Introduced: pre-existing, and the spec states no rule on it. Fix size: a few files, as `proposal.status` does with `expectedStatus` | FAIL (non-blocking) |
| E04 | `addTodo` and `changeTodo` (api/src/todos/todos.service.ts:67 and :96) | Check-then-write | `isTaskTaken` reads the list before the write. Case: `POST /api/todos` with `Appeler Acme` twice at once. Probe: 201 and 201, two rows, where `todo-duplicate` allows one. Renaming two todos to one text at once also gives 200 and 200. Introduced: pre-existing, and the spec states no rule on it. Fix size: a few files | FAIL (non-blocking) |
| E05 | `reinstateTodo` (api/src/todos/todos.service.ts:170) | Check-then-write | Concurrent test `keeps one todo when the same line the memory never held is restored twice at once` at todos.controller.test.ts:117: `toHaveLength(1)` | PASS |
| E06 | Per-process state | module-level `Map`, `Set` or `let` added in api/ | None in the added api code, which was read in full. `readStoredTitles` builds its `Map` per call | PASS |
| E07 | `listPageHeads` | Does the cost grow with the links? | `cost one query, whether a page has one link or two hundred` in page-titles.service.test.ts: `expect(many['database.calls']).toBe(single['database.calls'])`. One more query runs when a title names another page | PASS |

## Blocking findings

- E01 — a failed title read after an accepted proposal is stored skips the launch of its run, and a retry is refused with 409.

## Non-blocking findings

- A01 — the spec says no API and no data changes, and the API now sends page titles.
- B03 — `memory.titles_found` leaves out the second read that `memory.titles_asked` counts.
- D19 — no site test holds the page titles on proposals, learnings, past texts, commitment rows and search results.
- E03 — two different status changes of one draft at once are both accepted (pre-existing).
- E04 — two identical todos added at once are both stored (pre-existing).

## Notes

- E03 and E04 are races older than this diff, which only names the answer of these paths. They are non-blocking for that reason and because the spec states no rule on them, as E04 of `docs/features/meta/lessons-from-pr-473/validation/technical-validation-2026-12-09-1233.md` was graded.
- The cause of E01 also reaches `changeDraftStatus` (drafts.service.ts:100) and `changeTodo`. A failed title read there answers 500 for a change that is stored. This is inferred from the code and was not probed. Should a failed title read ever fail a write, or fall back to the name rebuilt from the path?
- The spec is incomplete on code this diff adds: the title in place of the path on a commitment, the « +n » chip and its sheet from the fourth recipient, the wrapped labels of the graph map, the summary day said once, and the excerpt without its title. Each is a visible change the spec does not name. The previous visual report asked the question about the commitment path.
- The first title read covers the first 4,000 characters of a page (`HEAD_LENGTH`, page-titles.repository.ts). Can a page hold its title line further down? It would then be named by its stored title.

## Verdict: FAIL
