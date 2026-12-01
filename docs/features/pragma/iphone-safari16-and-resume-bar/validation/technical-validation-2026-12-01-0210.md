# Technical validation — pragma shows its colours on Safari 16 and keeps its bottom bars in place after an app switch

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: absent (Tier 1 chained task)
- Branch: fix/pragma-iphone-black-screen-and-bar
- Base: 9be65899ed1150b97130829db8c35424b22f9e0e
- Run at: 2026-12-01T02:09:00Z
- Round: 2
- Reviewed: 2d93a0de1fbf9d82640c35fb3dfff1aed10f7bac
- Touched workspaces: @borso-app/pragma

Round 2 reads only `git diff 5f7ac664..2d93a0de`. That range holds two commits. `939e9fdf` adds two friction lines to the kaizen log. `2d93a0de` fixes the three round-1 blocking findings (A03, C03, D09). It touches `domain/band-link.core.test.ts`, `atoms/button.variants.ts`, `organisms/SceneTransitionPreview.tsx`, `organisms/SceneTransitionStrip.tsx`, `organisms/SceneTransitionStrip.test.tsx` and `styles/tokens.css`. The fix carries no new scope of the kind that needs a fresh A and D walk. The one widening is that the `stage` button variants are also used on the Scene pages, which Notes covers. HEAD stayed at `2d93a0de` for the whole review, so lint, build, tests and mutation ran in the working tree. No merge sits in the range (`git rev-list --merges` printed nothing). The commit dismisses no round-1 finding. It only states fixes. The plan is absent by design, and round 1 recorded that (A00), so it gets no new row. 2 use cases are routed to /visual-validation and are out of scope for this report, as in round 1.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A09 | Behaviour 2 (re-check after the fix) | Inside the scheme-dark strip and card, the focus ring and backdrop keep the dark values they showed before lowering | apps/pragma/site/src/styles/tokens.css:83-84; SceneTransitionPreview.tsx:102; SceneTransitionStrip.tsx:31; button.variants.ts:23-24, :57-58 | `--color-stage-focus: #8db2e699;` `--color-stage-scrim: #00000099;` … `text-stage-ink focus-visible:outline-stage-focus sm:px-8` … `backdrop:bg-stage-scrim` … `stage: 'bg-stage-hover text-stage-ink hover:bg-stage-press focus-visible:outline-stage-focus'`. Built CSS (measured, `vite build --outDir <scratchpad>/dist`): `.focus-visible\:outline-stage-focus:focus-visible{outline-color:var(--color-stage-focus)}` sits at byte 67193, after `.focus-visible\:outline-focus:focus-visible` at 67116, so it wins on order as well as through `composeClassName`'s twMerge. The base `:focus-visible` and `dialog::backdrop` rules are in `@layer base` (tokens.css:188), so the utilities override them. `grep -c 'light-dark('` on the built CSS still prints 0. Every colour class left in the two scheme-dark files is a `stage-*` token (grep). | PASS |

## Round-1 findings

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A03: light theme, focus on the scene transition strip or its card's close button drew the light `--color-focus` (about 1.6:1 on stage-bg) | `2d93a0de` tokens.css:83, SceneTransitionPreview.tsx:102, button.variants.ts:24 and :58 | `focus-visible:outline-stage-focus` resolves to the fixed `#8db2e699` and wins over both `focus-visible:outline-focus` (later in the stylesheet) and the base-layer `:focus-visible` rule. See A09. | PASS |
| R02 | C03: Stryker mutant `catch {}` survived at `domain/band-link.core.ts:7` | `2d93a0de` apps/pragma/domain/band-link.core.test.ts:18-23 | `expect(parseAddress('drive.example.com')).toBeNull();` (:21). `scripts/mutate-changed.sh $(git rev-parse 5f7ac664) apps/pragma` exit 0: `band-link.core.ts` 8 killed, 0 survived, score 100.00. | PASS |
| R03 | D09: no test pinned which tokens a scheme-dark subtree reads | `2d93a0de` SceneTransitionStrip.test.tsx:68-94 | `it('reads focus, backdrop and warning from fixed stage tokens, since lowered tokens resolve on the root scheme')`. It opens the card with a risky transition and asserts `expect(closeButton?.classList).toContain('focus-visible:outline-stage-focus');` (:89), `expect(closeButton?.classList).not.toContain('focus-visible:outline-focus');` (:90), `expect(dialog?.classList).toContain('backdrop:bg-stage-scrim');` (:91) and `text-stage-warn` on each `[data-transition-risky]` (:93). Reverting any one of the three class changes fails it. | PASS |

## B. Code cleanliness

Changed source files read in full: `atoms/button.variants.ts`, `organisms/SceneTransitionPreview.tsx`, `organisms/SceneTransitionStrip.tsx` and `styles/tokens.css` (the two added lines and their block). No `VOCABULARY.md` or `INVARIANTS.md` changed.

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B13 | Lint clean | `pnpm exec oxlint --type-aware <5 changed .ts/.tsx files>`, exit read without a pipe | exit 0, no output | PASS |
| B14 | No abbreviations or 1-letter locals | read in full | none found (`closeButton`, `warnings`, `warning`) | PASS |
| B15 | Magic numbers and strings are named constants | read in full | the two colours are named tokens (`--color-stage-focus`, `--color-stage-scrim`) | PASS |
| B16 | No assertions beyond `as const` / `as unknown`, no `any` | `grep -nE '\bany\b\| as [A-Z]'` on added lines | none found | PASS |
| B17 | `noUncheckedIndexedAccess` honoured | read in full | no indexed access added. The test spreads `querySelectorAll` and iterates it. | PASS |
| B18 | `useEffect` is a smell | `grep -nE '\buseEffect\('` on added lines | none found | PASS |
| B19 | Standards checklist, 08-styling and 05-frontend bullets (variants in the cva table, no raw colour in markup) | read in full | the focus colour is added to the `stage` entry of both cva tables (button.variants.ts:23-24, :57-58), not to call sites. The strip button and dialog read named tokens. No layout class changed, so 375 px is unaffected. | PASS |
| B20 | Standards checklist: "a test name states the behaviour and the condition" (10-testing) | read added tests | `'answers the parsed address, or null for text that is not one'` (band-link.core.test.ts:19). `'reads focus, backdrop and warning from fixed stage tokens, since lowered tokens resolve on the root scheme'` (SceneTransitionStrip.test.tsx:68) | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C06 | @borso-app/pragma | `pnpm --filter @borso-app/pragma exec vitest run --project core --changed $(git rev-parse 5f7ac664…) --coverage --reporter=verbose` | 0. 69 files, 433 tests. The run named `SceneTransitionStrip.test.tsx` (3 tests, including the new one), `domain/band-link.core.test.ts` (3 tests, including `parseAddress`) and `atoms/Button.test.tsx`. | PASS |
| C07 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:e2e --changed $(git rev-parse 5f7ac664…) --reporter=verbose` | 0. "No test files found". The range touches no `api/` file and no back-e2e test imports the changed site files, so no e2e file is affected. Round 1's C02 ran the whole branch's e2e files. | PASS |
| C08 | @borso-app/pragma | `scripts/mutate-changed.sh $(git rev-parse 5f7ac664…) apps/pragma` | 0. 1 file (`band-link.core.ts`), 8 killed, 0 survived, score 100.00 against threshold 100 | PASS |
| C09 | @borso-app/pragma | `vite build` | exit 0, "built in 7.24s". 0 `light-dark(` in the built CSS | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D10 | Behaviour 2: under a light system theme, the scheme-dark strip and card read fixed dark stage tokens for focus, backdrop and warning | `it('reads focus, backdrop and warning from fixed stage tokens, …')` at SceneTransitionStrip.test.tsx:68, assertions :86-93 (see R03). The token values themselves: **structural:** `--color-stage-focus: #8db2e699;` and `--color-stage-scrim: #00000099;` at tokens.css:83-84 hold no `light-dark()`. | PASS |
| D11 | Behaviour 3: `parseAddress` answers `null` for text that is not an address | `it('answers the parsed address, or null for text that is not one')` at domain/band-link.core.test.ts:19, `expect(parseAddress('drive.example.com')).toBeNull();` (:21) | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E03 | none | Database writes and per-process state | `git diff 5f7ac664..2d93a0de --name-only` lists no `*.service.ts`, `*.repository.ts` or `*.controller.ts`, and the added lines declare no module-level `let`, `Map` or `Set`. The diff is CSS tokens, class names and tests. | PASS |

## Blocking findings

- none

## Non-blocking findings

- none

## Notes

- The spec does not name the widening to the Scene pages, so the spec is incomplete there. The `stage` variants in `button.variants.ts` also style the buttons of `SceneControls.tsx`, `SceneTransport.tsx`, `SongScenePage.tsx:119` and `SetlistScenePage.tsx:178`, which are not scheme-dark. Under a light system theme their focus ring changes from the light `#2d5fa080` to the dark `#8db2e699`. The commit message states this. On the dark stage background the old ring was about 1.6:1 (computed in round 1), so the change fixes a contrast defect rather than adding a feature. Should /visual-validation check one Scene page focus ring under the light theme?
- Round 1 asked whether the card's `::backdrop` kept the dark scrim. It now reads `backdrop:bg-stage-scrim`, which resolves to `#0009` in the built CSS. The commit records a Chromium measurement of `rgba(0,0,0,0.6)`. This review did not probe it in a browser.
- D10's test checks class names, not computed colours. jsdom does not resolve Tailwind CSS, so computed colours are /visual-validation's. The built-CSS order and layer checks in A09 back up the class-name check.

## Verdict: PASS
