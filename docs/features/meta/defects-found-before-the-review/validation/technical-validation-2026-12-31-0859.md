# Technical validation — Defects found before the review

- Spec: [`../inventory.md`](../inventory.md)
- Plan: none (kaizen sweep)
- Branch: claude/quirky-darwin-wbesov
- Base: 4adfcfe08d0fb10cc11ecbb60e8fd66f8c4b18c7
- Run at: 2026-12-31T09:12:00Z
- Round: 1
- Reviewed: 6b4fbe637d1a06d052114951fa886e046ce3b81a
- Touched workspaces: @borso-app/last-loop-lepin, @borso-app/pragma, @borso-app/talos, @borso-app/archipel, @borso-app/mois-des-darons, @borso-app/borso-fr, @borso-app/skull-king, @borso-app/borsouvertures, @borso-app/banana-rush, @borso/shared, root tooling (`scripts/`, `lint-rules/`, `.claude/`), `docs/`

This is a round 1 on the revision made since [`0658`](./technical-validation-2026-12-30-0658.md), a round 2 that failed. It reads `4adfcfe08..6b4fbe637`, with no merge in it. The other rows of the inventory stand in the earlier reports. No commit message dismisses a finding of `0658`, so its blocking findings are checked again below.

The inventory sends two parts of this revision to their own specs: [`sends-that-carry-their-subject`](../../sends-that-carry-their-subject/spec/spec.md) (row 09) and [`bottom-bars-placed-by-css`](../../../pragma/bottom-bars-placed-by-css/spec/spec.md) (row 10). The rows come from them, with the files taken from the diff. The kaizen workflow and its page have no spec. Their claims come from `.claude/workflows/README.md`.

All five blocking cases of `0658` are fixed. `pinned` fails in three other places, and the kaizen workflow loses a friction in one case. The figures on `visualViewport` were measured in Chromium with `offsetTop` and `height` replaced, as `bottom-bars.browser.test.ts` does. No iPhone was driven.

0 use cases routed to /visual-validation; out of scope for this report.

## A. Correctness vs spec

