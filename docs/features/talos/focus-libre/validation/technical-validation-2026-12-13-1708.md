# Technical validation — Hugo sets his own weekly focus, up to eight items, with three recommended

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (passed as `none`, so no plan row)
- Branch: claude/talos-focus-libre (reviewed as a detached checkout of its tip)
- Base: a73d0b11646dd1d6eb03a4888bbb5a8d11cbf08d
- Run at: 2026-12-13T17:14:56Z
- Round: 2
- Reviewed: 454c5826f0ace37ce789d56226b937026735dfab
- Touched workspaces: @borso-app/talos

Round 2 reads `git diff 5af759311e5a52990435f3e78dfbe73e3188dd96..HEAD`: commits `592b5dbbe` (kaizen log) and `454c5826f` (the fix). The fix re-checks the one round-1 blocking finding (A07). No commit message dismisses a round-1 finding, so no dismissal row. The four round-1 non-blocking findings were all fixed by new tests, read but given no row: D11 (focus-choice.core.test.ts:62, accents only), D13 (App.focus.test.tsx:211 `not.toContain('1/3 choisis')`), D23 (App.focus.test.tsx:200-202 and :233 read « Ajouter » `disabled`), D25 (focus-choice.core.test.ts:96, eight kept).

The fix commit carries new scope the spec does not name. It makes `/focus` show the screen when one of its two reads fails, with a retry notice, and it disables validation while the current focus is unknown. It also adds `break-words` to the candidate card title, answering row 32 of the visual report. FocusChoice.tsx was read in round 1, but these lines were not, so categories A and D are walked for them below. The spec has no bullet for a failed read, so those rows take their claims from the commit message and are judged against S1.3 and S2.3, which they can break. 1 use case routed to /visual-validation; out of scope for this report (the S5.1 wrap of a long unbroken own title).

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | S5.1 (visual row 32) | A long unbroken own title wraps inside its card at 375 px | apps/talos/site/src/components/molecules/FocusCandidateCard.tsx:48-50 | `<span className="block text-body-sm font-semibold text-ink break-words">{title}</span>` inside `<span className="min-w-0 flex-1">`. Measured outcome routed to /visual-validation | PASS |
| A02 | Commit message (not in spec) | Validation stays disabled while the current focus is unknown, so it cannot be overwritten unseen | apps/talos/site/src/components/organisms/FocusChoice.tsx:51, 185-187 | `isCurrentFocusUnknown={focus.data === undefined}` / `isCurrentFocusUnknown \|\| !canValidateSelection(selection) \|\| replaceFocus.isPending` | PASS |
| A03 | Commit message (not in spec) | A failed read no longer hides the whole screen; a retry notice shows above the list, and the empty message is hidden while a read failed | FocusChoice.tsx:36-44, 121-128 | `if (focus.isPending \|\| candidates.isPending) {` / `{onRetry === null ? null : (` `<QueryState isPending={false} onRetry={onRetry} />` / `{list.length === 0 && onRetry === null ? (` | PASS |
| A04 | S1.3, S2.3 against the new failure handling | A kept item stays kept until Hugo taps it again (S1.3), and an own title stays in the list once added (S2.3) | FocusChoice.tsx:44-47 | `const failedQueries = [focus, candidates].filter((query) => query.isError);` / `key={failedQueries.length}`. When the count of failed queries changes, `FocusChoiceForm` remounts and its selection and own items are rebuilt from scratch. Failing case 1, probed: open `/focus` with four candidates and no focus, tap « Livrer la revue Atlas » and « Relancer Acme » (screen shows « 2/3 choisis »), then `GET /api/focus/candidates` answers 500 on a background refetch (`client.refetchQueries()`, which TanStack's default `refetchOnWindowFocus` triggers once the data is past `staleTime` 30 s, query-client.setup.ts:14) → the screen shows « 0/3 choisis » and the retry notice. Both picks are released without a tap. Round 1's code kept the form mounted here, since `data` survives a failed refetch. Failing case 2, probed: candidates answer 500 on open with focus « Voir Mamie », Hugo adds « Préparer Noël » (« 2/3 choisis »), candidates recover, he taps « Réessayer » → the list loads and « Préparer Noël » is gone, screen shows « 1/3 choisi ». Both probes were temporary copies of App.focus.test.tsx, deleted after the run. Introduced: this branch (`454c5826f`). Fix size: one file (drop the `key`, and seed the selection with the current focus when `currentItems` arrives instead of by remount) | FAIL (blocking) |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A07 (E02): `focus.replace` estimated at 4 rows while it writes 10 | `454c5826f` apps/talos/api/src/memory/memory-changes.core.ts:14 `const ROWS_PER_FOCUS_REPLACEMENT = MAXIMUM_FOCUS_ITEMS + ROWS_PER_SIMPLE_OPERATION;` = 8 + 2 = 10, which matches the 8 rank upserts, the `focus.updated_on` state row and the `memory_event` row counted in round 1. Test memory-changes.core.test.ts:75 `toBe(10)`, and :79 `'splits a call whose focus replacements write more rows than one transaction holds'` asserts 300 replacements split into `{ from: 0, to: 249 }, { from: 250, to: 299 }`, 2,500 estimated rows each at most. Mutation run kills every mutant of the file | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 6 changed `.ts`/`.tsx` files | exit 0, no output | PASS |
| B02 | Types compile | `pnpm --filter @borso-app/talos run typecheck` | exit 0 | PASS |
| B03 | knip (asked by the brief) | `pnpm run knip --workspace apps/talos` | exit 0; the same configuration hint on `cdk/bin/cdk.ts` as round 1, not from this branch | PASS |
| B04 | No abbreviations / 1-letter locals; names state the result | read the diff | `failedQueries`, `isCurrentFocusUnknown`, `typeOwnFocus`, `getButton`, `focusReplacements`; none found | PASS |
| B05 | Magic numbers and strings named | read the diff | the row estimate now derives from `MAXIMUM_FOCUS_ITEMS`; `300`, `250` appear only in the test | PASS |
| B06 | Type assertions only `as const`/`as unknown`, no `any` | `grep -nP '\bany\b'` and `grep -nE ' as [A-Za-z{]'` on changed files | `any` only in test titles (memory-changes.core.test.ts:246, focus-choice.core.test.ts:89, pre-existing); only `as const` at memory-changes.core.test.ts:24 and memory-changes.core.ts:188, pre-existing | PASS |
| B07 | `noUncheckedIndexedAccess` honoured | read the diff | no new index access; `focus.data?.items ?? []`, `candidates.data?.generatedAt ?? null` (FocusChoice.tsx:48-50) | PASS |
| B08 | `useEffect` is a smell | `grep -nE '\buseEffect\('` on changed files | none found | PASS |
| B09 | Standards checklist (02): "a limit or a rule written in a site does not restate one the API enforces under another name" | read memory-changes.core.ts diff | the API estimate now imports `MAXIMUM_FOCUS_ITEMS` from `@domain/focus.core` instead of a private `4` | PASS |
| B10 | Standards checklist (01): a comment documents what code cannot say | read the diff | `key={failedQueries.length}` (FocusChoice.tsx:47) carries no comment, and nothing says the remount is what seeds the selection once the focus loads. Introduced: this branch; Fix size: one line. Superseded by A04, which removes the line | FAIL (non-blocking) |
| B11 | Standards checklist (10): test name states behaviour and condition | read the new test titles | `'keeps the current focus and the own field when the candidates fail, and loads them on retry'` (App.focus.test.tsx:243), `'offers the candidates but refuses to validate while the current focus fails to load'` (:263) | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/talos | `pnpm --filter @borso-app/talos exec vitest run --project core --changed 5af759311e5a52990435f3e78dfbe73e3188dd96 --coverage --reporter=verbose` | 0. 9 files, 159 tests, coverage 100% on every line. Feature files run: `api/src/memory/memory-changes.core.test.ts`, `site/src/App.focus.test.tsx`, `site/src/components/organisms/focus-choice.core.test.ts` | PASS |
| C02 | @borso-app/talos | `pnpm --filter @borso-app/talos run test:e2e --changed 5af759311e5a52990435f3e78dfbe73e3188dd96 --reporter=verbose` (the diff touches `api/`) | 0. 32 files, 281 tests, including `api/src/agent/agent.controller.test.ts` and `api/src/focus/focus.controller.test.ts` | PASS |
| C03 | @borso-app/talos | `scripts/mutate-changed.sh 5af759311e5a52990435f3e78dfbe73e3188dd96 apps/talos` | 0. 298 mutants, 298 killed, 0 survived (memory-changes.core.ts 210, focus-choice.core.ts 88) | PASS |
| C04 | @borso-app/talos | every `*.utils.ts` has a sibling test | no `*.utils.ts` in the round-2 diff; round 1's C04 holds | PASS |
| C05 | lockfile | `pnpm-lock.yaml` and the catalog are not in the round-2 diff | no full core run needed | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | A `focus.replace` batch too large for one transaction is split (MEMORY-CONTRACT.md:14, behind data shape 5) | `'splits a call whose focus replacements write more rows than one transaction holds'` at apps/talos/api/src/memory/memory-changes.core.test.ts:79; `expect(chunkOperations(focusReplacements)).toEqual([{ from: 0, to: 249 }, { from: 250, to: 299 }]);` | PASS |
| D02 | Validation disabled while the current focus is unknown (commit message) | `'offers the candidates but refuses to validate while the current focus fails to load'` at App.focus.test.tsx:263; `expect(getValidate(mounted).disabled).toBe(true);` after a kept tap, then `.toBe(false)` after the retry | PASS |
| D03 | The current focus and the own field stay usable when the candidates fail (commit message) | `'keeps the current focus and the own field when the candidates fail, and loads them on retry'` at App.focus.test.tsx:243; `expect(getCard(mounted, 'Voir Mamie').getAttribute('aria-pressed')).toBe('true');` and `expect(mounted.container.querySelector('input[aria-label="Ton propre sujet"]')).not.toBeNull();` | PASS |
| D04 | S1.3 / S2.3 kept items and own titles survive a failed or retried read | (none found). Neither new test taps or adds anything before the read state changes and then reads it back: D02 taps Atlas and never checks it after the retry, D03 adds nothing. Both failing cases of A04 pass every test | FAIL (blocking) |
| D05 | S5.1 long unbroken own title wraps at 375 px | routed to /visual-validation | routed to /visual-validation |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Round-2 write paths | `git diff 5af759311..HEAD -- '*.service.ts' '*.repository.ts' '*.controller.ts'` | empty: no write path changed. The only API change is the row estimate (R01), which now keeps each `focus.replace` chunk inside the transaction limit | PASS |
| E02 | Per-process state | `grep -nE '^(let\|const) [a-zA-Z]+ = new (Map\|Set)\|^let '` on memory-changes.core.ts | none found; `ROWS_PER_FOCUS_REPLACEMENT` is a constant | PASS |

## Blocking findings

- A04 — `key={failedQueries.length}` (FocusChoice.tsx:47) remounts the form whenever a read starts or stops failing, so a failed background refetch releases every kept item and a successful retry drops the own titles Hugo added.
- D04 — no test keeps or adds an item before a read fails or recovers and then reads it back.

## Non-blocking findings

- B10 — the remount through `key` is uncommented; removed by the A04 fix.

## Notes

- The spec names no behaviour for a failed read on `/focus`. The fix commit decides one (screen kept, retry notice, validation off while the focus is unknown). Should the spec gain a bullet for it, so a validator can check it against the spec rather than the commit message?
- In the pending branch, `<QueryState isPending onRetry={() => undefined} />` (FocusChoice.tsx:40) passes a callback QueryState never calls while pending. Would an `isPending`-only spinner read clearer?
- The visual report (`visual-validation-2026-12-13-1642.md`) ended FAIL on row 32. The `break-words` fix needs a visual re-check, which the routed D05 row leaves to /visual-validation.
- The validator worktree started at `a73d0b116`, equal to `base_ref`, again in round 2. I checked out `454c5826f` detached. `scripts/kaizen.sh log` refused ("this checkout is on no branch. Branch first. Nothing logged."), so this friction line is here.
- Probe files `site/src/App.focusprobe.test.tsx` were created and deleted in the worktree; no tracked file was modified.

## Verdict: FAIL
