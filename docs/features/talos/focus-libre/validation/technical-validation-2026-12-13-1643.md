# Technical validation — Hugo sets his own weekly focus, up to eight items, with three recommended

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (passed as `none`, so no plan row)
- Branch: claude/talos-focus-libre (reviewed as a detached checkout of its tip)
- Base: a73d0b11646dd1d6eb03a4888bbb5a8d11cbf08d
- Run at: 2026-12-13T16:46:00Z
- Round: 1
- Reviewed: 5af759311e5a52990435f3e78dfbe73e3188dd96
- Touched workspaces: @borso-app/talos

The spec is in the short form: *Data shape*, behaviour sections S1 to S5, *Out of scope*, *Evidence*. Category A takes one row per *Data shape* bullet and per behaviour bullet, files taken from the diff. Category D walks the same bullets in order. 7 use cases routed to /visual-validation; out of scope for this report (S2.1 one-line layout, S3.1 count colour and weight, S3.1 notice position, S3.2 muted colour, S4.2 alert colour inside the card, S5.1, S5.2). *Out of scope* bullets and the *Open question* are deferrals and get no row. No merge commit sits above the base (`git rev-list --merges` printed nothing).

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Data shape 1 | `RECOMMENDED_FOCUS_ITEMS = 3`, `MAXIMUM_FOCUS_ITEMS = 8` in `domain/focus.core.ts`, read by every limit | apps/talos/domain/focus.core.ts:3-4; api/src/memory/memory-changes.schema.ts:173; api/src/memory/memory-plans.core.ts:23; site/.../focus-choice.core.ts:24; site/.../focus-topic.core.ts:41 | `export const RECOMMENDED_FOCUS_ITEMS = 3;` / `export const MAXIMUM_FOCUS_ITEMS = 8;` / `.max(MAXIMUM_FOCUS_ITEMS),` / `const FOCUS_RANKS = Array.from({ length: MAXIMUM_FOCUS_ITEMS }, …)` | PASS |
| A02 | Data shape 2 | `focusItemsSchema` 0 to 8; `focusTitleSchema` exported, trimmed, 1–300, one line, no `\|`, no `**` | apps/talos/domain/focus.core.ts:9-16, 25 | `.trim()` `.min(1)` `.max(MAXIMUM_FOCUS_TEXT_LENGTH)` `.regex(SINGLE_LINE_WITHOUT_SEPARATOR);` / `export const focusTitleSchema = focusTextSchema.refine((title) => !title.includes('**'));` / `z.array(focusItemSchema).max(MAXIMUM_FOCUS_ITEMS)` | PASS |
| A03 | Data shape 3 | `isFocusOverloaded(count)` is `count > 3` | apps/talos/domain/focus.core.ts:27-29 | `return itemCount > RECOMMENDED_FOCUS_ITEMS;` | PASS |
| A04 | Data shape 4 | `PUT /api/focus` and `focus.replace` accept 8 at most, a ninth refused | apps/talos/api/src/focus/focus.schema.ts:6; api/src/memory/memory-changes.schema.ts:173 | `export const focusUpdateSchema = z.object({ items: focusItemsSchema });` / `.max(MAXIMUM_FOCUS_ITEMS),` | PASS |
| A05 | Data shape 5 | `focus.replace` writes the eight ranks every time, an empty rank gets an empty `title` | apps/talos/api/src/memory/memory-plans.core.ts:23, 198-207 | `return FOCUS_RANKS.map((rank) => { const focusItem = operation.items[rank - 1];` … `title: focusItem?.title ?? '',` | PASS |
| A06 | Data shape 5 | `GET /api/focus` does not show an empty rank | apps/talos/api/src/memory/memory-pwa.service.ts:101 (unchanged) | `items: items.filter((item) => item.title !== ''),` | PASS |
| A07 | Data shape 5 (consequence) | Writing eight ranks keeps a `focus.replace` call inside DSQL's 3,000 rows per transaction, which `MEMORY-CONTRACT.md:14` says "the service splits" | apps/talos/api/src/memory/memory-changes.core.ts:13, 35-38 (not changed by the branch) | `const ROWS_PER_FOCUS_REPLACEMENT = 4;` / `if (operation.op === 'focus.replace') return ROWS_PER_FOCUS_REPLACEMENT;`. `replaceFocusOperation` (memory-record-operations.service.ts:139-145) now upserts 8 rank rows plus the `focus.updated_on` state row, and `applyChunk` (memory-changes.service.ts:158-170) adds one `memory_event` row: 10 rows written, 4 estimated. Before the branch it was 5 written against 4 estimated, which the 2,500/3,000 headroom absorbed. Failing case: `POST /api/agent/changes` with 300 `focus.replace` operations (the schema allows 500 per call) → `chunkOperations` estimates 1,200 rows and opens one chunk → that transaction writes 3,000 rows plus the batch row, past DSQL's 3,000-row limit, so DSQL refuses the first chunk and the call fails where the contract says the service splits. The one-chunk split and the 10 rows are read from the code; the refusal is inferred from the limit MEMORY-CONTRACT.md:14 documents, not probed, since the local Postgres has no such limit. Introduced: this branch (the rank count moved, the estimate did not). Fix size: one line (`MAXIMUM_FOCUS_ITEMS + 2`) plus the assertion at memory-changes.core.test.ts:75 that pins `4` | FAIL (blocking) |
| A08 | S1.1 | Current focus first, kept in stored order, then candidates it does not hold, compared trimmed and folded | site/src/components/organisms/FocusChoice.tsx:71-76; focus-choice.core.ts:37-39, 50-64 | `buildChoiceList(currentItems, candidates),` / `selectInitialSelection(currentItems.length),` / `...candidates.filter((candidate) => !currentTitles.has(foldTitle(candidate.title))),` / `return foldForSearch(title.trim());` | PASS |
| A09 | S1.2 | « N/3 choisis » (« 1/3 choisi » for one), then « · semaine du <jour mois> » when dated; title unchanged | FocusChoice.tsx:90-110; site/src/i18n/fr.json `focus.choice.progress_one`, `focus.choice.week` | `"focus.choice.progress_one": "{{count}}/{{recommended}} choisi",` / `" · semaine du {{day}}"` / `{t('focus.choice.title')}` | PASS |
| A10 | S1.3 | Tap keeps and ranks, tap releases and ranks move up, eight kept blocks a ninth | focus-choice.core.ts:22-26 | `if (selection.includes(index)) return selection.filter((kept) => kept !== index);` / `if (selection.length >= MAXIMUM_FOCUS_ITEMS) return [...selection];` | PASS |
| A11 | S1.4 | Validate disabled at 0, enabled from 1; PUT kept items in rank order with why, horizon, topic; opens « Jour » | FocusChoice.tsx:170-176; focus-choice.core.ts:33-35, 100-117 | `disabled={!canValidateSelection(selection) \|\| replaceFocus.isPending}` / `return selection.length > 0;` / `{ onSuccess: () => void navigate(TODAY_PATH) }` | PASS |
| A12 | S2.1 | Text field « Ton propre sujet » and button « Ajouter » on one line | FocusChoice.tsx:130-154; fr.json | `className="flex items-center gap-2 mt-3 shrink-0"` / `placeholder={t('focus.choice.own-placeholder')}` / `"focus.choice.own-add": "Ajouter",` | PASS |
| A13 | S2.2 | « Ajouter » disabled when empty, spaces, folded duplicate, or breaking the title rule | FocusChoice.tsx:150; focus-choice.core.ts:66-74 | `disabled={readOwnTitle(list, title) === null}` / `const title = focusTitleSchema.safeParse(typedTitle);` / `list.some((candidate) => foldTitle(candidate.title) === folded) ? null : title.data` | PASS |
| A14 | S2.3 | « Ajouter » or Enter appends the trimmed title, bare, kept at the next rank, field emptied; at eight kept, appended free | FocusChoice.tsx:78-87, 130-134; focus-choice.core.ts:76-83 | `const added = addOwnCandidate(list, selection, ownTitle);` … `formApi.reset();` / `const appended = [...list, { title, why: null, horizon: null, topic: null }];` / `selection: toggleCandidate(selection, list.length)` | PASS |
| A15 | S2.4 | No candidate and no focus → « Talos n'a pas encore proposé… », and the add row and validate still show | FocusChoice.tsx:111-113, 130, 166 | `{list.length === 0 ? (` `<p …>{t('focus.choice.empty')}</p>` `) : null}` then the `<form>` and `<Button>` outside that branch | PASS |
| A16 | S3.1 | 4–8 kept: count in alert colour and bold; danger notice between the add row and the button; validation enabled | FocusChoice.tsx:100, 156-165 | `<span className={isOverloaded ? 'text-danger font-semibold' : undefined}>` / `<Notice tone="danger">` `{t('focus.choice.overloaded', { count: selection.length, …` | PASS |
| A17 | S3.2 | ≤ 3 kept: muted count, no notice, removed at once on release | FocusChoice.tsx:89, 156 | `const isOverloaded = isFocusOverloaded(selection.length);` / `{isOverloaded ? (` … `) : null}` | PASS |
| A18 | S4.1 | « Jour » lists every focus item, eight at most, in rank order, with weather | site/.../focus-topic.core.ts:39-50 | `.filter(hasTitle)` `.slice(0, MAXIMUM_FOCUS_ITEMS)` | PASS |
| A19 | S4.2 | ≥ 4 items: « N sujets, 3 conseillés » in alert colour under the list, inside the card | WeekFocus.tsx:25, 57-64 | `const isOverloaded = isFocusOverloaded(matchedItems.length);` / `<p className="m-0 px-3 py-2 border-t border-line text-caption font-semibold text-danger">` inside `<Card padding="none">` | PASS |
| A20 | S4.3 | « Focus de la semaine » label opens `/focus` | WeekFocus.tsx:30-36 (unchanged) | `<Link to={FOCUS_PATH}` | PASS |
| A21 | S5.1, S5.2 | 375 × 812 layout: list scrolls alone, field shrinks so « Ajouter » stays whole | FocusChoice.tsx:114, 144 | `min-h-0 flex-1 … overflow-y-auto overscroll-contain` / `className="min-w-0 flex-1"`. Measured outcome routed to /visual-validation | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 15 changed `.ts`/`.tsx` files | exit 0, no output | PASS |
| B02 | Types compile | `pnpm --filter @borso-app/talos run typecheck` | exit 0 | PASS |
| B03 | knip (asked by the brief) | `pnpm run knip --workspace apps/talos` | exit 0; one configuration hint on `cdk/bin/cdk.ts`, not from this branch | PASS |
| B04 | No abbreviations / 1-letter locals; names state the result | read changed sources in full | `buildChoiceList`, `selectInitialSelection`, `readOwnTitle`, `addOwnCandidate`, `canValidateSelection`, `isFocusOverloaded`, `ownItemForm`, `isOverloaded`; none found | PASS |
| B05 | Magic numbers and strings named | read changed sources | limits read `RECOMMENDED_FOCUS_ITEMS`/`MAXIMUM_FOCUS_ITEMS`; i18n strings take `recommended` as a parameter; literals 8/9 appear only in tests | PASS |
| B06 | Type assertions only `as const`/`as unknown`, no `any` | `grep -nP '\bany\b'` and `grep -nE ' as [A-Za-z{]'` on changed sources | no `any`; only pre-existing `as const` at memory-changes.schema.ts:34-41 | PASS |
| B07 | `noUncheckedIndexedAccess` honoured | read every index access | memory-plans.core.ts:200 `operation.items[rank - 1]` then `focusItem?.title ?? ''`; focus-choice.core.ts:106-107 `candidates[index]` then `=== undefined`; WeekFocus.tsx:26 result compared to `undefined` at :73 | PASS |
| B08 | `useEffect` is a smell | `grep -nE '\buseEffect\('` on changed sources | none found | PASS |
| B09 | Standards checklist: "a limit or a rule written in a site does not restate one the API enforces under another name" (02) | read in full | the site reads `MAXIMUM_FOCUS_ITEMS` (focus-choice.core.ts:24), `focusTitleSchema` (:70) and `isFocusOverloaded` from `@domain/focus.core`; the API's private `MAXIMUM_FOCUS_ITEMS = 3` and `FOCUS_SLOT_COUNT = 3` copies were deleted in favour of the domain import | PASS |
| B10 | Standards checklist: "a form goes through `useForm` rather than a chain of `useState`" (06) | read in full | FocusChoice.tsx:78 `const ownItemForm = useForm({ defaultValues: { title: '' }, …` | PASS |
| B11 | Standards checklist: "a definition in a `VOCABULARY.md` and a rule in an `INVARIANTS.md` are still true" (01) | read both diffs against code | VOCABULARY.md:11 "three recommended and eight at most" matches focus.core.ts:3-4; INVARIANTS.md:9 "eight items at most; three are recommended, and the PWA flags a fourth" matches focus.core.ts:25 and FocusChoice.tsx:89 | PASS |
| B12 | Standards checklist: "each test named under a rule asserts that rule" (01) | read focus.controller.test.ts:35-49 | `body: { items: Array.from({ length: 9 }, () => acme) }` … `expect(response.status).toBe(400);` `expect(await response.json()).toEqual({ error: 'Requête invalide.' });` and the stored focus unchanged | PASS |
| B13 | Standards checklist: verb table (`build…`, `select…` return what the verb says) (01) | read in full | `buildChoiceList` assembles a new list; `selectInitialSelection` returns the indices the rule keeps; `buildFocusItems` unchanged | PASS |
| B14 | Standards checklist: "no new page subtitle, field hint or button label explains the interface" (05) | read in full | new visible strings « Ton propre sujet », « Ajouter », « N sujets : au-delà de 3, ta semaine se disperse. », « N sujets, 3 conseillés » are each named by the spec (S2.1, S3.1, S4.2) | PASS |
| B15 | Standards checklist: size in flow on `svh`, never `dvh` (08) | grep `dvh` in changed sources | none; FocusChoice.tsx root keeps `h-[calc(100svh-…)]` | PASS |
| B16 | Standards checklist: more than two visual variants through `cva` or a record (08) | read in full | FocusChoice.tsx:100 two states only (`'text-danger font-semibold'` or `undefined`) | PASS |
| B17 | Standards checklist: i18n key path names screen and element (09) | read fr.json diff | `focus.choice.own-placeholder`, `focus.choice.own-add`, `focus.choice.overloaded`, `focus.choice.week`, `today.focus.overloaded` | PASS |
| B18 | Standards checklist: test name states behaviour and condition (10) | read changed test titles | e.g. `'refuses a ninth item with a French message, and keeps the stored focus'`, `'says nothing on « Jour » about a focus of three items'` | PASS |
| B19 | Standards checklist: multi-table write in one service-owned transaction (04, 11) | read the focus.replace path | rank upserts, state upsert and event insert run in `runInMemoryTransaction` (memory-changes.service.ts:221-222), unchanged | PASS |
| B20 | Standards checklist: `.core.ts` vs `.utils.ts` choice (02) | read in full | new helpers sit in `focus-choice.core.ts` and `domain/focus.core.ts`, domain rules of the focus | PASS |
| B21 | Standards checklist: a comment documents what code cannot say (01) | read in full | no comment added | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/talos | `pnpm --filter @borso-app/talos exec vitest run --project core --changed a73d0b11646dd1d6eb03a4888bbb5a8d11cbf08d --coverage --reporter=verbose` | 0. 34 files, 305 tests, coverage 100% branches/functions/lines on gated files. Feature files run: `domain/focus.core.test.ts`, `api/src/focus/focus.schema.test.ts`, `api/src/memory/memory-changes.schema.test.ts`, `api/src/memory/memory-plans.core.test.ts`, `site/src/App.focus.test.tsx`, `site/src/components/organisms/focus-choice.core.test.ts`, `focus-topic.core.test.ts` | PASS |
| C02 | @borso-app/talos | `pnpm --filter @borso-app/talos run test:e2e --changed a73d0b11646dd1d6eb03a4888bbb5a8d11cbf08d --reporter=verbose` | 0. 32 files, 281 tests, including `api/src/focus/focus.controller.test.ts` and `api/src/agent/agent.controller.test.ts` | PASS |
| C03 | @borso-app/talos | `scripts/mutate-changed.sh a73d0b11646dd1d6eb03a4888bbb5a8d11cbf08d apps/talos` | 0. 308 mutants, 308 killed, 0 survived (memory-plans.core.ts, domain/focus.core.ts, focus-choice.core.ts, focus-topic.core.ts) | PASS |
| C04 | @borso-app/talos | every `*.utils.ts` has a sibling `*.utils.test.ts` | loop over `find apps/talos -name '*.utils.ts'` printed no missing test | PASS |
| C05 | lockfile | `pnpm-lock.yaml` and the catalog are not in the diff | no full core run needed | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Data shape: 3 recommended, `isFocusOverloaded` true past three | `describe('isFocusOverloaded')` › `'flags a focus past the three recommended items'` at apps/talos/domain/focus.core.test.ts:46; `expect(isFocusOverloaded(3)).toBe(false);` `expect(isFocusOverloaded(4)).toBe(true);` | PASS |
| D02 | Data shape: `focusItemsSchema` 8 accepted, 9 refused | `'accepts eight items and refuses a ninth'` at domain/focus.core.test.ts:39; `expect(focusItemsSchema.safeParse(Array.from({ length: 9 }, () => acme)).success).toBe(false);` | PASS |
| D03 | Data shape: title rule (trim, 1–300, one line, no `\|`, no `**`) | `it.each([...])('refuses %s')` at domain/focus.core.test.ts:12-22 (`'  '`, `'a **b**'`, `'a \| b'`, `'a'.repeat(301)`) with `expect(focusItemSchema.safeParse(candidate).success).toBe(false);`, and `'accepts a text exactly as long as allowed'` at :33 | PASS |
| D04 | Data shape: `PUT /api/focus` ninth refused with the French message | `'refuses a ninth item with a French message, and keeps the stored focus'` at api/src/focus/focus.controller.test.ts:35; `expect(await response.json()).toEqual({ error: 'Requête invalide.' });` | PASS |
| D05 | Data shape: `focus.replace` 8 accepted, 9 refused | `'keeps the focus to eight items at most'` at api/src/memory/memory-changes.schema.test.ts:78; `items: Array.from({ length: 9 }, () => focusItem),` … `.toBe(false);` | PASS |
| D06 | Data shape: eight ranks written, empty ranks blank | `'stores the topic of an item and blanks every other rank up to eight'` at api/src/agent/agent.controller.test.ts:645, `...Array.from({ length: MAXIMUM_FOCUS_ITEMS - 1 }, …({ rank: index + 2, title: '', topic: null }))`; `'fills the eight ranks…'` at memory-plans.core.test.ts:388 | PASS |
| D07 | Data shape: `GET /api/focus` hides an empty rank | `'reads and replaces the stored focus'` at focus.controller.test.ts:15; after a two-item PUT writes eight ranks, `expect(focus.items).toEqual([{ title: 'Rappeler Alice Martin' }, { title: 'Devis Acme' }]);` (:28) | PASS |
| D08 | S1.1 current focus listed first, kept, in stored order | `'starts from the current focus, kept, …'` at site/src/App.focus.test.tsx:201; `expect(getCard(mounted, 'Voir Mamie').getAttribute('aria-pressed')).toBe('true');` and the write `[{ title: 'Relancer Acme', … }, { title: 'Voir Mamie' }]` (:220-222); `selectInitialSelection` at focus-choice.core.test.ts:65 `toEqual([0, 1])` | PASS |
| D09 | S1.1 then the candidates not held, in their order | `'lists the current focus first, then the candidates it does not already hold'` at focus-choice.core.test.ts:56; `).toEqual([{ title: 'relancer acme ', … }, ATLAS]);` | PASS |
| D10 | S1.1 duplicate by trim and case is listed once | same test, focus `'relancer acme '` against candidate `'Relancer Acme'` drops ACME (:58-59); App.focus.test.tsx:215 `expect(acmeCards).toHaveLength(1);` | PASS |
| D11 | S1.1 duplicate by accents is listed once | (none found). Every dedupe fixture differs by case or spaces only. Failing case no test catches: replacing `foldForSearch` with `toLowerCase` in `foldTitle` (focus-choice.core.ts:38) → focus « Préparer l'été » and candidate « preparer l'ete » both listed, and every test still passes | FAIL (non-blocking) |
| D12 | S1.2 « N/3 choisis » | App.focus.test.tsx:123 `toContain('0/3 choisis · semaine du 7 déc.')`, :130 `toContain('4/3 choisis')`, :137 `toContain('3/3 choisis')` | PASS |
| D13 | S1.2 « 1/3 choisi » for one | App.focus.test.tsx:195 `expect(mounted.container.textContent).toContain('1/3 choisi');` holds for « 1/3 choisis » too, so it would not fail if the singular were lost. Failing case no test catches: deleting `focus.choice.progress_one` from fr.json → screen shows « 1/3 choisis », test passes | FAIL (non-blocking) |
| D14 | S1.2 « · semaine du <jour mois> » only with a date | App.focus.test.tsx:123 `'0/3 choisis · semaine du 7 déc.'`; :186 `not.toContain('semaine du')` with `generatedAt: null` | PASS |
| D15 | S1.2 title stays « Garde trois sujets » | `'links the « Focus de la semaine » label…'` at App.focus.test.tsx:249; `await flushUntil(() => mounted.container.textContent.includes('Garde trois sujets'));` | PASS |
| D16 | S1.3 tap keeps and ranks; release moves the next up | App.focus.test.tsx:119; `fireEvent.click(getCard(mounted, 'Ranger les photos'));` then `expect(getCard(mounted, 'Reprendre le sport').textContent).toContain('3');` (:134-135); focus-choice.core.test.ts:30 `expect(toggleCandidate(three, 4)).toEqual([0, 2]);` | PASS |
| D17 | S1.3 with eight kept, a free tap does nothing | `'keeps eight at most'` at focus-choice.core.test.ts:33; `expect(toggleCandidate(eight, 8)).toEqual(eight);` | PASS |
| D18 | S1.4 validate disabled at 0, enabled from 1 | App.focus.test.tsx:124 and :187 `expect(getValidate(mounted).disabled).toBe(true);`; with one kept, :196-198 clicks it and `expect(server.writes).toEqual([{ items: [{ title: 'Préparer Noël' }] }]);` | PASS |
| D19 | S1.4 PUT in rank order with why, horizon, topic, then « Jour » | App.focus.test.tsx:145-160; `await flushUntil(() => window.location.pathname === '/');` and `expect(server.writes).toEqual([{ items: [{ title: 'Relancer Acme', horizon: '2026-12-12' }, { title: 'Livrer la revue Atlas', why: …, topic: ATLAS_PAGE }, …] }]);` | PASS |
| D20 | S2.2 empty or spaces-only title refused | `'trims a valid title, and refuses an empty one, a duplicate or a forbidden character'` at focus-choice.core.test.ts:71; `expect(readOwnTitle([ATLAS], '   ')).toBeNull();` (:73) | PASS |
| D21 | S2.2 folded duplicate refused | same test; `expect(readOwnTitle([ATLAS], 'livrer la REVUE atlas')).toBeNull();` (:74); App.focus.test.tsx:216-217 adds `'voir mamie'` and the count stays `'2/3 choisis'` | PASS |
| D22 | S2.2 title rule refused (`\|`, `**`, > 300) | focus-choice.core.test.ts:76-77 `readOwnTitle([ATLAS], 'a \| b')` and `'**gras**'` `.toBeNull()`; > 300 is **structural:** `readOwnTitle` parses with `focusTitleSchema` (focus-choice.core.ts:70), whose 301-character refusal is asserted at domain/focus.core.test.ts:19 | PASS |
| D23 | S2.2 the « Ajouter » button is disabled in those cases | (none found). No test reads the button's `disabled`. Failing case no test catches: deleting `disabled={readOwnTitle(list, title) === null}` (FocusChoice.tsx:150) → « Ajouter » enabled on an empty field, a tap does nothing, every test passes (the `onSubmit` guard at :81 still refuses) | FAIL (non-blocking) |
| D24 | S2.3 add appends the trimmed title, bare, kept at the next rank, field emptied (Enter or tap) | `'says so without candidates, and lets Hugo write his own focus'` at App.focus.test.tsx:181; `addOwnFocus(mounted, '  Préparer Noël ')`, `expect(getCard(mounted, 'Préparer Noël').getAttribute('aria-pressed')).toBe('true');`, field `.toBe('')` (:191-194), write `[{ title: 'Préparer Noël' }]` (:198); `addOwnCandidate` at focus-choice.core.test.ts:82 `selection: [1, 2]`. Enter and tap are **structural:** both submit the `<form>` (FocusChoice.tsx:130-134, `type="submit"` at :150), which the test fires at App.focus.test.tsx:87 | PASS |
| D25 | S2.3 with eight already kept, the own item is appended and left free | (none found). `addOwnCandidate` is tested with one kept (`[1]`) only. Failing case no test catches: `addOwnCandidate` returning `[...selection, list.length]` → nine kept, `PUT /api/focus` answers 400, every test passes | FAIL (non-blocking) |
| D26 | S2.4 no candidate and no focus: empty message, add and validate still work | App.focus.test.tsx:181-198; `openFocus(server, "Talos n'a pas encore proposé de focus cette semaine")` then the write `[{ title: 'Préparer Noël' }]` | PASS |
| D27 | S3.1 notice « N sujets : au-delà de 3, ta semaine se disperse. » at four | App.focus.test.tsx:131-133; `toContain('4 sujets : au-delà de 3, ta semaine se disperse.')` | PASS |
| D28 | S3.1 validation stays enabled past three | `'needs one kept candidate, however many'` at focus-choice.core.test.ts:48; `expect(canValidateSelection([0, 1, 2, 3])).toBe(true);` | PASS |
| D29 | S3.2 no notice at three or fewer; releasing the fourth removes it | App.focus.test.tsx:134-136; `expect(mounted.container.textContent).not.toContain('ta semaine se disperse');` | PASS |
| D30 | S4.1 « Jour » lists up to eight items in rank order | `'drops items without a title, then keeps eight at most, in rank order'` at focus-topic.core.test.ts:37; `).toStrictEqual(['Un', 'Deux', 'Trois', 'Quatre', 'Cinq', 'Six', 'Sept', 'Huit']);` | PASS |
| D31 | S4.2 « N sujets, 3 conseillés » with four or more | `'flags on « Jour » a focus past three items'` at App.focus.test.tsx:225; `toContain('4 sujets, 3 conseillés')` | PASS |
| D32 | S4.2 absent with three or fewer | `'says nothing on « Jour » about a focus of three items'` at App.focus.test.tsx:237; `not.toContain('conseillés')` | PASS |
| D33 | S4.3 label opens `/focus` | App.focus.test.tsx:249; `expect(window.location.pathname).toBe('/focus');` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `replaceFocusOperation` → `upsertFocusItem` × 8 and `upsertState` (memory-record-operations.service.ts:139-145), ranks from `planFocusSlots` (memory-plans.core.ts:198) | Check-then-write | No decision is computed from rows read earlier: the ninth-item refusal is request validation (`.max(MAXIMUM_FOCUS_ITEMS)`), and every rank is an upsert on the `rank` primary key, last writer wins, which the spec allows. Two concurrent PUTs both write all eight ranks in one transaction (memory-changes.service.ts:221-222), so neither leaves a mix | PASS |
| E02 | Same transaction, row count | Transaction size | see A07: 10 rows written per `focus.replace` against an estimate of 4 | covered by A07 |
| E03 | Per-process state | `grep -nE '^(let\|const) [a-zA-Z]+ = new (Map\|Set)\|^let '` on changed api files | none found; the only new module-level value is `const FOCUS_RANKS = Array.from(…)` (memory-plans.core.ts:23), a constant | PASS |
| E04 | Concurrent proof | Rule held by a key needs a concurrent e2e | no rule here is held by a key against competing requests; no concurrent test is required | PASS |