`organisms/` stands for `apps/last-loop-lepin/site/src/components/organisms/`.

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Sends, Decided | "The alert holds one refusal per write, each with its own reason, and computes its names and its shared reason from them" | organisms/send-refusal.core.ts:17 | `about: [...new Set(refusals.map(({ name }) => name))], refusals,` and `isReasonShared ? first.reason : 'registration.error.generic'` | PASS |
| A02 | Sends, behaviour 18 | A name leaves when the follow of that runner is sent again | organisms/follow-stars.hook.ts:32 | ``about: { fact: `follow:${runner.slug}`, name: runner.displayName }`` | PASS |
| A03 | Sends, behaviour 20 | An entry without an account keeps its refusal while another one is written | organisms/RegistrationsPanel.tsx:90 | ``about: { fact: `registration:${requestId}`, name }`` | PASS |
| A04 | Sends, Decided | "Correcting an address takes off the refusal of the former address alone" | organisms/PasswordResetForm.tsx:68 | `const factBefore = selectPasswordFact(field.state.value); onFailureChange((shown) => dropRefusal(shown, factBefore));` | PASS |
| A05 | Sends, Decided | The confirmation, the withdrawal and the catch-up of one runner count as one write | organisms/DidNotFinishPanel.tsx:68, :100 | ``fact: `standing:${entry.runner.slug}` `` and ``fact: `standing:${confirmed.runner.slug}` `` | PASS |
| A06 | Sends, behaviour 20 | "A name leaves when the same write of the same row is sent again" | organisms/punch-panel.core.ts:313 | `selectMarkFact` leaves the loop out: `` `passage:${stationId}:${runnerSlug}` ``, though the write carries `loopIndex` (PunchPanel.tsx:165). **Failing case, run on `sendAbout`:** Alice's passage at `top` in loop 3 is lost → « Alice · Pas de connexion. Réessaie. ». Her passage at `top` in loop 4 is recorded → no alert, and loop 3 was not recorded. The organiser has had a whole loop to see the alert, and the panel no longer offers loop 3, hence the type. Introduced: this branch. Fix size: one file | FAIL (non-blocking) |
| A07 | Bars, behaviours 1 and 2 | The tab bar and the page actions stay at the bottom whatever `visualViewport` reports | packages/shared/page-slide/page-slide.core.ts:10, packages/shared/styles/pinned.css:28 | `if (area.scale !== 1) return 0; return Math.min(Math.max(area.offsetTop, 0), Math.max(layoutHeight - area.height, 0));` | PASS |
| A08 | Bars, behaviour 4 | A sheet pads above the keyboard only while a field is typed in, by the height of React Aria | apps/pragma/site/src/components/molecules/sheet.variants.ts:6 | `'while-typing:pb-[calc(100dvh-var(--visual-viewport-height,100dvh))] '` | PASS |
| A09 | Bars, behaviour 7 | "In every site, an element held on the screen is `pinned` and takes the slide of the page back" | apps/borso-fr/site/src/art/mondrian/main.tsx; apps/borso-fr/site/index.html:41, :103 | Two pages of Borso.fr do not. **Failing cases, measured at 375 x 682 with `offsetTop` 79 and `height` 430.** (1) `/art/mondrian/`: its button is `pinned top-4` (App.tsx:27), but this page has its own entry, which never calls `followPageSlide`. `--page-slide` stays empty and the button goes from 16-60 px to -63 to -19 px, off the glass. (2) `/`: the menu button is `class="group fixed top-6 right-6 …"` in `index.html`. The page reads `--page-slide: 0 79px` and the button still goes from 24-68 px to -55 to -11 px. The menu itself (:103) is `fixed` too. The spec names one exception, `StudioRail.tsx`. Introduced: pre-existing slide, the claim is of this branch. Fix size: two files | FAIL (blocking) |
| A10 | Bars, behaviour 7 | The slide is taken back without moving a field away while it is typed in, as `pinned` does with `@variant while-typing { translate: none; }` | packages/shared/styles/pinned.css:42 | `:modal { --slide-taken-back: initial; translate: var(--page-slide, none); }` has no `while-typing` case, so a modal that is not `pinned` follows the glass over a real keyboard. **Failing case, measured on Skull King**, whose `Sheet.tsx:22` is not `pinned`: « Compte », « Créer un compte », focus the name, keyboard of 300 px, page slid by 70 px. The glass shows 0 to 382 px. The field is at 380-432 px, under the keyboard. With that `translate` removed it is at 310-362 px, visible. The same with 270 px (380-432 of 412, against 340-392) and 336 px (380-432 of 346, against 274-326). `PirateSheet.tsx:79`, which renames a player, uses the same sheet and was not run. Introduced: this branch. Fix size: one file | FAIL (blocking) |
| A11 | Bars, behaviour 7 | A full-width bottom bar is hidden while typing, "except the quick add bar of Talos" | archipel BottomNavigation.tsx:19, last-loop-lepin NavigationBar.tsx:172, mois-des-darons NavigationBar.tsx:55, pragma ConcertTicket.tsx:52, talos BottomTabBar.tsx:40 | Each holds `while-typing:hidden`, `max-lg:while-typing:hidden` in Mois des darons. `ToastViewport.tsx:21` of Talos is a second exception, with a reason on its line, that the spec does not name (see Notes) | PASS |
| A12 | Bars, behaviour 8 | `oxlint` refuses `fixed` and any layout read from `visualViewport` in a site | .oxlintrc.json, lint-rules/fixed-is-pinned.js:37, lint-rules/no-visual-viewport-in-layout.js:39 | `"files": ["apps/*/site/**/*.{ts,tsx}", "packages/shared/**/*.{ts,tsx}"]`. It reads no HTML, which is how case 2 of A09 passed | PASS |
| A13 | Bars, behaviour 8 | "A site that never calls `followPageSlide` is refused by `scripts/gates/stylesheet-contents.gate.ts`" | scripts/gates/stylesheet-contents.gate.ts:197 | `list(/^apps\/[^/]+\/site\/src\/main\.tsx$/u)` reads one entry per application. **Failing case:** Borso.fr builds three React entries (`rollupOptions.input` of its `vite.config.ts`). `src/art/mondrian/main.tsx` holds a `pinned` element, never makes the call, and the gate passes on this commit. Introduced: this branch, the older call has the same hole. Fix size: one line and the entries it then names | FAIL (blocking) |
| A14 | Inventory row 10 | dantotsu: the-tab-bar-moved-by-the-script-that-placed-it | docs/dantotsus/the-tab-bar-moved-by-the-script-that-placed-it.md, *Eradication* | "No site can place an element from the height iOS announces, nor write `fixed`" and "One element keeps `fixed`, `StudioRail.tsx`". `index.html` of Borso.fr writes it four times, `art/mondrian/index.html:20` and `borsouvertures/site/index.html:19` once each, `les-filles.html` twice. The search it quotes covers `apps/*/site/src` alone. Fix size: one file, with A09 | FAIL (non-blocking) |
| A15 | Workflows README | "An analyst who finds two causes keeps one and hands the other frictions to a new analyst" | .claude/workflows/kaizen.js:197 | `.filter(({ slug }) => !folders.has(slug))` drops a group whose slug is taken, while `given` (:202) still takes its frictions off the analyst. **Failing case, run:** group `bar` holds `f1` and `f2`, group `list` holds `f3`. The analyst of `bar` hands `f2` over as `list`, or as `bar` → no agent analyses `f2`, the build of `bar` does not name it, `stuck` is empty and the outcome is `ready-for-the-operator`. With the slug `other`, `f2` gets its analysis. `openFolder` (:185) already renames a taken slug, so the filter is not needed for that. Introduced: this branch. Fix size: one line | FAIL (blocking) |
| A16 | Workflows README | One challenge, one correction, one repair, and a group set aside goes in `stuck` with its reason | .claude/workflows/kaizen.js, `build` | `for (let round = 1; round <= BUILDS; round += 1)` with `BUILDS = 2`, then `return { reason: 'refused twice by the tester', broken, disagreements }` | PASS |

