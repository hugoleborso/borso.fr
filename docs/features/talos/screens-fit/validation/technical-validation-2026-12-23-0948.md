# Technical validation — Every Talos screen fits, with no unnecessary text

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none
- Branch: claude/serene-ptolemy-trx06m
- Base: f1aca44ed335e5193efd3a3ff0e5fccc3a65f0bb
- Run at: 2026-12-23T09:54:51Z
- Round: 1
- Reviewed: 39ea10958234b8bfd23fe9e6ac05eab29cc61b66
- Touched workspaces: @borso-app/talos

This report reads `apps/talos/site` and the spec in the diff since the base, as the brief asks. The API of the app is reviewed apart. It was opened only where a changed spec sentence describes it. The merges of `origin/main` changed no file of the site.

5 use cases routed to /visual-validation; out of scope for this report. They are the real width of a long recipient and of a long web address, the gap between two wrapped chips, the left edge of the lone link icon, and the drawn colour of a todo row in a sheet. The spec lists no routing itself, so this split is the validator's.

Paths starting with `api/` or `site/` are under `apps/talos/`. `organisms/` and `molecules/` are under `site/src/components/`. "Probe" means a temporary test, run and then removed.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | B21, amended | A long name wraps inside its recipient chip | organisms/DraftRecipients.tsx:19 | `const CHIP_CLASS_NAME = 'h-auto min-h-6 min-w-0 max-w-full py-0.5 whitespace-normal';`, given to both chips. `composeClassName` merges it over the `h-6` and `whitespace-nowrap` of the chip | PASS |
| A02 | B21, amended | A web address breaks at the end of the line, so no screen moves sideways | site/src/styles/tokens.css:264 | `overflow-wrap: anywhere;` on `body`, which every element inherits. No `break-words` is left under `site/src`. The built CSS holds `body{overflow-wrap:anywhere` | PASS |
| A03 | B21, amended | A todo linked to a commitment keeps the title of that commitment, even when both are worded the same | organisms/TodoDetail.tsx:160 | `<CommitmentWithSources path={todo.commitment} ownSource={todo.source}` passes no `isTitleAbove`, whose default is `false`, so the title line is never blanked | PASS |
| A04 | B20 | When the read of the titles fails, the names are rebuilt from the paths, recipients included | site/src/lib/queries/named-texts.core.ts:73 | `if (page !== undefined && name === selectPageLabel(page)) { return { page, name: selectPageName(page) }; }` | PASS |
| A05 | B20 | "Every text of the memory that links a page shows the title of that page in place of its path" | site/src/lib/queries/named-texts.core.ts:73 | The test reads only the name, never `pageTitles`. A draft to `[[second-brain/organisations/iliad]]`, whose page is titled « iliad », gets `name: 'iliad'` from the API. The chip then shows « Iliad », while the message of the same draft shows « iliad ». Probe: `nameDrafts` with `pageTitles: { [page]: 'iliad' }` returned `"name": "Iliad"` and `"body": "iliad"`. A page titled « talos-v2 » would read « Talos V2 ». Only the capitals and hyphens are wrong, so nothing breaks | FAIL (non-blocking) |
| A06 | B20, amended | Titles are read in one query per answer, and in a second one when a title itself names a page | api/src/memory/page-titles.service.ts, `readStoredTitles` | `const titlesLeft = projectStoredTitles(await listPageHeads(pathsLeft));`, and `if (slugs.length === 0) return [];` in the repository, so no second query runs without a path left | PASS |
| A07 | Goal, amended | No stored data changes, apart from one claim row per todo list, which makes two same todos sent at once store one | api/src/memory/memory-record-operations.service.ts:107 | `await upsertState(context.executor, {`, on a key made of `TODO_LIST_CLAIM_KEY_PREFIX` and the list | PASS |
| A08 | B2 | A topic name is a divider of the list, and the page never moves sideways | organisms/TodoTopics.tsx:60 | `<span className="flex flex-1 flex-wrap gap-x-2 min-w-0">` around `<span className="max-w-full wrap-anywhere">{group.topic.title}</span>`. The former `shrink-0` is gone | PASS |
| A09 | B1 | « Semaine » holds the score, whole | organisms/WeekLoadPanel.tsx:38 | `<span className="shrink-0 whitespace-nowrap font-mono text-display …">` | PASS |
| A10 | B17 | A preview is still cut at two lines | molecules/HistoryRow.tsx, molecules/FocusCandidateCard.tsx | `line-clamp-2 wrap-anywhere`, with no display class added | PASS |

