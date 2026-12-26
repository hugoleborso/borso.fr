# Technical validation — Friction inventory of PR #603

- Spec: [`../inventory.md`](../inventory.md)
- Plan: none, a kaizen sweep has none by design
- Branch: claude/lessons-from-pr-603
- Base: 4ce80aefed607684ed016370f6290a7b5d9bd8c3
- Run at: 2026-12-26T23:35:00Z
- Round: 1
- Reviewed: b5a453721c94c34bd2e1747a18953d830ebe248f
- Touched workspaces: @borso/shared, @borso-app/pragma, @borso-app/talos, @borso-app/archipel, @borso-app/mois-des-darons (one comment), root (`lint-rules/`)

Category A holds the `fixed:`, `dantotsu:` and `knowledge:` decisions this branch ships. Rows 05, 06 and 08 were fixed in #603, which is on `main` and outside this diff, so they have no row. The no-op and merge rows have none either, except row 02, whose code is here. Category D holds the section *What a member can check*. 0 use cases routed to /visual-validation. `origin/main` was merged into the branch, and the base is the commit it brought, so the diff carries only the feature's files.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Row 01 | The timers that set React state end with their component | apps/pragma/site/src/components/molecules/timed-offer.hook.ts:18; apps/archipel/site/src/lib/refused-send.hook.ts:59 | `settleNow(value); settleLater(null);` and `settleLater(id);`, both on `useSettledValue`, whose store runs `if (listeners.size === 0) clearTimeout(timer);` | PASS |
| A02 | Row 01, dantotsu | The lint rule refuses a `setTimeout` or `debounce` that sets state, in every site | lint-rules/no-state-set-from-timer.js:29; .oxlintrc.json:554 | `if (isStateSet) context.report(...)`. Probe: the former `timed-offer.hook.ts` and `refused-send.hook.ts`, put back in place, are refused at 29:30 and 55:11 | PASS |
| A03 | Row 01, dantotsu | *Similar instances*: what is left "calls out of React or a store with listeners" | docs/dantotsus/the-timer-that-outlived-its-screen.md:94 | False for `apps/mois-des-darons/site/src/components/molecules/slider-play.hook.ts:30`, which its own grep lists: `steps.current = setInterval(() => { reached += 1; setPicked(reached);`. The timer is cleared when its element leaves (`pauseOnceGone`, held by slider-play.hook.test.tsx:100), so only the sentence is wrong | FAIL (non-blocking) |
| A04 | Row 02 | A held Talos row that leaves the screen opens nothing | apps/talos/site/src/lib/press-gesture.hook.ts:80 | `if (!pressed.isConnected) return;` | PASS |
| A05 | Row 03 | One hook in `@borso/shared`, in place of the copies of Pragma and Talos | packages/shared/settled-value/settled-value.hook.ts:9 | `export function useSettledValue<Value>(`. Both copies are deleted, no import of them is left, and `check-shared-package-admission.ts` passes | PASS |
| A06 | Row 04 | The test configuration reads the mutation one | packages/shared/vitest.config.ts:6 | `export default mergeConfig(mutationConfig, { test: { coverage: coverageGate() } });`. `vitest list --filesOnly` finds the 27 test files of the package | PASS |
| A07 | Row 09 | The Pragma sign-in entry is printed on `/api/auth/login` | docs/knowledge/driving-pragma-auth-from-a-validator.md:7 | `- '/api/auth/login'` | PASS |
| A08 | Row 11 | agent-browser opens at 1280 x 720 | .claude/settings.json:6 | `"AGENT_BROWSER_ARGS": "--window-size=1280,863"`. Measured here: 1280x577 without it, 1280x720 with it, and 1280x720 with `fr-FR,fr` for the documented two-flag form | PASS |
| A09 | Row 12 | The YouTube entry is printed on the frame's error | docs/knowledge/youtube-refuses-playback-to-the-session-egress.md:11 | `- 'solveSimpleChallenge is not defined'` | PASS |
| A10 | Row 13 | The report's table takes the line of code that sets the bound | .claude/agents/visual-validator.md:115 | "Bound, as the line of code that sets it, pasted with its `path:line`". The constant named is `INSPIRATION_NOTE_MAX_LENGTH = 2_048` (input-limits.core.ts:54), as the row says | PASS |
| A11 | Row 23 | The cost row | docs/features/meta/lessons-from-pr-603/cost.md:5 | `| #603 | fix | ...`. The amounts come from `get_session` and were not re-read | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <changed .ts, .tsx and .js files>` | exit 0, no output | PASS |
| B02 | No type assertion, no `any` | `grep -nw any <changed hooks, tests and rule>` and the diff read | no match; the diff adds no assertion | PASS |
| B03 | Standard 07, *A timer never sets React state* (added here) | read in full | `setPicked(reached);` inside `setInterval` at apps/mois-des-darons/site/src/components/molecules/slider-play.hook.ts:32. The file also carries `@FollowsBlueprint hook-timer-owned-by-handlers`, whose new usage sends a timer that changes what React shows to `useSettledValue`, which cannot hold a repeating step. The heading and the usage forbid a sound file. Introduced: this branch (the wording), pre-existing (the hook). Fix size: one line, naming the repeating timer that its element clears | FAIL (non-blocking) |
| B04 | Standards checklist, the other `reviewer` bullets | each changed source file read in full | no finding | PASS |
| B05 | Types and dead code | `pnpm --filter <pkg> run typecheck` for the five workspaces, `pnpm knip` | exit 0 for each typecheck; knip printed no finding | PASS |

## C. Tests pass

`<base>` is 4ce80aefed607684ed016370f6290a7b5d9bd8c3.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso/shared | `pnpm --filter @borso/shared exec vitest run --changed <base> --coverage --reporter=verbose` (settled-value.hook.test.ts, 2 tests) | 0 | PASS |
| C02 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed <base> --coverage --reporter=verbose` (43 files, 830 tests) | 0 | PASS |
| C03 | @borso-app/talos | same command (25 files, 248 tests) | 0 | PASS |
| C04 | @borso-app/archipel | same command (12 files, 321 tests) | 0 | PASS |
| C05 | @borso-app/mois-des-darons | same command (4 files, 64 tests) | 0 | PASS |
| C06 | root | `pnpm exec vitest run --changed <base> --reporter=verbose` (2 files, 23 tests, no-state-set-from-timer.test.js among them) | 0 | PASS |
| C07 | the four apps | e2e | not run: no api/ or domain/ file changed | PASS |
| C08 | pnpm-lock.yaml | Whole core suite of each app whose dependencies moved | none moved: the lockfile changes only the `packages/shared` importer, at versions the lockfile already held | PASS |
| C09 | touched workspaces | Each `*.utils.ts` has a sibling test | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 1. The search of Talos starts once the typing has stopped | None. `BrainSearch.tsx:57` now calls `settleLater` itself, and the branch deleted `debounced-value.hook.test.tsx`, which held this pairing (`toBe('week/')` before the delay). Probe: with `settleLater` replaced by `settleNow` in `BrainSearch.tsx`, so a request leaves at every letter, the whole Talos core suite passes (214 files, 1,888 tests). `BrainSearch.test.tsx` asserts only `maxLength`. With the call removed, two tests fail, so only the wait is unheld | FAIL (blocking) |
| D02 | 1. Each search field of Pragma starts once the typing has stopped | The hook is held by settled-value.hook.test.ts:19, `expect(result.current.settledValue).toBe('')`. Its use by each field is not: the same replacement, one field at a time, passes the related core tests of `AddSongForm`, `BarPlaceSearch`, `InspirationForm`, `RegistrationFollowUpSheet`, `SetlistSongPicker` and `SuggestSongField`. Only `SongSearch` fails one (SongEditForm.test.tsx:254). Pre-existing on `main`: this branch changes only their import | FAIL (non-blocking) |
| D03 | 1. They send nothing once their screen is closed | `it('leaves no timer behind when its component leaves the screen')` at packages/shared/settled-value/settled-value.hook.test.ts:28, `expect(vi.getTimerCount()).toBe(0)` (:32). Every field reads its search from this hook | PASS |
| D04 | 2. The undo shows for its window, then goes | `it('holds the offer for its duration, then drops it')` at timed-offer.hook.test.tsx:17, `expect(result.current.offered).toBeNull()` (:29), with 6,000 ms | PASS |
| D05 | 2. It starts again when a second song leaves | `it('restarts the window when a new offer replaces the old one')` at timed-offer.hook.test.tsx:32, `toBe('second')` (:46) | PASS |
| D06 | 2. It goes at once when it is used | `it('drops the offer at once when withdrawn, and no timer brings it back')` at timed-offer.hook.test.tsx:49, `toBeNull()` (:57, :61) | PASS |
| D07 | 2. *Copy* for 2 seconds, the playlist outcome for 5 | **structural:** `COPY_FEEDBACK_MS = 2000` (copy-text.hook.ts:4) and `PLAYLIST_OUTCOME_MS = 5000` (SetlistEditorPage.tsx:49), unchanged, passed to the hook D04 holds | PASS |
| D08 | 3. A refused play shows for 4 seconds | `it('shows a refusal live, then clears it once its time runs out, ...')` at refused-send.hook.test.tsx:70, `toBe('spot-taken@8')` one millisecond before `REFUSAL_SHOWN_MILLISECONDS` (:81), then `'none'` | PASS |
| D09 | 3. A second refusal starts its own 4 seconds | `it('keeps a second refusal live after the first one has timed out')` at refused-send.hook.test.tsx:99, `toBe('spot-taken@8')` (:113) | PASS |
| D10 | 4. A long press on a Talos row fires | `it('fires once the card is held for the whole delay, ...')` at press-gesture.hook.test.tsx:195, `toHaveBeenCalledOnce()` (:203) | PASS |
| D11 | 4. It opens nothing when the row leaves before the press ends | `it('does not fire when the card left the screen under the finger')` at press-gesture.hook.test.tsx:218, `not.toHaveBeenCalled()` (:224). Red with the `isConnected` line removed | PASS |
| D12 | Rows 01 and 02: the new unmount tests fail on the former hooks | Probed by putting each former version back: timed-offer.hook.test.tsx:70 and refused-send.hook.test.tsx:123 fail with `expected 1 to be +0`; D11 fails with one call | PASS |
| D13 | Row 01: the rule | `no-state-set-from-timer.test.js`, four `invalid` cases with `errors`, and one `valid` outside a site | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep per-process state? | `git diff --name-only <base>...HEAD -- "*.service.ts" "*.repository.ts" "*.controller.ts" "*/api/*" "*/domain/*"` prints nothing, and `grep -rnE '^(let|const) [a-zA-Z]+ = new (Map|Set)|^let '` over the changed hooks and rule finds nothing. The store is created per component by `useState(() => createSettledValue(...))` | PASS |

## Blocking findings

- D01 — No test holds that the Talos search waits for the typing to stop. This branch deleted the one that did, and `settleNow` in place of `settleLater` passes all 1,888 core tests.

## Non-blocking findings

- A03 — The dantotsu says no timer left sets React state, and `slider-play.hook.ts:30` does.
- B03 — The new heading of standard 07 and the blueprint's new usage forbid that same sound hook, which carries the blueprint's marker.
- D02 — Six of the seven Pragma search fields have no test that they wait. Pre-existing on `main`.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- The Pragma sign-in entry was printed on any `localhost:<port>/api/auth` command and is now printed on `/api/auth/login` alone. Is losing it on the other auth routes, such as password recovery, intended?
- The history figures of the dantotsu and the inventory (run 51980739745, the counts of log lines, the PR #235 and #327 story) were not re-read against GitHub.

## Verdict: FAIL
