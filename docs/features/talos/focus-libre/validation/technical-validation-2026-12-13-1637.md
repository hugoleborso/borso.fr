# Technical validation — Hugo sets his own weekly focus, up to eight items, with three recommended

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (the spec's *Data shape*, *Behaviour* and *Out of scope* sections are the contract; files taken from the diff)
- Branch: claude/talos-focus-libre
- Base: a73d0b11646dd1d6eb03a4888bbb5a8d11cbf08d
- Run at: 2026-12-13T16:37:48Z
- Round: 1
- Reviewed: 20e44f637de7bf7f28c9453b9f341195a5f56d49
- Touched workspaces: @borso-app/talos

This round was run by the PR's validation subagent following `.claude/agents/technical-validator.md`, not by a separately dispatched `technical-validator` agent: the subagent had no Agent tool. The isolation the skill asks for was therefore not met. Rows S1.2 to S5 that only a browser can show (colour, layout at 375 px, scrolling) are routed to `/visual-validation`: 9 use cases routed to /visual-validation; out of scope for this report.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Data shape | Two constants, 3 and 8 | apps/talos/domain/focus.core.ts:3-4 | `export const RECOMMENDED_FOCUS_ITEMS = 3;` `export const MAXIMUM_FOCUS_ITEMS = 8;` | PASS |
| A02 | Data shape | `focusTitleSchema` exported and used by the item schema | apps/talos/domain/focus.core.ts:16-19 | `export const focusTitleSchema = focusTextSchema.refine(...)` / `title: focusTitleSchema,` | PASS |
| A03 | Data shape | `isFocusOverloaded(count)` is `count > 3` | apps/talos/domain/focus.core.ts:27-29 | `return itemCount > RECOMMENDED_FOCUS_ITEMS;` | PASS |
| A04 | Data shape | `focus.replace` accepts 8 items at most | apps/talos/api/src/memory/memory-changes.schema.ts:2 | `import { MAXIMUM_FOCUS_ITEMS } from '@domain/focus.core';` (local `= 3` removed) | PASS |
| A05 | Data shape | eight ranks written every time, empty ones blank | apps/talos/api/src/memory/memory-plans.core.ts:23 | `const FOCUS_RANKS = Array.from({ length: MAXIMUM_FOCUS_ITEMS }, ...)` | PASS |
| A06 | Data shape | no migration needed | apps/talos/api/src/memory/memory-write.repository.ts:169-172 | `.insert(memoryFocusItemTable).values(values).onConflictDoUpdate({ target: memoryFocusItemTable.rank, ... })`; `rank integer PRIMARY KEY` in 0001_memory_tables.sql:109 | PASS |
| A07 | S1.1 | current focus first, then candidates it lacks, folded | apps/talos/site/src/components/organisms/focus-choice.core.ts:51-61 | `...candidates.filter((candidate) => !currentTitles.has(foldTitle(candidate.title)))` | PASS |
| A08 | S1.1 | current focus kept in order | apps/talos/site/src/components/organisms/focus-choice.core.ts:63-65 | `Array.from({ length: currentItemCount }, (_unused, index) => index)` | PASS |
| A09 | S1.3 | eight kept at most | apps/talos/site/src/components/organisms/focus-choice.core.ts:23-26 | `if (selection.length >= MAXIMUM_FOCUS_ITEMS) return [...selection];` | PASS |
| A10 | S1.4 | validate from one kept | apps/talos/site/src/components/organisms/focus-choice.core.ts:33-35 | `return selection.length > 0;` | PASS |
| A11 | S2.2 | add refused when empty, duplicate or breaking the rule | apps/talos/site/src/components/organisms/focus-choice.core.ts:67-75 | `focusTitleSchema.safeParse(typedTitle)` then `list.some((candidate) => foldTitle(candidate.title) === folded) ? null : title.data` | PASS |
| A12 | S2.3 | appended bare, kept at the next rank, left free at eight | apps/talos/site/src/components/organisms/focus-choice.core.ts:77-84 | `[...list, { title, why: null, horizon: null, topic: null }]`, `selection: toggleCandidate(selection, list.length)` | PASS |
| A13 | S3.1 | count in alert colour, notice past three | apps/talos/site/src/components/organisms/FocusChoice.tsx | `<span className={isOverloaded ? 'text-danger font-semibold' : undefined}>` and `<Notice tone="danger">` | PASS |
| A14 | S4.2 | « N sujets, 3 conseillés » under the « Jour » list past three | apps/talos/site/src/components/organisms/WeekFocus.tsx | `{isOverloaded ? (<p className="... text-danger">{t('today.focus.overloaded', ...)}` | PASS |
| A15 | Data shape | contract documents updated | apps/talos/CONTRAT.md:307, MEMORY-CONTRACT.md:31, 166, 210 | `(8 at most, 3 recommended, ...)`, `rank int (1–8)`, `writes the eight ranks every time` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <changed .ts/.tsx>` | exit 0, no output | PASS |
| B02 | No abbreviations or one-letter locals | read in full | none found | PASS |
| B03 | Magic numbers named | read in full | `3` and `8` named in focus.core.ts; `FOCUS_SLOT_COUNT` removed for the domain constant | PASS |
| B04 | No assertions, no `any` | `grep -nP '\bany\b'`, `grep ' as '` on changed files | none found | PASS |
| B05 | `noUncheckedIndexedAccess` | read in full | `candidates[index]` guarded `if (candidate === undefined) return [];` (focus-choice.core.ts) | PASS |
| B06 | `useEffect` | `grep -nE '\buseEffect\('` | none found | PASS |
| B07 | Standards checklist (06-data-fetching): "a form goes through `useForm` rather than a chain of `useState`" | read FocusChoice.tsx in full | `const [typedTitle, setTypedTitle] = useState('');` with a hand-written `<form onSubmit>`; Introduced: this branch; Fix size: one file | FAIL (non-blocking) |
| B08 | Standards checklist (02-purity): "a limit written in a site does not restate one the API enforces" | read fr.json and FocusChoice.tsx | `"focus.choice.progress_other": "{{count}}/3 choisis"` hardcodes the recommended count while the two new strings interpolate `{{recommended}}`; Introduced: pre-existing, made inconsistent by this branch; Fix size: one file | FAIL (non-blocking) |
| B09 | Standards checklist (05-frontend): "no new subtitle, field hint or button label explains the interface" | read FocusChoice.tsx | the notice « au-delà de 3, ta semaine se disperse » is advice the screen cannot show otherwise, asked for in the PR | PASS |
| B10 | Standards checklist (01-naming): VOCABULARY and INVARIANTS still true; `Held by` asserts its rule | read focus/INVARIANTS.md, VOCABULARY.md, focus.controller.test.ts:35 | "eight items at most" held by « refuses a ninth item with a French message, and keeps the stored focus » | PASS |
| B11 | Standards checklist (09-i18n): key path names screen and element | read fr.json | `today.focus.overloaded`, `focus.choice.own-placeholder`, `focus.choice.own-add`, `focus.choice.overloaded` | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/talos | `pnpm --filter @borso-app/talos exec vitest run --project core --changed a73d0b11646dd1d6eb03a4888bbb5a8d11cbf08d --coverage --reporter=verbose` | 0 (34 files, 304 tests) | PASS |
| C02 | @borso-app/talos | `pnpm --filter @borso-app/talos run test:e2e --changed a73d0b11646dd1d6eb03a4888bbb5a8d11cbf08d --reporter=verbose` | 1: `agent.controller.test.ts > the focus.replace operation > stores the topic of an item and a null topic for a rank left empty` expects three rows in `memory_focus_item`, receives eight | FAIL (blocking) |
| C03 | @borso-app/talos | `scripts/mutate-changed.sh a73d0b11646dd1d6eb03a4888bbb5a8d11cbf08d apps/talos` | 1: score 99.68, one survivor `MethodExpression` at site/src/components/organisms/focus-choice.core.ts:73:10 (`list.some` → `list.every`; every duplicate test uses a one-item list) | FAIL (blocking) |
| C04 | @borso-app/talos | typecheck | 0 | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Data shape: 8 accepted, 9 refused (domain) | `accepts eight items and refuses a ninth` domain/focus.core.test.ts:39 | PASS |
| D02 | Data shape: PUT refuses a ninth | `refuses a ninth item with a French message, and keeps the stored focus` api/src/focus/focus.controller.test.ts:35 | PASS |
| D03 | Data shape: `focus.replace` keeps eight at most | `keeps the focus to eight items at most` api/src/memory/memory-changes.schema.test.ts:78 | PASS |
| D04 | Data shape: eight ranks written | `fills the eight ranks, blanking the ones the new focus leaves empty` api/src/memory/memory-plans.core.test.ts:388 | PASS |
| D05 | Data shape: `isFocusOverloaded` | `flags a focus past the three recommended items` domain/focus.core.test.ts:47 | PASS |
| D06 | S1.1 current first, candidates folded | `lists the current focus first, then the candidates it does not already hold` focus-choice.core.test.ts:56; `starts from the current focus, kept, ...` App.focus.test.tsx:196 | PASS |
| D07 | S1.3 eight at most | `keeps eight at most` focus-choice.core.test.ts:33 | PASS |
| D08 | S1.4 validate from one | `needs one kept candidate, however many` focus-choice.core.test.ts:48 | PASS |
| D09 | S2.2 add refused (empty, duplicate, rule) | `trims a valid title, and refuses an empty one, a duplicate or a forbidden character` focus-choice.core.test.ts:71 (duplicate only in a one-item list, see C03) | PASS |
| D10 | S2.3 appended and kept | `appends the title as a bare candidate and keeps it last` focus-choice.core.test.ts:81 | PASS |
| D11 | S2.3 field emptied after adding | (none found) | FAIL (non-blocking) |
| D12 | S2.4 no candidate, own item validated | `says so without candidates, and lets Hugo write his own focus` App.focus.test.tsx:181 | PASS |
| D13 | S3.1 / S3.2 notice past three, gone at three | `keeps candidates in tap order, flags a fourth, releases one, ...` App.focus.test.tsx:119 | PASS |
| D14 | S4.2 line shown past three | `flags on « Jour » a focus past three items` App.focus.test.tsx:220 | PASS |
| D15 | S4.2 line absent at three | (none found) | FAIL (non-blocking) |
| D16 | S4.3 label opens /focus | `links the « Focus de la semaine » label of « Jour » to the focus screen` App.focus.test.tsx:232 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `focus.replace` → `upsertFocusItem` (memory-record-operations.service.ts:139-140) | Check-then-write | No decision is read before the write: each slot is an upsert on the primary key `rank`, inside the change batch's executor. The diff only lengthens the loop from 3 to 8 | PASS |
| E02 | Per-process state | `grep -nE '^(let|const) [a-zA-Z]+ = new (Map|Set)|^let '` on changed api files | none found | PASS |

## Blocking findings

- C02 — the agent e2e test still expects three focus ranks; `focus.replace` now writes eight.
- C03 — one surviving mutant in `readOwnTitle` (`some` → `every`).

## Non-blocking findings

- B07 — the add-own-item form is a `useState` chain, not `useForm`.
- B08 — the progress strings hardcode `/3` instead of interpolating the recommended count.
- D11 — no test asserts the field empties after « Ajouter ».
- D15 — no test asserts the « Jour » line is absent at three items.

## Notes

- Does « Jour » still meet `CONTRAT.md`'s "nothing scrolls at 375 by 812" with four to eight focus items? Routed to `/visual-validation`, which measured it: it does not past three.

## Verdict: FAIL
