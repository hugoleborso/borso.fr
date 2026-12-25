# Technical validation — The tests answer faster, and check as much

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1)
- Branch: claude/pensive-gates-gch1fz
- Base: a4751597a99781248c427dc5ffb70139b451c3fe
- Run at: 2026-12-23T12:17:07Z
- Round: 1
- Reviewed: 877a37b72b1e6b61272c3ca6ae7b3aa8d160ba46
- Touched workspaces: archipel, banana-rush, borsouvertures, last-loop-lepin, pragma, skull-king, talos

Scope: the branch carries several features and merges of main. The code of this spec is in commits `2524bc084`, `f1a25cfad` and `44c031672`, plus the pragma test configuration and its jsdom lines, which `7352ed3a6` carries. Categories A, B (the full read), D and E cover those files. Lint and the core tests cover the whole branch. The talos, last-loop-lepin and pragma behaviour changes have their own specs and reports, and are not judged here.

4 use cases routed to /visual-validation; out of scope for this report. They are the visible half of behaviour 4: the card movement on talos, and the undo offer, the lineup and the transition card on pragma. Category D judges their hook half.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 1 | A core test file runs in Node, in the seven full-stack apps | `name: 'core'` project of each `apps/<app>/vitest.config.ts` (pragma:59) | `environment: 'node',` | PASS |
| A02 | Behaviour 1 | A core test file runs in Node, in borso-fr | apps/borso-fr/vitest.config.ts:10 | `environment: 'jsdom',`. Failing case: `pnpm --filter @borso-app/borso-fr run test:core` runs `site/src/warp/warp-jump.core.test.ts`, which has no jsdom line, and gives it a page. All 30 files get one. Run once with `--environment node`, 19 of the 30 pass unchanged and 11 would need the line. Nothing is checked less, so it is not blocking. Either extend the change to borso-fr or name it in *Out of scope*. | FAIL (non-blocking) |
| A03 | Behaviour 1 | A file that needs a page says so in its first line | every file holding `@vitest-environment jsdom` under apps, packages, infra and scripts | `head -1` of each equals `// @vitest-environment jsdom`; no exception found | PASS |
| A04 | Behaviour 2 | Every core test that ran before still runs | the seven `vitest.config.ts` | The branch deletes and renames no file (`git diff --diff-filter=DR` is empty), and the configs change `environment` and `maxWorkers` only, never `include` or `exclude` | PASS |
| A05 | Behaviour 2 | With the same assertions | apps/borsouvertures/site/src/openings/parseOpenings.utils.test.ts:175, move-replay.core.test.ts:14, DeckGame.test.tsx:30 | `2524bc084` changes only how three files prepare: a memo of replayed moves, `board.moves()` instead of the verbose list, and `delay / CLOCK_SPEED_UP`. No `expect` line is removed. Every other test file gains the one line | PASS |
| A06 | Behaviour 2 | No coverage or mutation threshold lower, no timeout longer, no file newly excluded | scripts/vitest-coverage-gate.ts, stryker.shared.js, each `stryker.config.js` and `vitest.mutation.config.ts` | None of them is in the diff. No `testTimeout`, `hookTimeout`, skip or ignore comment is added in the files of this spec | PASS |
| A07 | Behaviour 3 | Hooks with the line are graded and score 100 | scripts/mutate-changed.sh:143 | `sed -E 's/\.(core\|utils\|adapter\|hook)\.test\.tsx?$/.\1.ts/'` pulls in the hook; every score is 100.00 in C10 | PASS |
| A08 | Behaviour 4 | talos card gestures unchanged | apps/talos/site/src/lib/press-gesture.hook.ts:95 | `const swipe = swipeHandlers.get(selectCommittedSwipe(swipeOffset));` A `null` direction has no entry and gives `undefined`, as the removed ternary did | PASS |
| A09 | Behaviour 4 | pragma undo offer unchanged | apps/pragma/site/src/components/molecules/timed-offer.hook.ts:20 | `clearTimeout(pendingTimer.current);` The removed guard only skipped a call that does nothing without a timer | PASS |
| A10 | Behaviour 4 | pragma practice note unchanged | apps/pragma/site/src/components/molecules/latest-text-save.hook.ts:44 | `clearTimeout(pendingTimer.current);` Same removal | PASS |
| A11 | Behaviour 4 | pragma lineup width unchanged | apps/pragma/site/src/components/molecules/element-width.hook.ts:21 | `width = measure(element); onStoreChange();` The removed equality check is React's own: `useSyncExternalStore` renders only when the snapshot moved. Each hook call has its own store, so the subscriber set held one entry | PASS |
| A12 | Behaviour 4 | pragma transition card unchanged | apps/pragma/site/src/routes/setlists/scene-transition-card.hook.ts:29 | `const [attachCard] = useState(() => cardWatchedInto(setIsCardInView));` The callback keeps one identity, as `useCallback(…, [])` did | PASS |
| A13 | Behaviour 5 | Reflex positions read from move names | apps/borsouvertures/site/src/training/reflex/reflex-position.core.ts:68 | ``san.includes(`${CAPTURE_SAN_MARK}${square}`)``. A throwaway probe compared the base and branch versions on 5,406 positions of 150 seeded random games: 0 differences | PASS |
| A14 | Behaviour 5 | The drill shows the same questions and answers | apps/borsouvertures/site/public/training/puzzles/reflex.json | Not in the diff. `findReflexPosition` is imported only by the build script, the audit and its test, so the drill reads the same 600 lines | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` over the 583 changed code files of the branch | exit 0, no output | PASS |
| B02 | Type assertions and `any` | grep of the added lines of the branch, and lint | none | PASS |
| B03 | Standards checklist | the six changed source files and the test setup read in full: press-gesture, element-width, latest-text-save, timed-offer, scene-transition-card, reflex-position, test-setup | no finding | PASS |

## C. Tests pass

The lockfile and every vitest config moved, so each core suite ran whole, without `--changed`.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/borsouvertures | `pnpm --filter @borso-app/borsouvertures run test:core --coverage --reporter=verbose` | 0, twice: 236 files, 2504 tests. A first run exited 1 while this review ran lint and a probe beside it, see Notes | PASS |
| C02 | @borso-app/talos | same command | 0, 193 files, 1620 tests | PASS |
| C03 | @borso-app/pragma | same command | 0, 553 files, 5388 tests | PASS |
| C04 | @borso-app/archipel | same command | 0, 296 files, 3085 tests | PASS |
| C05 | @borso-app/last-loop-lepin | same command | 0, 143 files, 1738 tests | PASS |
| C06 | @borso-app/banana-rush | same command | 0, 46 files, 440 tests | PASS |
| C07 | @borso-app/skull-king | same command | 0, 56 files, 642 tests | PASS |
| C08 | @borso-app/borso-fr, @borso/shared, @borso/shared-infra | `test:core --coverage`, then `exec vitest run` for the two packages | 30, 23 and 2 files passed | PASS |
| C09 | e2e | not run: no `api/` or `domain/` file belongs to this spec. The ones on the branch belong to the other specs | n/a | PASS |
| C10 | mutation | `scripts/mutate-changed.sh <base>` on every changed hook and hook test of the branch, and the gated files of the three commits | 0. Score 100.00, no survivor and no uncovered mutant, in archipel (14 files), banana-rush (1), borsouvertures (10), last-loop-lepin (3), pragma (13), skull-king (3), talos (7) | PASS |
| C11 | `*.utils.ts` siblings | search over apps, packages and infra | each has its `*.utils.test.ts` | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | A file without the line runs in Node, one with it gets a page | **structural:** `environment: 'node'` in the seven configs; a component test without the line fails with `document is not defined` | PASS |
| D02 | Thresholds, timeouts and exclusions kept | **structural:** the gate files are not in the diff (A06) | PASS |
| D03 | Hooks score 100 | **structural:** `const ZERO_SURVIVING_MUTANTS = { high: 100, low: 100, break: 100 };` in stryker.shared.js, run in C10 | PASS |
| D04 | talos, a swipe right past its threshold acts | "fires the right swipe past its threshold, and never the left one", press-gesture.hook.test.tsx:148, `expect(onSwipeRight).toHaveBeenCalledOnce()` | PASS |
| D05 | talos, a swipe left past its threshold acts | "fires the swipe past its threshold and swallows its click…", :98, `expect(onSwipeLeft).toHaveBeenCalledOnce()` | PASS |
| D06 | talos, a short drag springs back | "returns to rest when the finger lifts short of a swipe", :131, `expect(readOffset()).toBe('0')` | PASS |
| D07 | talos, a tap opens the card | "lets a tap that did not move click", :85, `expect(onClick).toHaveBeenCalledOnce()` | PASS |
| D08 | talos, a long press opens the menu | "fires once the card is held for the whole delay…", :195, `expect(onLongPress).toHaveBeenCalledOnce()` | PASS |
| D09 | pragma, the offer leaves by itself after its delay | "holds the offer for its duration, then drops it", timed-offer.hook.test.tsx, `expect(result.current.offered).toBeNull()` | PASS |
| D10 | pragma, a new offer replaces the old one with a full delay | "restarts the window when a new offer replaces the old one", same file, `expect(result.current.offered).toBe('second')` at `OFFER_MS - 1` after the second | PASS |
| D11 | pragma, the note saves after a pause, with the last text | "starts the pause again at each key press", latest-text-save.hook.test.tsx:153, `expect(save).toHaveBeenCalledExactlyOnceWith('Fi')` | PASS |
| D12 | pragma, the lineup has the width it is given | "reports the width the element already has on the first render", element-width.hook.test.tsx:108, `expect(widths.at(-1)).toBe(A_FIRST_WIDTH_PX)` | PASS |
| D13 | pragma, the lineup follows a change of width | "republishes the width when the observer fires on a change", :117, `expect(widths.at(-1)).toBe(A_SECOND_WIDTH_PX)` | PASS |
| D14 | pragma, the transition card shows when it comes on screen | "says the card is in view while any part of it is…", scene-transition-card.hook.test.tsx:59, `expect(hook.read().isCardInView).toBe(true)` | PASS |
| D15 | Each of the 600 reflex positions is identical | "counts the checks, the captures and the pieces in danger right", shipped-puzzles.audit.test.ts:75, `expect(recountedTexts).toEqual(texts)`. The file holds 600 lines | PASS |
| D16 | The drill is unchanged | **structural:** `reflex.json` is not in the diff (A14) | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | The files of this spec | Does any write to a database or keep state across requests? | No service, repository or controller is among them. A grep for module-level `let`, `new Map` and `new Set` in the changed sources finds only the constant `VALUE_BY_SAN_LETTER`, which nothing writes | PASS |

## Blocking findings

None.

## Non-blocking findings

- A02 — borso-fr's `test:core` still builds a page for each of its 30 files, 19 of which pass without one. The spec says every core test file runs in Node.

## Notes

- The first borsouvertures run failed with 4 failed tests and 2 failed files, while this review ran lint and a chess.js probe and two other validators used the same 4 cores. "replays every line of tactics.json" took 46.8 s against its 30 s limit, and the page tests missed a text in the one second Testing Library waits. Two later runs passed, that test taking 17.4 s and 17.9 s. `44c031672` made its sibling faster for the same reason. Would the pre-push refuse the branch on this one next, when several suites run at once?
- `maxWorkers: '100%'` gives each suite every core. Does that hold when the pre-push runs several suites together? Not measured.
- `cardWatchedInto` (scene-transition-card.hook.ts:10) is not a verb phrase, which docs/standards/01-naming.md asks of a function name. No `reviewer` bullet covers it.
- Commit `ab716dd94` changes pragma's outbox after the last pragma reports, whose verdicts are FAIL at `44c031672`. This report does not judge it. Is another validation of it planned?
- The time saved is not judged. The spec gives no target.

## Verdict: PASS
