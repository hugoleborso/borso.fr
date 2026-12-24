# Technical validation — Every Talos screen fits, with no unnecessary text

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none
- Branch: claude/serene-ptolemy-trx06m
- Base: 9330e4c54864dd865ced86a12261845fe1375d40
- Run at: 2026-12-23T17:45:34Z
- Round: 1
- Reviewed: a8cc25e8944a47dc975bef30630e513ced318e3c
- Touched workspaces: @borso-app/talos, and `scripts/vitest-jsdom-missing-apis.js`, which @borso-app/pragma also loads

The diff since the base is one commit. It amends behaviours 2 and 19 of the spec, so the rows come from those two. The other behaviours were read by the earlier reports of this folder.

4 use cases routed to /visual-validation; out of scope for this report. They are the drawn push of one group title by the next, the absence of a ring on screen, the drawn size of the text, and the desktop card with its line width. The spec lists no routing itself, so this split is the validator's.

Paths are under `apps/talos/site/src/`. `atoms/`, `molecules/` and `organisms/` are under its `components/`. "Browser" means `agent-browser` on the local dev server, whose `site/src` is identical to the reviewed one (`diff -rq`), with the answer of `/api/pages` replaced in the browser. Nothing was written to its database.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | B2, amended | The title of a group sticks while its todos scroll, until the next one pushes it out | atoms/ListGroup.tsx:11 | `<li data-list-group="" …>` holds the title and its rows, and the title is `sticky top-0 z-10`. Browser, « Par moment »: at scroll 1980, « Cette semaine » is at -8 px and « Plus tard » at 27 px | PASS |
| A02 | B2, amended | The title is opaque | atoms/ListGroup.tsx:14 | `bg-sunk`, a solid colour, with `z-10`. No row uses a z-index. Browser: at every 60 px of scroll, in both views, the element drawn at the top of the list is the title | PASS |
| A03 | B2, amended | The neighbours of « Graphe » are drawn by the same component | organisms/NeighbourList.tsx:26 | `<ListGroup key={group.role} title={…}>` inside `ScrollingList` | PASS |
| A04 | B2 | One single list, and `data-todo-list` stays | organisms/TodoMoments.tsx:32, organisms/TodoTopics.tsx:52 | One `<ListCard>` around every `<ListGroup>`. `App.todo.test.tsx` still reads `[data-todo-list]` | PASS |
| A05 | B19, amended | A longer text stops at the end of a whole line | lib/whole-lines.core.ts:8, lib/clipped-text.adapter.ts:28 | `lines.filter((line) => line.bottom > frameHeight).map((line) => line.top)`, applied as `clip-path`. Browser: 0 line sliced at nine heights from 560 to 812 px, on a page with lists, a quote and a table | PASS |
| A06 | B19, amended | A row with a chevron under it says it goes on | molecules/LongText.tsx:75 | `'hidden group-has-data-clipped:flex items-center justify-center shrink-0 …'` around `<Icon name="chevron" …>`. The row is outside the text and no longer lies over it | PASS |
| A07 | B19, amended | The viewer holds one row with the title and the close button, then the text, and only the text scrolls | atoms/TextViewer.tsx:34 | `<header className="flex items-center gap-2 shrink-0 …">`, then `<ViewerText>`. Browser: dialog 667 of 667, text 2645 of 606 | PASS |
| A08 | B19, amended | "The viewer holds one row with the title of the text" | atoms/TextViewer.tsx:36 | `line-clamp-2` on the title, and organisms/CommitmentWithSources.tsx:44 takes the title out of the text. Failing case, browser at 375 x 667, `/todos/aud0000001` with a commitment titled in 309 characters and a body: the card stops the title after its eighth line, and the viewer shows two lines of ten, then an ellipsis (240 px of title in 48). The end of the title cannot be read on that screen. Before this commit the viewer held the whole Markdown, title included. Only a title longer than its card is affected, and the spec sets no limit, so this is not blocking | FAIL (non-blocking) |
| A09 | B19, amended | The title is said once. A text that is only its title leaves the close button alone in the row | molecules/LongText.tsx:85 | `isTitleShown={children !== undefined}` and `{children ?? titleLine}` | PASS |
| A10 | B19, amended | The viewer opens on the first line, with no ring around the close button | atoms/TextViewer.tsx:55 | `ref={markAsDialogInitialFocus}`, `tabIndex={-1}`, `outline-none`. Browser: the focused element is that text block, and `scrollTop` is 0 | PASS |
| A11 | B19, amended | The text is 17 px high on lines of 28 px | styles/tokens.css:80, atoms/MarkdownContent.tsx:9, atoms/MessageText.tsx:10, organisms/LearningSheet.tsx:54 | `--text-reading: 17px; --text-reading--line-height: 28px;`, taken with `in-data-text-viewer:text-reading`. Browser: `p 17px 28px` | PASS |
| A12 | B19, amended | The same claim, for the draft of a learning opened at `/proposals/<slug>` | atoms/MessageText.tsx:11 | `code: 'font-mono text-mono'` has no viewer size. Failing case: a pending proposal of category `apprentissage` whose « Brouillon » is longer than the screen opens in the viewer at 14 px on lines of 21 px. The draft is a diff, so the code look is sensible, and the spec does not name the exception | FAIL (non-blocking) |
| A13 | B19, amended | On a desktop it stands in a card, with lines of 600 px at most | atoms/TextViewer.tsx:33 | `max-w-[680px]`, `sm:border sm:rounded-lg`, and `sm:px-10` on the text. Browser at 1280 x 720: a paragraph is 598 px wide | PASS |
| A14 | B19, amended | A past brief and a weekly review keep their own title and back button, and take the same text style | organisms/HistoryEntry.tsx:40 | Unchanged: `<BackLink …>`, then `<ViewerText>` with its `<h1>` and `<MarkdownContent>`. `ViewerText` carries `data-text-viewer`, which switches on `text-reading` | PASS |
| A15 | B19 | The viewer carries `data-text-viewer` | atoms/ViewerText.tsx:11 | `data-text-viewer=""` | PASS |