## Findings of the previous report

| # | Row of `0658` | Fixed by | Verdict |
|---|---|---|---|
| R01 | A02, D09: an interrupted punch is forgotten | `d5a0eb949` organisms/send-refusal.core.ts:61, `'self-punch.interrupted'`. The test at send-refusal.core.test.ts:149 is red without the line | PASS |
| R02 | A03, D10: a final refusal joined to a lost one stays | `d5a0eb949` organisms/send-refusal.core.ts:72, the filter reads the reason of each refusal. The test at send-refusal.core.test.ts:165 is red when it keeps all | PASS |
| R03 | A04, D11: one password has two names | `d5a0eb949` organisms/PasswordResetForm.tsx:43, `fact: selectPasswordFact(typedEmail)` in the view and in the sheet. The test at RegistrationsPanel.test.tsx:229 refuses it in the view, sets it in the sheet, and reads only the refund. The other order goes through the same key | PASS |
| R04 | A05, D12: a new password erases a refused refund | `d5a0eb949` the facts `password:` and `registration:` differ. Tests at RegistrationsPanel.test.tsx:229 and send-refusal.core.test.ts:160 | PASS |
| R05 | A06, D13: two entries « Sans compte » share one refusal | `d5a0eb949` organisms/RegistrationsPanel.tsx:90. The test at RegistrationsPanel.test.tsx:254 is red when the fact is the name | PASS |
| R06 | A10 (non-blocking): typing takes off a final refusal | `d5a0eb949` `dropRefusal`, send-refusal.core.ts:44, takes one fact off and judges no reason | PASS |
| R07 | B01 (non-blocking): the blueprint of `sendAbout` was false | `d5a0eb949` "A new send takes off the refusal of its own fact and every final one", organisms/send-about.utils.ts | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist, 13: "a library the diff adds has an ADR that shows each row of the threshold" | the ADR read against the eight rows of the standard | `Passes standard 13 \| ✓ both rows checked` at docs/adr/2026-12-30T1815-shiki-and-diff2html-draw-the-code-of-a-kaizen-page.md. It gives the versions and the licence, and shows neither age, install script, vulnerabilities nor downloads. Read here: `shiki` 4.8.2 and `diff2html` 3.8.22 were published on 2026-12-22, eight days before the commit, both MIT with a public repository. No high or critical advisory of `pnpm audit` comes through them. Introduced: this branch. Fix size: one file | FAIL (non-blocking) |
| B02 | Standards checklist, 12: "the reason on a disable comment is a claim about that line which a reader can check" | each comment the diff adds | `-- holds the field being typed in` (TodoQuickAdd.tsx:36), `-- listens to the resize alone and reads no figure` (keyboard-reveal.adapter.ts:12, :34), `-- reports a misplaced element to Sentry and places none` (screen-placement.adapter.ts:43), `-- the one reader of the slide, which pinned takes back` (page-slide.setup.ts:20) | PASS |
| B03 | Standards checklist, the other `reviewer` bullets | the source files whose logic changed, read by their diff and around it. In the files where `fixed` became `pinned`, that line alone | The page slide splits its calculation in `.core.ts` and its listeners in `.setup.ts`. The new functions of Last Loop are pure and sit in `.core.ts` | PASS |
| B04 | Assertions are `as const` or `as unknown`, and no `any` | `grep -nw any` on the changed source files with logic, and the diff read | No `any`, and only `as const` added | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | the nine applications, core | `scripts/pre-push-passed.sh 4adfcfe08d0fb10cc11ecbb60e8fd66f8c4b18c7` printed `tests-archipel tests-banana-rush tests-borso-fr tests-borsouvertures tests-last-loop-lepin tests-mois-des-darons tests-pragma tests-skull-king tests-talos`, with each `typecheck-*`, `oxlint`, `knip` and `architecture-externals` | 0 | PASS |
| C02 | @borso/shared and root tooling | the same command printed `tests-shared` and `tooling` | 0 | PASS |
| C03 | e2e | not run: no api/ or domain/ file changed | – | PASS |
| C04 | @borso-app/pragma, the browser file the diff changes | `pnpm exec vitest run --config vitest.browser.config.ts browser/bottom-bars.browser.test.ts --reporter=verbose`, 12 tests | 0 | PASS |
| C05 | `pnpm-lock.yaml` | The diff changes no importer of an application, only the root one. No application's dependencies moved, so no run without `--changed` is owed | – | PASS |
| C06 | `*.utils.ts` | Each one beside the changed files of Last Loop, Pragma, Talos and `packages/shared` has its test, by a search | 0 | PASS |

