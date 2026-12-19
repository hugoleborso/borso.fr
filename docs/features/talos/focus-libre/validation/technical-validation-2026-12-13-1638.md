# Technical validation — Hugo sets his own weekly focus, up to eight items, with three recommended

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none
- Branch: claude/talos-focus-libre
- Base: 20e44f637de7bf7f28c9453b9f341195a5f56d49 (the `Reviewed:` SHA of the round-1 report)
- Run at: 2026-12-13T16:38:35Z
- Round: 2
- Reviewed: 20e44f637de7bf7f28c9453b9f341195a5f56d49 plus the uncommitted fix diff (`git diff HEAD -- apps`), which the main session commits after this report
- Touched workspaces: @borso-app/talos

Round 2 reads only the fix diff: `agent.controller.test.ts`, `App.focus.test.tsx`, `FocusChoice.tsx`, `focus-choice.core.test.ts` and `fr.json`. Like round 1 it was run by the validation subagent itself, without a separately dispatched agent. The fix diff carries no new scope.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | S2.2, S2.3 | « Ajouter » disabled on an invalid title; submit appends and empties the field | apps/talos/site/src/components/organisms/FocusChoice.tsx | `disabled={readOwnTitle(list, title) === null}` inside `ownItemForm.Subscribe`; `onSubmit` calls `addOwnCandidate(list, selection, ownTitle)` then `formApi.reset()` | PASS |
| A02 | S1.2 | « N/3 choisis » reads the recommended count | apps/talos/site/src/i18n/fr.json:372-373, 382 | `"{{count}}/{{recommended}} choisis"`, passed `recommended: RECOMMENDED_FOCUS_ITEMS` | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | C02 (blocking) | apps/talos/api/src/agent/agent.controller.test.ts: the export now expects rank 1 plus `MAXIMUM_FOCUS_ITEMS - 1` blank ranks; `pnpm --filter @borso-app/talos run test:e2e --changed a73d0b11646dd1d6eb03a4888bbb5a8d11cbf08d` exit 0, 32 files, 281 tests | PASS |
| R02 | C03 (blocking) | apps/talos/site/src/components/organisms/focus-choice.core.test.ts: `expect(readOwnTitle([ATLAS, SPORT], 'reprendre le sport')).toBeNull();`; `scripts/mutate-changed.sh a73d0b11646dd1d6eb03a4888bbb5a8d11cbf08d apps/talos/site/src/components/organisms/focus-choice.core.ts` exit 0, 88 killed, 0 survived | PASS |
| R03 | B07 (non-blocking) | FocusChoice.tsx: the field goes through `useForm` (`@tanstack/react-form`, as TodoQuickAdd.tsx does) | PASS |
| R04 | B08 (non-blocking) | fr.json: the three progress forms interpolate `{{recommended}}` | PASS |
| R05 | D11 (non-blocking) | App.focus.test.tsx: `says so without candidates, ...` now asserts the field value is `''` after adding | PASS |
| R06 | D15 (non-blocking) | App.focus.test.tsx: new `says nothing on « Jour » about a focus of three items`, `expect(...).not.toContain('conseillés')` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the three changed .ts/.tsx files, then `pnpm --filter @borso-app/talos run lint` | exit 0; `[lint] clean: apps/talos` | PASS |
| B02 | No assertions, no `any`, no `useEffect` | read the fix diff | none found | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/talos | `pnpm --filter @borso-app/talos run test:core` | 0 (202 files, 1694 tests) | PASS |
| C02 | @borso-app/talos | `pnpm --filter @borso-app/talos run test:e2e --changed a73d0b11646dd1d6eb03a4888bbb5a8d11cbf08d` | 0 (32 files, 281 tests) | PASS |
| C03 | @borso-app/talos | `scripts/mutate-changed.sh a73d0b11646dd1d6eb03a4888bbb5a8d11cbf08d apps/talos/site/src/components/organisms/focus-choice.core.ts` | 0 (100 %) | PASS |
| C04 | repository | `pnpm --filter 'talos...' run typecheck`; `pnpm run knip` | 0; 0 | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | S2.3 field emptied | `says so without candidates, and lets Hugo write his own focus` App.focus.test.tsx: `.toBe('')` on the field value | PASS |
| D02 | S4.2 line absent at three | `says nothing on « Jour » about a focus of three items` App.focus.test.tsx: `not.toContain('conseillés')` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | fix diff | any write or state added | the fix diff touches tests, one component and translations; no write path | PASS |

## Blocking findings

- none

## Non-blocking findings

- none

## Notes

- The `useForm` submit is asynchronous, so the add test now waits for the card with `flushUntil` before asserting.

## Verdict: PASS
