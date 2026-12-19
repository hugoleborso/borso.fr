# Technical validation — Friction inventory, PR #505

- Spec: [`../inventory.md`](../inventory.md)
- Plan: none (kaizen sweep)
- Branch: claude/lessons-from-pr-505
- Base: d4e5fea9c94e3e77339d77cda10b449c095a1bc4
- Run at: 2026-12-15T19:09:48Z
- Round: 1
- Reviewed: 7c96b7f613d45ba76266c69cdfca37e1d948f720
- Touched workspaces: root tooling (`scripts/kaizen`), @borso-app/last-loop-lepin, @borso-app/borsouvertures (test helper only)

The claims checked are the inventory's `fixed:` and `dantotsu:` decisions this branch carries, plus row 18's `knowledge:`. Rows 04 to 07 and 19 say `fixed: d4e5fea9c`, which is the base commit, so this diff holds nothing for them and they get no row. The `no-op:` and `merge into` rows decide no code and get no row. No commit is a merge (`git rev-list --merges` printed nothing). 0 use cases routed to /visual-validation; out of scope for this report.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Row 01 | The sweep script keeps messages typed mid-turn (`queued_command` attachments from a human) | scripts/kaizen/operator-messages.core.ts:28-36, 90-95, 101 | `type: z.literal('queued_command'),` / `origin: z.object({ kind: z.literal('human') }),` / `if (!line.success) return readQueuedCommand(raw);` | PASS |
| A02 | Row 01 | A human message sent with a screenshot keeps its words and counts the images | scripts/kaizen/operator-messages.core.ts:85-87, 107 | `if (images === 0) return texts.join('\n');` / `return isHuman ? [...texts, \`(${images} image(s) attached)\`].join('\n') : null;` / `readTyped(content, origin?.kind === 'human')` | PASS |
| A03 | Row 01 (dantotsu text) | Compaction summaries are dropped by their opening words | scripts/kaizen/operator-messages.core.ts:13-14 | `'The summarized conversation included',` / `'This session is being continued from a previous conversation',` | PASS |
| A04 | Row 01 | Dantotsu `the-operator-messages-the-sweep-script-dropped` written | docs/dantotsus/the-operator-messages-the-sweep-script-dropped.md:1-14 | `eradication-level: 1` / `eradication-paths: [scripts/kaizen/operator-messages.core.ts, scripts/kaizen/operator-messages.core.test.ts]` | PASS |
| A05 | Row 02, row 03 | Step 9 of `/specification` makes a realigned canvas name every removed element in the approving question | .claude/skills/specification/standard.md:78 | `A canvas realigned on later decisions names, in the question that approves it, every element it removes or replaces, board by board. The operator approves only what the question lists (\`the-sign-in-a-realignment-removed\`)` | PASS |
| A06 | Row 02 | Dantotsu `the-sign-in-a-realignment-removed` written, with row 03 merged into it | docs/dantotsus/the-sign-in-a-realignment-removed.md (Causal chain) | `- Preview sign-in took the per-origin shape, not the relay through prod.` | PASS |
| A07 | Row 09 | `agentic-device-testing.md` gains a paragraph on attaching the operator's Mac | docs/knowledge/agentic-device-testing.md:72-77 | `When the operator asks what a session needs for an iOS check, the answer is` / `his Mac. A cloud session can attach one folder of his computer through Remote` | PASS |
| A08 | Row 18 | Knowledge entry `react-aria-date-segment-drops-the-literal-space` | docs/knowledge/react-aria-date-segment-drops-the-literal-space.md:1-8; its fix pointer holds at apps/last-loop-lepin/site/src/components/molecules/date-picker-styles.ts:8-9 | `export const DATE_SEGMENT_CLASS =` / `'whitespace-pre rounded-none px-px …'` | PASS |
| A09 | Row 20 | `formatClockTime` deleted from last-loop-lepin with its test | apps/last-loop-lepin/site/src/lib/formatters.utils.ts (removed at old line 73) | `-export function formatClockTime(instant: Date, locale: string): string {`; `grep -rn formatClockTime apps/last-loop-lepin` prints nothing (pragma's own `formatClockTime` is a separate app) | PASS |
| A10 | Row 38 | `nextHourlyTop` deleted, no code called it | apps/last-loop-lepin/api/src/edition/edition.core.ts (removed at old line 7) | `-export function nextHourlyTop(edition: RaceEdition, now: Date): Date \| null {`; no `.ts` reference left; typecheck exits 0 | PASS |
| A11 | Row 38 | borsouvertures' `listReceivedInstants` deleted, no code called it | apps/borsouvertures/test/database-utils.ts (removed at old line 31) | `-export async function listReceivedInstants(): Promise<readonly string[]> {`; no reference left; `pnpm --filter @borso-app/borsouvertures run typecheck` exits 0 | PASS |
| A12 | (none) | ADR status moves from proposed to accepted | docs/adr/2026-12-15T1400-last-loop-lepin-date-pickers-come-from-react-aria-components.md:3 | `- **Status:** accepted` | PASS (row 31 records the operator's « Oui react-aria »; no inventory row names this edit) |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the seven changed `.ts` files | exit 0, no output | PASS |
| B02 | knip | `pnpm knip` | exit 0, no output | PASS |
| B03 | No abbreviations / 1-letter locals | read operator-messages.core.ts in full | none found | PASS |
| B04 | Names carry intent | read operator-messages.core.ts:85 | `const images = content.length - texts.length;` counts every non-text block as an image. A human `user` line `[{type:'text',text:'x'},{type:'document'}]` prints `x\n(1 image(s) attached)`. Introduced: this branch; Fix size: one line | FAIL (non-blocking) |
| B05 | Magic numbers and strings are named constants | read in full | markers sit in `HARNESS_MARKERS`; `images === 0` is a count check | PASS |
| B06 | No `any`, assertions limited to `as const` / `as unknown` | grep `\bany\b` and ` as [A-Za-z]` on added lines | none found | PASS |
| B07 | `noUncheckedIndexedAccess` | grep for index access on added lines | none found | PASS |
| B08 | `useEffect` is a smell | `grep -nE '\buseEffect\('` on added lines | none found | PASS |
| B09 | Standards checklist (03-typing): "untrusted input is parsed with Zod rather than annotated into shape" | read in full | `const queued = queuedCommandSchema.safeParse(raw);` at scripts/kaizen/operator-messages.core.ts:91 | PASS |
| B10 | Standards checklist (01-naming): "a comment documents something the code cannot say" | read in full | the diff adds no comment | PASS |
| B11 | Standards checklist (10-testing): "a test name states the behaviour and the condition" | read the two new tests | `'keeps a message the operator typed while a turn was running'` at operator-messages.core.test.ts:158 | PASS |
| B12 | Standards checklist (01-naming): VOCABULARY / INVARIANTS still true | `grep -rn nextHourlyTop` over `*.md` | only historical race-day-live spec, plan and validation reports name it; no VOCABULARY.md or INVARIANTS.md does | PASS |

The other `reviewer` bullets (front end, styling, i18n, database, pre-commit checks, rate limits) name nothing this diff touches.

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin exec vitest run --project core --changed d4e5fea9c94e3e77339d77cda10b449c095a1bc4 --coverage --reporter=verbose` | 0 (10 files, 199 tests, including `api/src/edition/edition.core.test.ts` and `site/src/lib/formatters.utils.test.ts`) | PASS |
| C02 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:e2e --changed d4e5fea9c94e3e77339d77cda10b449c095a1bc4 --reporter=verbose` (the diff touches `api/src/edition/edition.core.ts`) | 0 (25 files, 288 tests) | PASS |
| C03 | root tooling | `pnpm exec vitest run scripts/kaizen/operator-messages.core.test.ts --coverage --coverage.include=scripts/kaizen/operator-messages.core.ts --reporter=verbose` | 0 (14 tests, 100% statements, branches, functions, lines) | PASS |
| C04 | root tooling | `scripts/mutate-changed.sh d4e5fea9c94e3e77339d77cda10b449c095a1bc4 scripts/kaizen` | 1. One survivor: `scripts/kaizen/operator-messages.core.ts:78:48` BooleanLiteral, `isHuman = false` → `isHuman = true`. Score 99.17 under the break threshold 100 | FAIL (blocking) |
| C05 | @borso-app/last-loop-lepin | `scripts/mutate-changed.sh d4e5fea9c94e3e77339d77cda10b449c095a1bc4 apps/last-loop-lepin` | 0 (2 files, 145 killed, 0 survived) | PASS |
| C06 | @borso-app/borsouvertures | `pnpm --filter @borso-app/borsouvertures run typecheck` (the core `--changed` run selects no test file for a `test/` helper) | 0 | PASS |
| C07 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run typecheck` | 0 | PASS |
| C08 | `*.utils.ts` siblings | `formatters.utils.ts` has `formatters.utils.test.ts`, run in C01 | present | PASS |

C04's failing case: `readArtifactComments` (operator-messages.core.ts:69) calls `readTyped(result.data.content)` with the default. A comments read whose `tool_result` content is `[{type:'text', text:'[the user (owner) — 2026-12-15 13:00]\n  ab12| moche'}, {type:'image'}]` returns no comment today, and returns `(artifact comment) moche` under the mutant. No test feeds a non-text block to that path, so CI's mutation gate fails the pull request.

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Row 01: a message typed mid-turn by the operator is kept | `it('keeps a message the operator typed while a turn was running')` at scripts/kaizen/operator-messages.core.test.ts:158; assertion `{ at: AT, text: 'Reset par un orga', isAnswer: false },` (line 176). Red probe run: against the base source this test fails | PASS |
| D02 | Row 01: a queued peer hand-back, a reminder and a non-text prompt are dropped | same test, `queued('[Subagent hand-back] report', 'peer')`, `queued('<system-reminder>…', 'human')`, `queued(42, 'human')` at :169-171, with the `toEqual([...two entries])` at :175 | PASS |
| D03 | Row 01: a screenshot message keeps its words and counts its images | `it('keeps the words of a message the operator sent with a screenshot')` at operator-messages.core.test.ts:145; assertion `{ at: AT, text: 'moche\n(1 image(s) attached)', isAnswer: false },` (:153). Red probe run: fails against the base source | PASS |
| D04 | Row 01: a compaction summary opening "This session is being continued from a previous conversation" is dropped | `it('drops what the harness writes as a user turn')` at :53, line :59 feeds it, `).toEqual([]);` at :65. Red probe: fails against the base source | PASS |
| D05 | Row 01: a compaction summary opening "The summarized conversation included" is dropped | (none found). `grep -n "summarized" scripts/kaizen/operator-messages.core.test.ts` prints nothing. Deleting operator-messages.core.ts:13 fails no test, and a `user` line `'The summarized conversation included …'` would then print as an operator message | FAIL (non-blocking) |
| D06 | Row 01: a non-human `[text, image]` line stays dropped | `user([{ type: 'text', text: 'mixed' }, { type: 'image' }])` at :60, asserted by `).toEqual([]);` at :65 | PASS |
| D07 | Row 02: the step 9 rule | **structural:** a level-5 written rule with no check, as the dantotsu says; text at .claude/skills/specification/standard.md:78 | PASS |
| D08 | Rows 09, 18: knowledge text | **structural:** prose; row 18's pointers checked in A08 | PASS |
| D09 | Rows 20, 38: deletions leave no caller | **structural:** `pnpm knip` exit 0 and both apps' typecheck exit 0 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep state? | `git diff <base>...HEAD --stat -- '*.service.ts' '*.repository.ts' '*.controller.ts' '*.queries.ts'` prints nothing; the only removed SQL is a read-only test helper (`SELECT id, received_at FROM review_event`); operator-messages.core.ts adds no module-level `let`, `Map` or `Set` | PASS |

## Blocking findings

- C04 — the mutation gate fails on `scripts/kaizen/operator-messages.core.ts:78`, where `isHuman = false` → `true` survives because no test sends a non-text block through `readArtifactComments`.

## Non-blocking findings

- B04 — `images` at operator-messages.core.ts:85 counts every non-text block, so a human message with a document reads "(1 image(s) attached)".
- D05 — the `'The summarized conversation included'` marker has no test.
- A06 — the dantotsu `the-sign-in-a-realignment-removed`, *Similar instances*, says the grep "prints six removals in four other specs". Run at the reviewed SHA, it prints six matches in six other specs (pragma audience-song-voting, concert-gear-checklist, setlist-density; talos birthdays-only, index-navigation, pwa-redesign-home-todo), and the concert-gear line is a filter, not a removal.

## Notes

- The dantotsu for row 01 names the `queued_command` schema with `origin.kind` a literal `human`. Does the harness ever write a `queued_command` without `origin`, as older transcripts did for `user` lines? Such a line would be dropped silently.
- A12's ADR status change is in the diff and in no inventory row. Row 31 explains it.
- The race-day-live spec (docs/features/last-loop-lepin/race-day-live/spec/spec.md:199, :350) still describes `nextHourlyTop`. That is a historical spec and gets no row.

## Verdict: FAIL