The colour of a todo row in a sheet, its lone link and its tags are fixes of the visual rows D16 to D18. The spec does not name them. They are read in B and D.

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 25 changed site TypeScript files, their two unchanged neighbours the file filter also matched, and `test/memory-fixture.ts` | exit 0, nothing printed | PASS |
| B02 | Type assertions and `any` | `grep -nP '\bany\b\|\bas (?!const\|unknown)\w'` on the same files | Only test titles written in English match | PASS |
| B03 | Types | `pnpm run typecheck` in `apps/talos` | exit 0 | PASS |
| B04 | Copy length | `scripts/pr/check-copy-length.ts` | `no new text is too long`. No catalogue changed | PASS |
| B05 | Standards checklist: "a limit or a rule written in a site does not restate one the API enforces under another name" | read in full | `name === selectPageLabel(page)` at site/src/lib/queries/named-texts.core.ts:73 restates `name !== readPathTail(page)` at api/src/drafts/drafts.core.ts:87. Both say that a recipient without a written name carries the end of its path. The copy cannot see whether the API found a title, which causes A05. Introduced: this branch; Fix size: two files, with the rule in `domain/`, or one line for A05 alone, which is to skip the rebuild when `pageTitles` holds the page | FAIL (non-blocking) |
| B06 | Other `reviewer` bullets | each changed site source file read in full | No other finding. No `VOCABULARY.md` or `INVARIANTS.md` of the site changed | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/talos | `pnpm --filter @borso-app/talos run test:core --changed f1aca44ed335e5193efd3a3ff0e5fccc3a65f0bb --coverage --reporter=verbose --maxWorkers=1` | 0. 31 files, 318 tests, 100 % coverage. It names `DraftRecipients`, `TodoTopics`, `TodoRow`, `named-texts.core`, `wrapping`, `App`, `App.titles` and `App.todo` | PASS |
| C02 | @borso-app/talos | `pnpm --filter @borso-app/talos exec vitest run --project core --maxWorkers=1`, because `pnpm-lock.yaml` moved a dependency of `@borso/shared` | 0. 203 files, 1740 tests | PASS |
| C03 | @borso-app/talos | `scripts/mutate-changed.sh f1aca44ed335e5193efd3a3ff0e5fccc3a65f0bb apps/talos/site/src/lib/queries/named-texts.core.ts` | 0. 104 mutants killed, 0 survived | PASS |
| C04 | @borso-app/talos | `pnpm --filter @borso-app/talos run test:e2e api/src/todos/todos.controller.test.ts api/src/memory/page-titles.service.test.ts --reporter=verbose`, the two files behind A06 and A07. The other e2e files belong to the API review | 0. 2 files, 44 tests | PASS |
| C05 | @borso-app/talos | Every `*.utils.ts` has a sibling test | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | A long name wraps inside its chip, on the draft and in the sheet | `wrap a long name inside its chip, on the draft and in the sheet of all of them` at organisms/DraftRecipients.test.tsx:23: `expect.arrayContaining(['whitespace-normal', 'max-w-full', 'h-auto'])` on six chips, then `not.toContain('whitespace-nowrap')` | PASS |
| D02 | A web address breaks at the end of the line | `breaks a web address that is longer than its line, so no page moves sideways` at site/src/styles/wrapping.test.ts:10: `expect(body).toContain('overflow-wrap: anywhere;')` | PASS |
| D03 | No component overrides that rule | `keeps that rule in every component` at site/src/styles/wrapping.test.ts:15: `expect(overriding).toStrictEqual([])` | PASS |
| D04 | A todo keeps the title of its commitment, even when both are worded the same | **structural:** `CommitmentWithSources` receives no text of the todo (organisms/TodoDetail.tsx:160), so it cannot compare them. The title itself is held by organisms/TodoDetail.test.tsx:105, which waits for « Le devis Acme » | PASS |
| D05 | A failed title read rebuilds the name of a recipient, and keeps a written one | `rebuild the name of a recipient that came as the end of its path, and keep a written one` at site/src/lib/queries/named-texts.core.test.ts:77: `toStrictEqual(['Berenice Castelnau', 'Bérénice', 'alice'])` | PASS |
| D06 | With the titles read, no screen shows a name rebuilt from a path | `names the page by its title in %s` in site/src/App.titles.test.tsx: `expect(drawn).not.toContain(NAME_REBUILT_FROM_PATH)` on each screen. The case of A05, a title equal to the end of its path, has no test | PASS |
| D07 | A second query runs only when a title names a page | `cost one query, whether a page has one link or two hundred` at api/src/memory/page-titles.service.test.ts:315, and `count as found each title read, those named inside a title included` at :307. Both pass in C04 | PASS |
| D08 | Two same todos sent at once store one | `adds one todo when the same one is sent twice at once, and refuses the other` at api/src/todos/todos.controller.test.ts:149: `toStrictEqual([201, 409])`, then `expect(await countTodosNamed('Appeler Acme')).toBe(1)` | PASS |
| D09 | A long topic title wraps | `wraps a long topic title instead of pushing the list sideways` at organisms/TodoTopics.test.tsx:83: `expect(drawn.className).toContain('wrap-anywhere')` and `not.toContain('shrink-0')` | PASS |
| D10 | The score of the week stays on one line | site/src/App.test.tsx:444: `expect(score?.className).toContain('shrink-0 whitespace-nowrap')` | PASS |
| D11 | Not in the spec: tags, lone link and colour of a todo row | molecules/TodoRow.test.tsx: `toBe('Envoyer le CV taff prêt')` and `not.toMatch(/\bml-/)`, `expect(link.className).toContain('-ml-2.5')` with its opposite beside a recap, and `toContain('bg-surface in-[dialog]:bg-surface-raised')` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | The site diff | Does it write or keep state? | No. `grep -rn "new Map\|new Set\|^let "` on the changed site files prints nothing, and no mutation changed. The write paths of the API are reviewed apart | PASS |

## Blocking findings

- None.

## Non-blocking findings

- A05: a recipient whose page title equals the end of its path is shown with other capitals, « Iliad » for « iliad ».
- B05: the site restates the API's rule for a recipient without a written name, which is what causes A05.

## Notes

- The class tests of D01, D09, D10 and D11 read class names, because jsdom lays nothing out. The last visual report, 09:12, failed on D17 (the lone link) and D18 (the colour in a sheet). Commit 39ea10958 fixes both after it, and no report has looked at them in a browser since. The built CSS does hold the rule for a row in a `dialog`, `background-color:var(--color-surface-raised)`.
- `wrapping.test.ts` reads `site/src/components` only. No `break-words` exists elsewhere under `site/src` today.
- The spec does not name the look of a todo row in a sheet, nor the alignment of its tags and link.

## Verdict: PASS
