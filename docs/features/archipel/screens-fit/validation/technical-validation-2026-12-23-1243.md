# Technical validation — Every Archipel screen fits, with no unnecessary text

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (passed as `none`)
- Branch: claude/serene-ptolemy-trx06m
- Base: c1cbc8c1d98470baa1f51973e13ec72691d45dc5
- Run at: 2026-12-23T12:51:41+00:00
- Round: 1
- Reviewed: dc73f297797ea86eaf3e9845ecd7241a9b634c43
- Touched workspaces: @borso-app/archipel (site only, as briefed)

No blocking defect was found. B04, D02 and D04 of [the previous report](./technical-validation-2026-12-23-1210.md) are closed. One new finding, D04 below, does not block.

The scope is the diff since the base under `apps/archipel/site` and the spec. The diff also changes `apps/pragma`, which the brief leaves out and this report did not read. 1 claim routed to /visual-validation; out of scope for this report: "an answer never passes four lines of cards", which depends on how many cards fit the width of an answer.

Paths are relative to `apps/archipel/site/src/components/` unless they start with `lib/`, which is `apps/archipel/site/src/lib/`. "Probe" means the line was changed, the named test file was run, and the file was restored.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Out of scope, counter-offers | "A counter-offer with more than four kinds on one side" | lib/trade-answers.core.ts:19 and :22 | `const MOST_KINDS_PER_COLUMN = 4;` and `[give, receive].some((cards) => listShownCards(cards).length > MOST_KINDS_PER_COLUMN)`. A kind with a count of 0 is not counted | PASS |
| A02 | Out of scope, counter-offers | It "puts its two sides one above the other" | molecules/CounterTerms.tsx:16 to :24, used at molecules/OfferAnswerButton.tsx:56 | `<span className="flex flex-col gap-0.5" …>` holds one `flex flex-wrap` line for `counter.give` with the exchange icon, then one for `counter.receive` | PASS |
| A03 | Out of scope, counter-offers | Up to four kinds, the two sides stay beside each other as before | molecules/CounterTerms.tsx:27 to :33 | `<MiniCards cards={counter.give} />`, `{exchange}`, `<MiniCards cards={counter.receive} />`, the three elements OfferAnswerButton drew before. `MiniCards` keeps its old classes when `isInParentFlow` is absent, so the log and the own offer do not change | PASS |
| A04 | B8 | The renamed boolean keeps the behaviour of the notices | organisms/account/QuickSignIn.tsx:28 and :36 | `!google.isIdle \|\| !passkey.isIdle`, read as `isLatestTried && !hasTriedQuickWay`, equals the former `google.isIdle && passkey.isIdle` | PASS |

## Findings of the previous report

| # | Previous row | Fixed by | Verdict |
|---|---|---|---|
| R01 | B04, a negated boolean name | `dc73f2977` organisms/account/QuickSignIn.tsx:28, `hasTriedQuickWay` | PASS |
| R02 | D02, no test that trying the form removes the notice of Google | `dc73f2977` organisms/account/AccountScreen.test.tsx:432. Probe: `isNoticeShown={!hasTriedQuickWay}` turns it red, with 2 notices where 1 is expected | PASS |
| R03 | D04, no test that trying Google removes the refusal of the access key at once | `dc73f2977` organisms/account/AccountScreen.test.tsx:489. The answer of Google is held while the test reads the screen. Probe: `passkey.reset()` removed turns it red | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 8 changed files | exit 0 | PASS |
| B02 | No `any`, no type assertion | `grep -nP` on the same files | Only the word "as" in test titles | PASS |
| B03 | Types | `pnpm --filter @borso-app/archipel run typecheck` | exit 0 | PASS |
| B04 | Standards checklist, the bullets that apply to a site | CounterTerms, MiniCards, OfferAnswerButton, QuickSignIn and trade-answers.core read in full | No finding | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run test:core --changed c1cbc8c1d98470baa1f51973e13ec72691d45dc5 --coverage --reporter=verbose --maxWorkers=1` | 0. 53 files, 881 tests, coverage 100%. Ran: AccountScreen, GameBottomRow, GameDock, trade-answers | PASS |
| C02 | @borso-app/archipel | `test:e2e` | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/archipel | `scripts/mutate-changed.sh c1cbc8c1d98470baa1f51973e13ec72691d45dc5 apps/archipel` on trade-answers.core.ts | 0. 46 mutants killed, 0 survived | PASS |
| C04 | @borso-app/archipel | Each `*.utils.ts` has a sibling test | none missing (`find`) | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | More than four kinds on either side is a long counter-offer, four is not | `it('says whether one side of a counter-offer holds more kinds than a column')` at lib/trade-answers.core.test.ts:49; `expect(isLongCounter({ give: { coin: 1 }, receive: five })).toBe(true)` and `expect(isLongCounter({ give: four, receive: four })).toBe(false)` | PASS |
| D02 | A long counter-offer stacks its sides | `it.each(…)('with %i kinds on one side of a counter-offer, %s')` at organisms/GameBottomRow.test.tsx:229; `expect(stack !== null).toBe(isStacked)` at :246. Probe: the stacked branch switched off turns it red | PASS |
| D03 | It still draws each kind of both sides | Same test; `expect(document.querySelectorAll('[data-card]')).toHaveLength(kinds + 1)` at :247 | PASS |
| D04 | The stacked sides keep their order, what is given above what is received | none. Failing case: `counter.give` and `counter.receive` swapped in the stacked branch (molecules/CounterTerms.tsx:18 and :22) shows a player 5 kinds to receive where he gives them, and the 19 tests of GameBottomRow stay green (probe). The code is right today, and the test at :199 holds the order of the short form only. Fix size: one assertion | FAIL (non-blocking) |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None in the reviewed files | Does it write to a database or keep shared state? | `git diff c1cbc8c1d..HEAD --stat` lists only files under `site/` for archipel, and the diff adds no module-level state, only the constant `MOST_KINDS_PER_COLUMN` | PASS |

## Blocking findings

None.

## Non-blocking findings

- D04 — No test holds which side of a stacked counter-offer is on top.

## Notes

- The height of the stacked answer was not measured here. Row D18 of the visual report 1210 failed before this change, on sides of five to seven kinds, so it needs a new look at the screen, counts of two or more included.
- R07 of the previous report, no core test on a row that grows with a long name, was not in the brief and nothing in this diff touches it.

## Verdict: PASS
