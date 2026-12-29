# Technical validation — Large text is a share of the screen, in the nine applications

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (kaizen, by design)
- Branch: claude/lessons-from-pr-622
- Base: 4c9084de5e43d82908ef3dcaf59a44022661c97c
- Run at: 2026-12-28T06:15:08Z
- Round: 1
- Reviewed: 036657fbf8088ea49d011b1d813ed1ba62ad9cd5
- Touched workspaces: @borso-app/last-loop-lepin, @borso-app/borso-fr and @borso-app/mois-des-darons (their screen walks), root tooling (`scripts/`)

The previous report was a round 1 that passed, so this is a round 1 on the revision made since, five commits. Only behaviours 6, 7 and 14 and the inventory rows 27 and 28 are judged. The other rows stand in the earlier reports. No commit message dismisses a finding of the previous report, so there is no dismissal row. 1 use case routed to /visual-validation (behaviour 14, a layout); out of scope for this report. The walk of last-loop-lepin is the visual validator's, as the brief says.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 14, inventory row 27 | "`--leading-capitals` holds the line of every title in capitals that can wrap" (A03 of the previous report) | apps/last-loop-lepin/site/src/components/organisms/RunnerFocusCard.tsx:22 | `long: 'text-[13px] leading-capitals lg:text-[18px]'`. The regular name keeps `leading-tight`, 1.25, which is more than 1.16 | PASS |
| A02 | 14, the same rule on the stations' names | The names under the timeline, in capitals too, leave room for an accent | apps/last-loop-lepin/site/src/components/organisms/StationTimeline.tsx:29 | `regular: 'font-mono text-[11px] leading-tight short:leading-capitals'`, `long: 'font-display text-[11px] leading-capitals'`. By `grep`, no text that is `uppercase` and can wrap keeps `leading-[1.1]`. The two that keep it, `TeamRoster.tsx:21` and `PunchPanel.tsx:289`, are not in capitals | PASS |
| A03 | 6 | "as the floor of `clamp` or `max`, in `font-size` and in the short form of `font` alike" (A06 of the previous report) | scripts/check-stylesheet-contents.sh:310 | `max\(([^()]*(\([^()]*\))?[^()]*,[ _]*)?`. Probed on the pattern itself: `text-[max(9vw,_40px)]`, `font-size: max(calc(1vw + 1px), 40px)`, `font: 700 clamp(40px, 9vw, 60px)/1 serif`, `font: 700 max(9vw, 40px)/1.2 serif`, `[font:700_max(9vw,_40px)_serif]` and `font: 700 calc(40px)/1 serif` are refused | PASS |
| A04 | 6 | The check accepts a text that shrinks | scripts/check-stylesheet-contents.sh:310 | Same probe, 16 cases accepted, among them `font: 700 min(5vw, 40px)/44px serif`, `font-size: max(13px, min(5vw, 40px))`, `font: 700 16px/calc(24px) serif` and `font: 700 min(max(1vw, 2vw), 40px) serif` | PASS |
| A05 | 6 | "It reads the size written … as the floor of `clamp` or `max`", for rarer spellings | scripts/check-stylesheet-contents.sh:310 | **Failing case:** `font-size: max(1vw, calc(40px))`, `font-size: max(min(1vw, 3px), max(2vw, 1px), 40px)` and `font-size: max( 40px, 9vw)`, with a space after the parenthesis, pass the check. No site writes one, by `grep`. Introduced: pre-existing. Fix size: one line | FAIL (non-blocking) |
| A06 | Inventory row 28 | "`press`, `select` and `on` are steps of the walk that wait for their element" | scripts/screens/walk-screens.ts:107 | `page.locator(step.press).first().dispatchEvent('click')`, `.selectOption(step.option)`, and `.waitFor({ state: 'attached' })` before `page.evaluate(step.run)`. Probe in Chromium, deleted since: with an element added 1.5 s after the page opens, the three steps reach the state, and the old `run` without `on` fails. With no element at all, each says `finds no locator('#b').first()` | PASS |
| A07 | Inventory row 28 | "The same steps in borso.fr and Mois des darons" | apps/borso-fr/test/screens/screen-walk.ts:35, apps/mois-des-darons/test/screens/screen-walk.ts:127 and :886 | `{ press: 'button[aria-expanded]' }`, `on: 'dialog img'`, `{ select: 'select', option: 'member' }`. By `grep` on `querySelector` and `getElementById`, the other walks that look for an element wait in a loop of their own (`whenDrawn` in Talos, `playThrough` in Borsouvertures), but for `playMoves`, see Notes | PASS |
| A08 | 7 | "every application is clean", for the two walks this revision changes and this agent may run | `pnpm screens borso-fr`, `pnpm screens mois-des-darons` | `no defect on 47 screens and sheets, 282 measures`, `no defect on 205 screens and sheets, 6570 measures` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist | `RunnerFocusCard.tsx` and `StationTimeline.tsx` read in full, against every `reviewer` bullet; `walk-screens.ts` and `screen-walk.types.ts` read for the change | Class names only in the site. The two sizes of a name stay a lookup record, as `08-styling.md` asks. No finding | PASS |
| B02 | No `any`, assertions limited to `as const` and `as unknown` | `grep -nw any` on the changed `.ts` files, and the diff | No match, and no assertion added | PASS |
| B03 | Lint and types | `scripts/lint-repository.sh`, `pnpm exec tsc --noEmit -p .` | `[lint] clean: the repository`, and exit 0. Pre-push also passed the type check of the three applications | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | the three applications, core tests | `scripts/pre-push-passed.sh 4c9084de5e43d82908ef3dcaf59a44022661c97c` | 0, prints `tests-borso-fr tests-last-loop-lepin tests-mois-des-darons`, so the runs were skipped | PASS |
| C02 | root tooling | the same command | 0, prints `tooling` | PASS |
| C03 | root tooling | `pnpm exec vitest run scripts/check-stylesheet-contents.test.ts --reporter=verbose` | 0, 1 file and 35 tests passed | PASS |
| C04 | root tooling, in a browser | `pnpm exec vitest run --config vitest.screens.config.ts scripts/screens/walk-screens.browser.test.ts --reporter=verbose` | 0, 1 file and 28 tests passed | PASS |
| C05 | the check on the tree | `scripts/check-stylesheet-contents.sh` | 0 | PASS |
| C06 | the three applications | e2e | not run: no api/ or domain/ file changed | PASS |
| C07 | the three applications | Each `*.utils.ts` has its `*.utils.test.ts` | None missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 6: a floor in the short form of `font` | `refuses a large fixed text in %s`, scripts/check-stylesheet-contents.test.ts:81, `font:700 max(9vw, 40px)/1 serif`, held by `expect(status).toBe(1)` | PASS |
| D02 | 6: `calc` alone in the short form | the same test, line 82, `font: var(--w) calc(40px) serif`, held by `expect(status).toBe(1)` | PASS |
| D03 | 6: a floor written second in a class (D03 of the previous report) | the same test, line 85, `text-[max(9vw,_40px)]`, held by `expect(status).toBe(1)` | PASS |
| D04 | 6: a floor after a calculation | the same test, line 86, `font-size:max(calc(1vw + 1px), 40px)`, held by `expect(status).toBe(1)` | PASS |
| D05 | 6: a text that shrinks stays accepted | `accepts %s`, scripts/check-stylesheet-contents.test.ts:100, with `text-[max(13px,min(5vw,40px))]` and `[font:700_min(5vw,_40px)_serif]`, held by `expect(…status).toBe(0)` | PASS |
| D06 | Inventory row 28: `press`, `select` and `on` wait for their element | (none found). `walk-screens.browser.test.ts` uses a text step and a bare `run`, never the three new ones. **Failing case:** take the `waitFor` out of `walk-screens.ts:113`, and the 28 tests stay green while a step with `on` throws on a late element, the defect row 28 closes. Read from the cases, not run. The code itself works, see A06. Fix size: one file, one case per step on an element added late | FAIL (non-blocking) |
| D07 | 14: the accents stay clear of the line above | A layout only a browser shows | routed to `/visual-validation` |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Database and API state | Does this diff write any? | `git log --stat` over the five commits lists no file under an `api/` or a `domain/`, and no service, repository or controller | PASS |

## Blocking findings

None.

## Non-blocking findings

- A05 — A floor held in a `calc`, after two calculations, or after a space inside the parenthesis still passes the check.
- D06 — No test holds that `press`, `select` and `on` wait for their element.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- `playMoves` in `apps/borsouvertures/test/screens/steps.fixture.ts:106` calls `findProps(…).onMove(move)` at once, and `findProps` returns `null` when the board is not drawn. Can that walk fail now and then as Last Loop's did? This revision does not touch it, and no such failure was seen here.
- The friction log says the longest names of the walk hold no capital with an accent, so a clean walk of Last Loop does not prove behaviour 14. Does the visual validation look at such a name on the focus card and the timeline?

## Verdict: PASS