## Blocking findings

- A07: `ROWS_PER_FOCUS_REPLACEMENT = 4` (memory-changes.core.ts:13) still estimates three ranks, while `focus.replace` now writes 10 rows, so a call of 300 `focus.replace` operations lands in one chunk of more than 3,000 rows and DSQL refuses it.

## Non-blocking findings

- D11: no test makes the S1.1 dedupe differ by accents only.
- D13: `toContain('1/3 choisi')` also matches « 1/3 choisis », so the singular is not asserted.
- D23: no test asserts « Ajouter » is disabled; only the submit guard is exercised.
- D25: no test adds an own item with eight already kept.

## Notes

- CONTRAT.md:423 still opens « Aujourd'hui » with "nothing scrolls at 375 by 812", and the spec's *Open question* measures that every overloaded focus makes « Jour » scroll. Is that sentence meant to stay while the operator decides?
- `FocusChoice` now waits for `GET /api/focus` as well as the candidates, so a failing focus read hides the candidates behind `QueryState` (FocusChoice.tsx:36-46). The spec does not say what the screen shows then. Is a retry-only screen the intended behaviour?
- The validator worktree started at `a73d0b116`, equal to `base_ref`. I checked out the branch tip `5af759311` detached before reviewing. `scripts/kaizen.sh log` then refused ("this checkout is on no branch"), so this friction line is here rather than in the kaizen log.
- The branch already carries two earlier validation reports (`technical-validation-2026-12-13-1637.md`, `-1638.md`) under the same folder. This report does not read them, since round 1 has no previous report.

## Verdict: FAIL
