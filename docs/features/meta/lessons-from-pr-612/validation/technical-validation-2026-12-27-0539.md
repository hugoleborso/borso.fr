# Technical validation — Friction inventory of PR #612

- Spec: [`../inventory.md`](../inventory.md)
- Plan: none, a kaizen sweep has none by design
- Branch: claude/lessons-from-pr-612
- Base: c3221a7423949fc34bae6fcb21047dfeae81b468
- Run at: 2026-12-27T05:44:00Z
- Round: 1
- Reviewed: 66da8c73bebd6c386cabb9881d79a9b6ccf985d2
- Touched workspaces: @borso-app/archipel, docs

The claims are the `dantotsu:`, `refactor:` and `fixed:` decisions of the inventory, and the sentences this branch adds to the spec and the dantotsu they name. Rows 05, 09, 10, 11 and 12 are no-ops and have no row. 0 use cases routed to /visual-validation; out of scope for this report.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Row 01 | The dantotsu is extended with what `806a33221` left open | docs/dantotsus/the-bot-turn-that-arrived-all-at-once.md, *Countermeasure* | `That countermeasure, 806a33221, left the defect half open, and nobody knew.` | PASS |
| A02 | Row 02 | The last move is chosen inside `bot-pace.core.ts` alone | apps/archipel/api/src/play/bot-pace.core.ts:50 | `function findLastMove(records: readonly ActionRecord[])`. In `api/src/play`, the other reads of a last record are due-work.core.ts:110, which dates a forced steal that has no rest, and commit-announcement.service.ts:22, which names a product event | PASS |
| A03 | Row 02 | That choice is no longer exported, and a single record is refused by the compiler | bot-pace.core.ts:54-59; due-work.core.ts:193 | `records: readonly ActionRecord[],` then `const last = findLastMove(records);`. Passing `records.at(-1)` at due-work.core.ts:193 gives `error TS2345`, as the dantotsu says | PASS |
| A04 | Row 02, a refactor | The decision is unchanged | bot-pace.core.ts:151 | `(isTheSameAnswer(last.action, entry) && isOwingTheSameAnswer(state, records, bot))`. The same three conditions as before, on the same `findLastMove(records)` | PASS |
| A05 | Row 03, spec behaviour 7 | `play.records` lists each record the request wrote, with its moment, actor and kind | apps/archipel/api/src/play/commit-announcement.service.ts:44 | ``'play.records': fresh.map(({ at, actor, action }) => `${at} ${actor.kind} ${action.type}`)``. A request that commits several times keeps them all, because `mergeWideEventFields` appends lists (wide-event.core.ts:144) | PASS |
| A06 | Row 04 | The spec holds the two figures, 55 of 59 and 9 of 66 | docs/features/archipel/one-bot-move-at-a-time/spec/spec.md, *Success* | Logs Insights on `/aws/lambda/archipel-prod-api`, seven days to 05:22, `play.actor` = `bot`: `001fb2786` 59 wakes, 55 several, most 12; `6f46ed536` 66 wakes, 9 several, most 3. `git merge-base --is-ancestor` puts `806a33221` in the second only | PASS |
| A07 | Row 04 | The spec says to read per release | spec.md, *Success* | `Read the figure per service.version, because a release changes the pace.` | PASS |
| A08 | Rows 03 and 04, spec *Success* | The reading rule counts the moves outside behaviour 4 | spec.md, *Success*: `Any other bot record under 1.5 s after the last move is a miss.` | The rule names four kinds, `steal`, `answer-trade`, `confirm-trade` and `withdraw-trade`. Behaviour 4 also exempts `discard`, `pass-build-window`, `vote-done` and the other shared decisions (bot-pace.core.ts:65-75). Failing case, run on the API with a local Postgres: classic game, bots on seats 1 and 2 each owe a discard after a seven. One wake logs `["2026-12-27T05:42:19.229Z bot discard","2026-12-27T05:42:19.229Z bot discard"]`. The rule counts a miss, where behaviour 4 allows it and the target is 0. Second case, from bot-pace.core.test.ts:84: in a live rush a player moves at 1400 ms and a bot may move at 1500 ms, as behaviour 5 says. The rule counts that as a miss too, 100 ms after the last move. Introduced: this branch | FAIL (blocking) |
| A09 | Row 06 | `page.md` asks for each of the three corrections, since `9df8dd9be` in #601 | .claude/skills/after-task-kaizen/page.md | `Before you send it, run /humanizer on the text`; `An eradication is code that ships with the kaizen`; `A node that only retells the faulty line in words is no cause.` | PASS |
| A10 | Row 07 | `page.md` asks to read the belief in the transcript, and the hook refuses a brief long enough to restate a plan | page.md; scripts/hooks/checks/spec-brief-runs-a-skill.core.ts | `The belief of the author is read, never supposed.`; `const MOST_CHARACTERS_BESIDE_A_PLAN = 2200;` | PASS |
| A11 | Row 08 | A test reads `play.bot_moves_too_soon` | apps/archipel/api/src/play/play.controller.test.ts:63 | `'play.bot_moves_too_soon': z.number(),`, asserted as `refused: 1` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist, every `reviewer` bullet | The three changed source files read in full, beside the `core-decision` and `service-orchestration` blueprints | No finding. No `VOCABULARY.md` or `INVARIANTS.md` changed | PASS |
| B02 | Standards checklist: "no wide-event field can identify a person or open a door" | `play.records` read | It holds a moment, `seat`, `bot` or `clock`, and an action type. No seat, name, token or card | PASS |
| B03 | No `any`, assertions limited to `as const` and `as unknown` | `grep -nw any` on the four changed code files, and the diff read | One hit, the word in a test title at play.controller.test.ts:302. The diff adds no assertion | PASS |
| B04 | Lint and types | `pnpm exec oxlint` on the four files; `pnpm --filter @borso-app/archipel run typecheck` | oxlint exit 0; typecheck exit 0 | PASS |

