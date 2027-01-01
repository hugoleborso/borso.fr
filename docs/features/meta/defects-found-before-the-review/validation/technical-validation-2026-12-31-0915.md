# Technical validation — Defects found before the review

- Spec: [`../inventory.md`](../inventory.md)
- Plan: none (kaizen sweep)
- Branch: claude/quirky-darwin-wbesov
- Base: 4adfcfe08d0fb10cc11ecbb60e8fd66f8c4b18c7
- Run at: 2026-12-31T09:22:10Z
- Round: 2
- Reviewed: b5c217b204efdb3996c5a857277edd8021f6c0ca
- Touched workspaces: @borso-app/borso-fr, @borso-app/borsouvertures, @borso-app/last-loop-lepin, @borso-app/pragma, @borso/shared, root tooling (`scripts/`, `.claude/`), `docs/`

This is round 2 after [`0859`](./technical-validation-2026-12-31-0859.md). It reads `6b4fbe637..b5c217b20`, one commit with no merge. The other rows of the inventory stand in the earlier reports.

The four blocking causes of `0859`, held in eight rows, are fixed. Its three non-blocking findings were corrected too, one of them with a row missing. The commit adds inventory row 23 and behaviours 13 and 14, so those have rows in A and D.

"Red" means the test or the gate failed here when the fix it holds was undone. The figures on a slid page were measured in Chromium on production builds, at 375 x 682, with `offsetTop` and `height` replaced and the page moved as WebKit does. No iPhone was driven.