## D. Test coverage of spec

"Red" means the test failed when the line it holds was changed here.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Sends 20: a refused refund stays while a new password of the same runner is saved | `it('keeps a lost refund of a runner while a new password of the same runner is saved')`, RegistrationsPanel.test.tsx:229, `toBe('Alice Martin · Pas de connexion. Réessaie.')` | PASS |
| D02 | Sends 20: an entry without an account keeps its refusal while another is written | `it('keeps the lost write of an entry without an account while another such entry is written')`, RegistrationsPanel.test.tsx:254, `expect(alert.isConnected).toBe(true)`. Red with the name as fact | PASS |
| D03 | Sends, Decided: every sentence that asks to try again stays, `Punch interrupted.` included | `it('knows every sentence of a send that asks to try again')`, send-refusal.core.test.ts:140, and `it.each(…)('keeps %s while another fact is sent')`, :149, `toEqual(shown)`. Red without the line | PASS |
| D04 | Sends, Decided: a final refusal leaves at the next send, even beside a lost one | `it('leaves out a refusal no new try would change, even beside a lost one')`, send-refusal.core.test.ts:165, `toEqual(show(lost))`. Red when the reason is not read | PASS |
| D05 | Sends, Decided: correcting an address takes off that address alone | `it('takes off one fact, and leaves a final refusal and a failure without a subject')`, send-refusal.core.test.ts:98, `toEqual(show(final))` | PASS |
| D06 | Bars 1 and 2: the bars stay in seven states, after a return and through a rotation | `it.each(…)('stay at the bottom of the screen under %s')`, bottom-bars.browser.test.ts:135, `expect(await readBars(page)).toEqual(BARS_IN_PLACE)` | PASS |
| D07 | Bars 1: a pinch zoom moves nothing | `['a pinch zoom', { offsetTop: 120, height: 341, scale: 2 }, 682, 0]`, page-slide.core.test.ts, `expect(readPageSlide(area, layoutHeight)).toBe(slide)` | PASS |
| D08 | Bars 3: both bars are hidden while typing, then come back | `it('are hidden while a field is typed in, then come back at the bottom')`, bottom-bars.browser.test.ts:143, `expect(await bars.count()).toBe(0)` | PASS |
| D09 | Bars 4: a sheet leaves no blank once the field is left | `it('leave no blank under a sheet once the keyboard of an iPhone closes')`, :183, and `it('leave a sheet its whole height unless a field is typed in')`, :203, `expect(await readSheetPadding(page)).toBe('0px')` | PASS |
| D10 | Bars 7: an element held on the screen takes the slide back, in every site | Pragma alone is measured. No test opens Borso.fr with a slid page, and the case is A09 | FAIL (blocking) |
| D11 | Bars 7: a modal that is not `pinned` keeps its field above the keyboard | (none found) No test reads the `:modal` rule of `pinned.css`. The case is A10 | FAIL (blocking) |
| D12 | Bars 7: a full-width bottom bar without `while-typing:hidden` is refused | `lint-rules/fixed-is-pinned.test.js`, the two `errors: shownWhileTyping` cases | PASS |
| D13 | Bars 8: `fixed` and `visualViewport` are refused | `fixed-is-pinned.test.js`, four `errors: fixed` cases, and `no-visual-viewport-in-layout.test.js`, eight invalid cases | PASS |
| D14 | Bars 8: a site that never calls `followPageSlide` is refused | `it('refuses an application that never starts what its classes need')`, stylesheet-contents.gate.test.ts:36, `toContain('main.tsx never calls followPageSlide')`. It gives the gate one entry at the usual path. The second entry of A13 is not covered | FAIL (blocking) |
| D15 | Workflow: a second cause handed over gets its analysis | `it('hands over a second cause found inside one friction')`, kaizen-workflow.test.ts:203, `expect(labels).toContain('Test list 1')`. Its challenger leaves one group, so the slug `list` is free. A taken slug, the case of A15, has no test | FAIL (blocking) |
| D16 | Workflow: one agent that dies, or a solution refused twice, does not stop the others | `it.each(…)('carries the others to the end when %s gives no answer')` and `it('leaves out a solution refused twice, and builds the others without its commits')`, `stuck: [{ subject: { slug: 'bar' }, reason: 'refused twice by the tester' }]` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep state on a server? | No. `git diff --stat` lists no `*.service.ts`, `*.repository.ts` or `*.controller.ts`, and no file under an `api/` | PASS |

