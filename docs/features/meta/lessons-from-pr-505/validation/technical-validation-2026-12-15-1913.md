# Technical validation — Friction inventory, PR #505

- Spec: [`../inventory.md`](../inventory.md)
- Plan: none (kaizen sweep)
- Branch: claude/lessons-from-pr-505
- Base: d4e5fea9c94e3e77339d77cda10b449c095a1bc4
- Run at: 2026-12-15T19:16:00Z
- Round: 2
- Reviewed: 241f28af84b0b68178fe3a52af5f270b2479c816
- Touched workspaces: root tooling (`scripts/kaizen`)

Round 2 reads only `git diff 7c96b7f613d45ba76266c69cdfca37e1d948f720..HEAD`. It holds four files. `scripts/kaizen/operator-messages.core.ts` and its test carry the fix. The round-1 report and the branch's friction log are documents. The fix carries no new scope, so categories A and D get rows only for what the fix touched. `git log 7c96b7f6..HEAD --format=%B` names B04, C04 and D05 as cleared, and dismisses no finding. Round-1's non-blocking A06 (the dantotsu's count of similar specs) is neither fixed nor dismissed, and round 2 raises nothing new on it. No commit is a merge. 0 use cases routed to /visual-validation; out of scope for this report.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Row 01 | A human message sent with a screenshot still keeps its words and counts the images after the rewrite | scripts/kaizen/operator-messages.core.ts:86-89 | `if (texts.length === content.length) return texts.join('\n');` / `if (!isHuman) return null;` / `const images = content.filter((block) => imageBlockSchema.safeParse(block).success).length;` | PASS |
| A02 | Row 01 | A non-human line that mixes text with another block stays dropped, now that `readTyped` takes the flag explicitly | scripts/kaizen/operator-messages.core.ts:70, 79 | `const text = readTyped(result.data.content, false);` / `function readTyped(content: unknown, isHuman: boolean): string \| null {` | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | C04 (blocking): mutant `isHuman = false` → `true` survived | `241f28af8` scripts/kaizen/operator-messages.core.ts:70, 79 drops the default; test at operator-messages.core.test.ts:92-94 feeds `[{ type: 'text', text: listing }, { type: 'image' }]` through the comments path and expects no third comment. `scripts/mutate-changed.sh 7c96b7f6… scripts/kaizen` exits 0: 130 killed, 0 survived, score 100.00. `grep -in stryker` on the file prints nothing | PASS |
| R02 | B04 (non-blocking, claimed cleared): a document block counted as an image | `241f28af8` operator-messages.core.ts:88 counts only blocks matching `imageBlockSchema`; test at operator-messages.core.test.ts:155-162 expects `{ at: AT, text: 'lis', isAnswer: false }` for `[text 'lis', document]` | PASS |
| R03 | D05 (non-blocking, claimed cleared): the "The summarized conversation included" marker had no test | `241f28af8` operator-messages.core.test.ts:60 adds `user('The summarized conversation included Artifact content written by others')` under `).toEqual([]);`. Red probe run: deleting operator-messages.core.ts:13 fails `drops what the harness writes as a user turn`; file restored with `git checkout HEAD --` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware scripts/kaizen/operator-messages.core.ts scripts/kaizen/operator-messages.core.test.ts` | exit 0, no output | PASS |
| B02 | Names carry intent | read operator-messages.core.ts:79-90 | `images` now counts image blocks only; `withDocument` names its fixture | PASS |
| B03 | Magic numbers and strings are named constants | read the changed lines | `'image'` sits in `imageBlockSchema` at :18 | PASS |
| B04 | No `any`; assertions limited to `as const` / `as unknown` | `grep -nP '\bany\b\| as [A-Za-z]'` on both changed files | none found | PASS |
| B05 | `noUncheckedIndexedAccess` | read the changed lines | no index access added | PASS |
| B06 | `useEffect` is a smell | `grep -nE '\buseEffect\('` on both changed files | none found | PASS |
| B07 | Standards checklist (03-typing): "untrusted input is parsed with Zod rather than annotated into shape" | read in full | `imageBlockSchema.safeParse(block).success` at operator-messages.core.ts:88 | PASS |
| B08 | Standards checklist (10-testing): "a test name states the behaviour and the condition" | read the changed tests | the fix extends existing named tests and adds no `it` | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | root tooling | `pnpm exec vitest run scripts/kaizen/operator-messages.core.test.ts --coverage --coverage.include=scripts/kaizen/operator-messages.core.ts --reporter=verbose` | 0 (1 file, `scripts/kaizen/operator-messages.core.test.ts`, 14 tests; 100% statements, branches, functions, lines) | PASS |
| C02 | root tooling | `scripts/mutate-changed.sh 7c96b7f613d45ba76266c69cdfca37e1d948f720 scripts/kaizen` | 0 (130 killed, 0 survived, score 100.00, break threshold 100) | PASS |
| C03 | @borso-app/last-loop-lepin | not run: no file of the workspace changed since the reviewed SHA | n/a | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Row 01: a human message with text and a non-image block keeps its words with no image count | `it('keeps the words of a message the operator sent with a screenshot')` at scripts/kaizen/operator-messages.core.test.ts:149; assertion `{ at: AT, text: 'lis', isAnswer: false },` at :162 | PASS |
| D02 | Row 01: a compaction summary opening "The summarized conversation included" is dropped | `it('drops what the harness writes as a user turn')` at operator-messages.core.test.ts:53; line :60 feeds it; `).toEqual([]);` at :66; red probe in R03 | PASS |
| D03 | Row 01: an artifact comments read whose content mixes text and an image yields no comment | `it('keeps the operator comments an artifact comments read returned, at their own time')` at operator-messages.core.test.ts:77; lines :92-94 feed it; the two-entry `toEqual` at :97-100 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep state? | `git diff 7c96b7f6..HEAD --name-status` lists no `.service.ts`, `.repository.ts`, `.controller.ts` or `.queries.ts`; the change adds one module-level `const imageBlockSchema`, an immutable Zod schema, and no `let`, `Map` or `Set` | PASS |

## Blocking findings

- none

## Non-blocking findings

- none new. Round-1's A06 (the dantotsu `the-sign-in-a-realignment-removed` says "six removals in four other specs" where the grep prints six matches in six specs) stays open, not fixed and not dismissed.

## Notes

- A human message made only of a non-image block, such as `[{ type: 'document' }]` with `origin.kind` `human`, now returns `''` from `readTyped` (operator-messages.core.ts:89), which `isTypedByTheOperator` drops. Round 1 printed it as `(1 image(s) attached)`. Does the sweep want such a message listed, for instance as "(1 attachment)", so the operator's attachment-only turns stay visible? The inventory names no such case.

## Verdict: PASS