0 use cases routed to /visual-validation; out of scope for this report.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Inventory row 23 | "`.claude/workflows/kaizen.js`, its page in `scripts/kaizen/`, drawn with the two libraries of the ADR of 2026-12-30" | scripts/kaizen/kaizen-page.core.ts:1 | `import { html as drawDiff } from 'diff2html';`, and Shiki paints through `paintCode`. The three files and the ADR exist | PASS |
| A02 | Behaviour 13 | One analysis, one challenge, one correction with its build, one test by another agent | .claude/workflows/kaizen.js:207, :253 | `analyse` asks `Analyse` then `Challenge` once each. `build` asks `Implement` then `Test`, two separate `ask` calls, with `BUILDS = 2` for the one repair | PASS |
| A03 | Behaviour 13 | "A subject set aside never holds the others back, and each friction ends in a piece or in `stuck`" | .claude/workflows/kaizen.js:196, :310 | `const others = handedOver.map((other) => {` drops no group any more, and `stuck.push({ ...result, subject })`. See Notes for a run whose grouping agent dies | PASS |
| A04 | Behaviour 14 | Each cause with its code cut from git, the root at both ends of the chain, each disagreement shown | scripts/kaizen/kaizen-page.core.ts, `renderCause` | `` return `${cause}${toSettle}<h4>Pour reproduire</h4>… `` then `` ${rows.join(why)}${why}${cause} `` | PASS |
| A05 | Bars, behaviour 7, amended | "`les-filles.html` keeps two `fixed` decorations, on a page with no text field" | apps/borso-fr/site/family/les-filles.html:71, :89 | `.poop` and `.burst`, both `pointer-events: none`. A search finds no `input`, `textarea` or `contenteditable` in the page | PASS |
| A06 | Bars, behaviour 8, amended | "`fixed` in a class of an HTML page, and a `main.tsx` that never calls `followPageSlide`, are refused" | scripts/gates/stylesheet-contents.gate.ts:171, :206 | `list(/^apps\/[^/]+\/site\/src\/(?:.+\/)?main\.tsx$/u)` and `listFixedClassFindings`. Both defects were planted in Borso.fr and the gate refused each | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A09: two pages of Borso.fr let their button slide off the screen | `b5c217b20` apps/borso-fr/site/src/art/mondrian/main.tsx:39 and apps/borso-fr/site/index.html:41. Page slid by 79 px: the button of `/art/mondrian/` stays at 16 to 60 px, the menu button of `/` at 24 to 68 px, and the menu at 0 to 682 px | PASS |
| R02 | A10: the name of a new Skull King account is typed under the keyboard | `b5c217b20` packages/shared/styles/pinned.css:47. The dialog has `translate: none` while the field is typed in. Measured from the top of the glass, the field is at 310-362 px of 382 with a 300 px keyboard, 340-392 of 412 with 270, and 274-326 of 346 with 336. Once the field is left, the dialog follows the glass again. `PirateSheet` uses the same `Sheet` | PASS |
| R03 | A13: the gate reads one entry per application | `b5c217b20` scripts/gates/stylesheet-contents.gate.ts:206. Without the call in the Mondrian page, the gate answers `art/mondrian/main.tsx never calls followPageSlide()`. The third entry, `12-travaux/main.tsx`, makes the call too | PASS |
| R04 | A15: a friction handed over under a taken slug is analysed by nobody | `b5c217b20` .claude/workflows/kaizen.js:196, the filter is gone and `openFolder` renames the slug | PASS |
| R05 | D10: no test holds the slide in every site | `b5c217b20` the lint rule reads `.tsx`, and the gate now reads each HTML page and each `main.tsx`. Pragma's browser test measures the effect | PASS |
| R06 | D11: no test reads the `:modal` rule | `b5c217b20` `it('leave a dialog where iOS slid it while its field is typed in')`, bottom-bars.browser.test.ts:203, `expect(await readTranslation()).toBe('none')`. Red | PASS |
| R07 | D14: the second entry has no test | `b5c217b20` `it('refuses a second entry that never starts what its classes need')`, stylesheet-contents.gate.test.ts:45, `toContain('art/main.tsx never calls followPageSlide')`. Red | PASS |
| R08 | D15: a taken slug has no test | `b5c217b20` `it.each(['bar', 'list'])('analyses a cause handed over under the taken name %s')`, kaizen-workflow.test.ts:217, ``toContain(`Test ${slug}-bis 1`)``. Both cases red | PASS |
| R09 | A06 (non-blocking): a lost passage leaves the alert at the next loop | `b5c217b20` punch-panel.core.ts:320, `` `passage:${mark.stationId}:${String(mark.loopIndex)}:${mark.runnerSlug}` ``. The write and its undo both carry the loop | PASS |
| R10 | A14 (non-blocking): the dantotsu says no site writes `fixed` | `b5c217b20` the entry names `StudioRail.tsx` and `les-filles.html`, and its search reads HTML. The HTML files `0859` named are corrected or listed. See Notes for one more `fixed` its search prints | PASS |
| R11 | B01 (non-blocking): the ADR does not show the rows of the threshold | `b5c217b20` see B01 below | FAIL (non-blocking) |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist, 13: "a library the diff adds has an ADR that shows each row of the threshold" | the new table read against the eight rows of the standard, and each figure read again on npm | Seven rows are there and true: both versions of 2026-12-22, MIT, public, no install script, no high or critical advisory through either, 46,238,464 and 471,206 downloads. The first row, *Name*, is missing from docs/adr/2026-12-30T1815-shiki-and-diff2html-draw-the-code-of-a-kaizen-page.md:21. Introduced: this branch. Fix size: one line | FAIL (non-blocking) |
| B02 | Standards checklist, the other `reviewer` bullets | the source the fix changed | `selectMarkFact` takes `PunchedRunner \| PassedStation`, so a passage without its loop does not compile. It stays pure, in `.core.ts`. The two entries copy the calls of `src/main.tsx` | PASS |
| B03 | Assertions are `as const` or `as unknown`, and no `any` | `grep -nw any` and `grep ' as '` on the changed source | `any` only in a sentence of `kaizen.js:5`. One `as const`, stylesheet-contents.gate.ts:183 | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | the nine applications, core | `scripts/pre-push-passed.sh 6b4fbe637d1a06d052114951fa886e046ce3b81a` printed `tests-archipel tests-banana-rush tests-borso-fr tests-borsouvertures tests-last-loop-lepin tests-mois-des-darons tests-pragma tests-skull-king tests-talos`, with each `typecheck-*`, `oxlint`, `knip` and `architecture-externals` | 0 | PASS |
| C02 | @borso/shared and root tooling | the same command printed `tests-shared` and `tooling` | 0 | PASS |
| C03 | root tooling, the tests of the fix | `pnpm exec vitest run scripts/kaizen-workflow.test.ts scripts/gates/stylesheet-contents.gate.test.ts scripts/gates/planted-defects.test.ts scripts/kaizen --reporter=verbose`, 240 tests in 7 files | 0 | PASS |
| C04 | every gate on this commit | `node --import ./scripts/typescript-resolve.mjs scripts/gates/run.ts`, `[stylesheet-contents] 4187 read, 4187 hold` | 0 | PASS |
| C05 | @borso-app/pragma, the browser file the fix changes | `pnpm --filter @borso-app/pragma exec vitest run --config vitest.browser.config.ts browser/bottom-bars.browser.test.ts --reporter=verbose`, 13 tests | 0 | PASS |
| C06 | e2e | not run: no api/ or domain/ file changed | – | PASS |
| C07 | `*.utils.ts` | Each one in Borso.fr, Borsouvertures, Last Loop, Pragma and `packages/shared` has its test beside it, by a search | 0 | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Behaviour 13: one analysis, one challenge, one build and one test per subject | `it('challenges the groups, then gives each group two agents, one build after the other')`, kaizen-workflow.test.ts:115, `expect(labels).toEqual([…'Analyse bar', … 'Challenge bar', … 'Implement bar 1', 'Test bar 1', …])` | PASS |
| D02 | Behaviour 13: a subject set aside holds nobody back | `it.each(…)('carries the others to the end when %s gives no answer')`, kaizen-workflow.test.ts:238, `pieces: [{ piece: '/work/list/kaizen.json' }], stuck: [{ subject: { slug: 'bar' }, reason: 'no answer' }]` | PASS |
| D03 | Behaviour 13: each friction ends in a piece or in `stuck` | the two cases of R08 for a friction handed over, and `it('gives a friction no group took an analysis of its own')`, kaizen-workflow.test.ts:148 | PASS |
| D04 | Behaviour 14: the code of each cause is cut from git | `it('fills the shell of the repository with code cut from git')`, kaizen-page.test.ts:60, `toContain('<b>package.json:2</b>')`, and `it('refuses a piece whose snippet git does not hold')`, :74, `expect(status).toBe(1)` | PASS |
| D05 | Behaviour 14: the root is on top and at the bottom of the chain | `it('shows the root on top and again as the last link, and the trigger above the chain')`, kaizen-page.core.test.ts:191, `toMatch(/parce que<\/div><div class="root">$/u)` | PASS |
| D06 | Behaviour 14: a disagreement is shown | `it('shows each disagreement left with the challenger, right under the root')`, kaizen-page.core.test.ts:201, `toContain('…Désaccord avec le relecteur, à trancher…')` | PASS |
| D07 | Bars 8: `fixed` in a class of an HTML page is refused | `it.each(['fixed top-6', 'group fixed', 'block lg:fixed', '!fixed', 'fixed! top-0'])('refuses class="%s" in an HTML page, on its line')`, stylesheet-contents.gate.test.ts:50, `toContain('index.html:2')`. The next case accepts `pinned`, `table-fixed` and `bg-fixed` | PASS |
| D08 | Sends 20: a lost passage keeps its alert when the runner passes the same station in a later loop | `it('tells a punch from a passage, and one station from another')`, punch-panel.core.test.ts:405, `toBe('passage:top:3:alice')` and `toBe('passage:top:4:alice')`. Red | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the fix write to a database or keep state on a server? | No. `git diff --name-only` limited to `*.service.ts`, `*.repository.ts`, `*.controller.ts`, `apps/*/api` and `apps/*/domain` prints nothing | PASS |

## Blocking findings

None.

## Non-blocking findings

- B01, R11 — The threshold table of the Shiki and diff2html ADR misses the row *Name*.

## Notes

- Question on behaviour 13: when the agent that groups dies, the run returns `stopped` at `Group` with its reason, and no `stuck` list. The run says it stopped, so no friction is lost in silence. Should the sentence say so?
- The commit also starts `keepLargeTextInItsBox` on the Mondrian and twelve labours pages, which the commit message does not name. The gate asks for both calls. Measured at 375, 812 and 1440 px wide, it resized no text there and neither page scrolls sideways.
- The dantotsu still says no site can write `fixed`. Its search also prints `position: 'fixed'` at apps/borsouvertures/site/src/lib/motion.setup.ts:20, which no gate reads. It is the copy of a card or of points, laid for one animation where its original stands in the page. It is not held on the screen, so it moves with the page as it should. Should the entry name it?
- Outside this diff, `pnpm audit --audit-level=high` names `ws` 8.23.2 in several applications, and `cross-spawn` and `js-yaml` in the tooling. None comes through Shiki or diff2html. Does a pull request already raise them?
- The figures of inventory row 23 (20 kaizens, one accepted) come from the operator's comments and were not checked.
- Each probe put its file back, and `git status` was clean before this report. Mutation was not run, because the session and CI run it.

## Verdict: PASS