## C. Tests pass

`scripts/pre-push-passed.sh` printed no gate for this commit and range, so both suites were run.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run test:core --changed c3221a7423949fc34bae6fcb21047dfeae81b468 --coverage --reporter=verbose`: 5 files, 83 tests, `due-work.core.test.ts` named, coverage 100% | 0 | PASS |
| C02 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run test:e2e --changed c3221a7423949fc34bae6fcb21047dfeae81b468 --reporter=verbose`: 12 files, 149 tests, `play.controller.test.ts` named | 0 | PASS |
| C03 | @borso-app/archipel | Every `*.utils.ts` has a sibling `*.utils.test.ts` (`find`) | 0 | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Row 02: a seat taken back does not hide the shared answer, in the lock | `ignores a seat taken back, which moves nothing on the board` at bot-pace.core.test.ts:94; `expect(didPlayersSeeTheLastMove(owed, discarded, 2, entry, shift(0))).toBe(true)` at :104. Red when `isOwingTheSameAnswer` reads `records.at(-1)` | PASS |
| D02 | Row 02: the same, in the schedule | `asks a bot at once for the answer another bot just gave, and dates its next move a rest later` in due-work.core.test.ts. Red on the same change: `expected [] to strictly equal [ { kind: 'bot', seat: 2 } ]` | PASS |
| D03 | Row 03, behaviour 7: each record with its moment, actor and kind, over several commits of one request | `writes one move of a bot whose offer ran out on a silent player, then rests` at play.controller.test.ts; ``records: [`${wakeMoment} bot buy-development-card`, `${wakeMoment} clock offer-expired`]``. Red when a record is left out of the list | PASS |
| D04 | Row 08: a refused move is counted | Same test, `refused: 1` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None added or changed | Does the diff write to a database or keep state? | The diff of the `*.service.ts`, `*.repository.ts` and `*.controller.ts` files is commit-announcement.service.ts alone, with no `insert(`, `update(`, `delete(`, `onConflict` or `transaction(`, and it adds no module-level variable. The records it logs are those of a commit already made | PASS |

## Blocking findings

- A08 — The spec's reading rule counts as misses moves that behaviours 4 and 5 allow, such as two bots that discard on the same seven, so the success check can report a failure on a correct game.

## Non-blocking findings

- None.

## Notes

- Each of the two baseline figures comes from one game (one `game.map_seed` per release, measured in the same query). Should the spec say so, since a week of bot games is what the target covers?
- `play.records` names the kind of actor and not the seat or the offer. Two `answer-trade` at one moment can be read as a shared answer, but the log alone cannot prove they answer the same offer. Is « can be one of the entries » precise enough for a target of 0?

## Verdict: FAIL