## Blocking findings

- A09, D10 — On the Mondrian page and on the home page of Borso.fr, the button held at the top still slides off the screen.
- A10, D11 — In Skull King, the name of a new account is typed under the keyboard, because the sheet now follows the slide of the page.
- A13, D14 — The gate reads one entry per application, so the Mondrian page passes without `followPageSlide`.
- A15, D15 — A friction handed over under a slug already taken is analysed by nobody, and the run says nothing.

## Non-blocking findings

- A06 — A lost passage at a station leaves the alert when the same runner passes there in a later loop.
- A14 — The dantotsu says no site can write `fixed`, and four HTML files of two sites do.
- B01 — The ADR of Shiki and diff2html does not show the rows of the threshold.

## Notes

- A09, A13 and A14 share one cause: `src/main.tsx` and `.tsx` files were taken for the whole site. Borso.fr has five HTML pages, three of them with a React entry.
- A10 was measured with the slide that shows the field 20 px above the keyboard. Question: how far does iOS slide the page for this sheet? It does not change the finding, because the rule cancels any slide.
- The spec of the bars is incomplete on one point: Talos's `ToastViewport` stays while a field is typed in, with its reason on the line, and behaviour 7 names the quick add bar alone.
- The inventory is incomplete: no row or behaviour covers the kaizen workflow, `scripts/kaizen/kaizen-page.ts` or the two libraries.
- Question on A06: a punch at the finish has the same shape, but its write carries no loop, so sending it again is the same write. Is losing the alert of an earlier loop wanted there?
- The probes ran in this worktree. Every file was put back and the probe files were deleted.
- Mutation was not run, because the session and CI run it.

## Verdict: FAIL