The new look of the bullets, checkboxes, quotes and tables, and the prose font of a proposal draft in place of the monospaced one, are not in the spec. `DESIGN.md` names the bullets only.

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 25 changed TypeScript and JavaScript files | exit 0, nothing printed | PASS |
| B02 | Type assertions and `any` | `grep -nP '\bany\b\|\bas (?!const\b\|unknown\b)\w+'` on the same files | no match | PASS |
| B03 | Types | `pnpm run typecheck` in `apps/talos` | exit 0 | PASS |
| B04 | Standards checklist, every `reviewer` bullet | each changed source file read in full | No finding. `FRAME_CLASS_NAME`, `TEXT_BOX_CLASS_NAME` and `READ_ALL_CLASS_NAME` are lookup records, `whole-lines.core.ts` is a pure decision, and `h-dvh` is on a fixed overlay. No `VOCABULARY.md` or `INVARIANTS.md` changed | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/talos | `pnpm --filter @borso-app/talos run test:core --changed 9330e4c54864dd865ced86a12261845fe1375d40 --coverage --reporter=verbose` | 0. 33 files, 254 tests, 100 % coverage. It names `ListGroup`, `LongText`, `clipped-text.adapter`, `whole-lines.core`, `class-name.utils`, `TodoDetail`, `App.todo` and `App.graph` | PASS |
| C02 | @borso-app/talos | `test:e2e` | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/talos | `scripts/mutate-changed.sh 9330e4c54864dd865ced86a12261845fe1375d40 apps/talos` | 0. 3 files, 46 mutants killed, 0 survived | PASS |
| C04 | @borso-app/pragma | `pnpm --filter @borso-app/pragma exec vitest run --project core`, because its tests load the changed setup file | 0. 547 files, 5231 tests | PASS |
| C05 | @borso-app/talos | Every `*.utils.ts` has a sibling test | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | The title sticks, is opaque, and ends with its own rows | `sticks an opaque title above its own rows, and ends with them so the next one pushes it` at atoms/ListGroup.test.tsx:9: `expect.arrayContaining(['sticky', 'top-0', 'z-10', 'bg-sunk'])`, then `expect(group?.contains(screen.getByText('Relire le contrat'))).toBe(false)` | PASS |
| D02 | The drawn push of a title by the next | routed to /visual-validation | routed to /visual-validation |
| D03 | The groups of the todos are one list | App.todo.test.tsx:140: `throw new Error('more than one list')` in `listGroups`, which the tests of both views call | PASS |
| D04 | The neighbours of « Graphe » use the same groups, in one list | `centres the owner by default, with its legend, its count, its chip and its list grouped by role` at App.graph.test.tsx:113: `expect(lists.size).toBe(1)` and `toHaveLength(3)` on `[data-list-group] li` | PASS |
| D05 | A text stops at the end of a whole line | `stops above the first line the frame would cut, and above those after it` at lib/whole-lines.core.test.ts:12: `toBe(32)`. `cuts the text above the first line its frame would slice` at lib/clipped-text.adapter.test.ts:58: `toBe('inset(0px 0px 12px)')` | PASS |
| D06 | The chevron row says the text goes on, and only then | `counts the room its own hint takes, and drops the cut once the text fits` at lib/clipped-text.adapter.test.ts:73: `expect(element.hasAttribute(CLIPPED_ATTRIBUTE)).toBe(false)`. That attribute alone shows the row (molecules/LongText.tsx:75) | PASS |
| D07 | A tap opens the viewer, and a text that fits opens nothing | molecules/LongText.test.tsx:39: `getByRole('dialog', { name: 'Le contexte' })`, and :88: `expect(screen.queryByRole('dialog')).toBeNull()` | PASS |
| D08 | The viewer row holds the title and the close button | molecules/LongText.test.tsx:39: `expect(viewer.querySelector('header')?.textContent).toBe('Le contexte')` and `toHaveLength(1)` on its buttons | PASS |
| D09 | The title is said once | `draws the title line above the text, and only in the header of the viewer` at molecules/LongText.test.tsx:55: `expect(…'[data-text-viewer]'…).toBe('Un texte')`. On a todo, organisms/TodoDetail.test.tsx:110: `split('Le devis Acme')).toHaveLength(2)` | PASS |
| D10 | A text that is only its title leaves the close button alone | `reads a title without a text whole in the viewer, and not a second time in its header` at molecules/LongText.test.tsx:68: `expect(document.querySelector('dialog header')?.textContent).toBe('')` | PASS |
| D11 | The viewer opens on the first line, the close button unfocused | `gives the first focus to the text, so the close button opens without a ring` at molecules/LongText.test.tsx:49: `expect(focused?.parentElement?.hasAttribute('data-text-viewer')).toBe(true)` | PASS |
| D12 | The drawn ring, the 17 px on 28 px, and the desktop card of 600 px lines | routed to /visual-validation | routed to /visual-validation |
| D13 | A past brief and a weekly review keep their title and back button | `opens straight into the text viewer, with the back arrow outside of it` at organisms/HistoryEntry.test.tsx: `toContain('Semaine 51')` and `expect(viewer?.contains(…'Retour'…)).toBe(false)` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | The whole diff | Does it write to a database or keep state? | No. No file under `api/` or `domain/` changed, and `grep -rnE "insert\(\|update\(\|^let \|new (Map\|Set)\("` prints nothing on the changed atoms, molecules and `lib/` files. The only state is `isOpen` of one `LongText` | PASS |

## Blocking findings

- None.

## Non-blocking findings

- A08: the end of a commitment title longer than its card cannot be read from the todo, because the viewer cuts the title at two lines.
- A12: the diff of a learning opens in the viewer at 14 px on 21, where the spec says 17 on 28 for every text.

## Notes

- Behaviour 19 does not name the new look of lists, quotes and tables, nor the prose font of a proposal draft. The spec is incomplete there.
- A commitment title that links a page was a link in the card of a todo. It is now plain text (organisms/CommitmentWithSources.tsx:43), as on the lists. Is that wanted?
- `clipped-text.adapter.test.ts` replaces `Range.prototype.getClientRects` by assignment, which `vi.restoreAllMocks` does not undo. The tests after it in that file still pass, because the replacement answers an empty list for other texts.

## Verdict: PASS
