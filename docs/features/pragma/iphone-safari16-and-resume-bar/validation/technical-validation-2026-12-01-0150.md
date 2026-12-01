# Technical validation — pragma shows its colours on Safari 16 and keeps its bottom bars in place after an app switch

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: absent (Tier 1 chained task)
- Branch: fix/pragma-iphone-black-screen-and-bar
- Base: 9be65899ed1150b97130829db8c35424b22f9e0e
- Run at: 2026-12-01T02:01:30Z
- Round: 1
- Reviewed: 5f7ac6649a883712d648c1d97f35a26968cd582b
- Touched workspaces: @borso-app/pragma

The spec is in the short form (Goal, Problem, Behaviour, Acceptance, Out of scope). Category A is built from the five *Behaviour* bullets and the *Acceptance* checks, with files taken from the diff. During the review the branch moved to `939e9fdf`, which adds one line to `docs/kaizen/fix/pragma-iphone-black-screen-and-bar.md` and nothing else (`git diff --name-only 5f7ac664 HEAD`), so lint, build, tests and mutation ran in the working tree. No merge of `main` sits above the base (`git rev-list --merges` printed nothing). The device checks (iPhone 11 on iOS 16.6.1 and the operator's iPhone after an app switch) and the Sentry alarm are production checks and get no row. 2 use cases are routed to /visual-validation and are out of scope for this report. They are the dark palette under `prefers-color-scheme: dark` in Chromium at 375 px, and the light palette under the light theme.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A00 | Plan | plan absent; files taken from the diff | — | — | UNVERIFIABLE (non-blocking) |
| A01 | Behaviour 1 | The build declares one floor, Safari and iOS 16.4, and minifies CSS with Lightning CSS at it | apps/pragma/vite.config.ts:21, 60-62 | `const OLDEST_SUPPORTED_BROWSERS = ['es2020', 'safari16.4', 'ios16.4', 'chrome111', 'firefox128'];` … `cssTarget: OLDEST_SUPPORTED_BROWSERS,` `cssMinify: 'lightningcss',` | PASS |
| A02 | Acceptance 1 | `grep -c 'light-dark(' dist/assets/index-*.css` prints 0 after the build | built CSS (measured, `vite build --outDir <scratchpad>/dist`) | `grep -c 'light-dark('` → `0`. The root holds `--color-paper:var(--lightningcss-light,#f5f1e8)var(--lightningcss-dark,#16130f)` and `@media (prefers-color-scheme:dark){:root{--lightningcss-light: ;--lightningcss-dark:initial}}` | PASS |
| A03 | Behaviour 2 | "the light and dark palettes follow the system theme as they do today" | apps/pragma/site/src/styles/tokens.css:62 (`--color-focus`), :224-226 (`:focus-visible`); SceneTransitionPreview.tsx:102, :113 and SceneTransitionStrip.tsx:31 (`scheme-dark`) | Built CSS: `--color-focus:var(--lightningcss-light,#2d5fa080)var(--lightningcss-dark,#8db2e699)` on `:root`, and `.scheme-dark{--lightningcss-light: ;--lightningcss-dark:initial;color-scheme:dark}`. The token is resolved once on `:root` and inherited, so the switch on `.scheme-dark` no longer reaches it (inferred from the built CSS and custom-property inheritance, not probed in a browser). Failing case: light system theme, Scene Mode, keyboard focus on the transition strip button (`SceneTransitionPreview.tsx:102`) or on the close `IconButton` of its card dialog (`SceneTransitionStrip.tsx:34`). Today `light-dark()` resolves on the focused element, which is `color-scheme: dark`, and draws `#8db2e699`, about 3.9:1 against `stage-bg #0d0a07`. After this change it draws the light `#2d5fa080`, about 1.6:1 (computed), below the 3:1 a focus indicator needs. The branch fixed the same root-resolution change for `text-warn` with `--color-stage-warn` (tokens.css:82) and left `--color-focus` behind. Introduced: this branch. Fix size: one file (a fixed `stage-focus` token, or an outline colour on the `stage` variants and the strip). | FAIL (blocking) |
| A04 | Behaviour 2 (as amended by commit 7c0b7ff4) | The risky-transition warning inside the scheme-dark card keeps the dark warn colour | apps/pragma/site/src/styles/tokens.css:82; SceneTransitionPreview.tsx:51, :85 | `--color-stage-warn: #e5bd63;` … `className="flex items-center gap-1.5 text-stage-warn"` … `className="shrink-0 text-stage-warn"` | PASS |
| A05 | Behaviour 3 | Band link checks parse with `new URL` inside a `try` | apps/pragma/domain/band-link.core.ts:4-14; band-link-form.core.ts:30-32 | `try { return new URL(address); } catch { return null; }` … `return parseAddress(address)?.protocol === HTTPS_PROTOCOL;` … `return parseAddress(address)?.hostname ?? address;` | PASS |
| A06 | Acceptance 2 | The built main chunk calls no `URL.canParse` outside a feature check | built `index-CjmZ-KQ2.js` (measured) | 4 occurrences, 2 sites, both from dependencies and both feature-checked: `typeof URL.canParse=="function"?URL.canParse(e):(new URL(e),!0)` and `if("canParse"in URL&&!URL.canParse(e,s))`. `grep -rn canParse apps/pragma` finds only `api/` code, which runs on Node. | PASS |
| A07 | Behaviour 4 | The gap is rewritten on `visualViewport` resize and scroll, window resize, `pageshow` and `visibilitychange` | apps/pragma/site/src/lib/visual-viewport.adapter.ts:28-32 | `visualViewport.addEventListener('scroll', writeBottomGap);` `host.addEventListener('resize', writeBottomGap);` `host.addEventListener('pageshow', writeBottomGap);` `host.document.addEventListener('visibilitychange', writeBottomGap);` | PASS |
| A08 | Behaviour 5 | A ScreenPlacementBreach carries `innerHeight` | screen-placement.core.ts:21; screen-placement.adapter.ts:49; error-reporting.adapter.ts:140-144 | `readonly layoutHeight: number;` … `report(breach, { element, visible: visibleSpanOf(area), layoutHeight: host.innerHeight });` … `layoutHeight: measurement.layoutHeight,` | PASS |

## B. Code cleanliness

Changed source files read in full: `domain/band-link.core.ts`, `site/src/components/organisms/SceneTransitionPreview.tsx`, `band-link-form.core.ts`, `site/src/lib/screen-placement.adapter.ts`, `screen-placement.core.ts`, `visual-viewport.adapter.ts`, `site/src/observability/error-reporting.adapter.ts`, `site/src/styles/tokens.css` and `vite.config.ts`. No `VOCABULARY.md` or `INVARIANTS.md` changed. The organisms and domain `INVARIANTS.md` say nothing about band link parsing or colour tokens.

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <13 changed .ts/.tsx files>` | exit 0, no output | PASS |
| B02 | No abbreviations or 1-letter locals | read in full | none found (`parseAddress`, `writeBottomGap`, `layoutHeight`, `OLDEST_SUPPORTED_BROWSERS`) | PASS |
| B03 | Magic numbers and strings are named constants | read in full | the browser floor is `OLDEST_SUPPORTED_BROWSERS` (vite.config.ts:21). `'lightningcss'` is a Vite option value. | PASS |
| B04 | No assertions beyond `as const` / `as unknown`, no `any` | `grep -nE '\bany\b| as [A-Z]'` on added lines | none found | PASS |
| B05 | `noUncheckedIndexedAccess` honoured | read in full | no array access added | PASS |
| B06 | `useEffect` is a smell | `grep -nE '\buseEffect\('` on added lines | none found. The new listeners are module-level browser subscriptions started once from `main.tsx:30` | PASS |
| B07 | Standards checklist: "a `find…` returns `null` … a `select…` returns what its verb says" (01-naming) | read in full | `parseAddress` returns `URL \| null` (band-link.core.ts:4). `parse` is not in the verb table, and the null return matches `find…`'s convention. | PASS |
| B08 | Standards checklist: "a comment documents something the code cannot say" (01-naming) | read in full | no comment added | PASS |
| B09 | Standards checklist: "the choice between `.core.ts` and `.utils.ts`" (02-purity) | read in full | `parseAddress` lives beside `isHttpsAddress` in `domain/band-link.core.ts`, the band link's own rule file | PASS |
| B10 | Standards checklist: "a limit or a rule written in a site does not restate one the API enforces" (02-purity) | read in full | `band-link-form.core.ts:1` imports `isHttpsAddress, parseAddress` from `@domain/band-link.core` and adds no copy | PASS |
| B11 | Standards checklist: "a test name states the behaviour and the condition" (10-testing) | read added tests | `'rewrites the gap from the new layout height when %s'` with `'the window resizes'`, `'the page is shown again'`, `'the app comes back to the foreground'` (visual-viewport.adapter.test.ts:94-101) | PASS |
| B12 | Standards checklist, 05-frontend and 08-styling bullets (375 px, variants, effects) | read in full | the only markup change swaps `text-warn` for `text-stage-warn` (SceneTransitionPreview.tsx:51, :85). No layout, variant or label changed. | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma exec vitest run --project core --changed $(git rev-parse 9be65899…) --coverage --reporter=verbose` | 0. 496 files, 4738 tests. The run named `site/src/lib/visual-viewport.adapter.test.ts`, `screen-placement.adapter.test.ts`, `site/src/observability/error-reporting.adapter.test.ts`, `domain/band-link.core.test.ts`, `band-link-form.core.test.ts` and `design-tokens.utils.test.ts`. | PASS |
| C02 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:e2e --changed $(git rev-parse 9be65899…) --reporter=verbose` | 0. 60 files, 567 tests, including `api/src/band-links/band-links.controller.test.ts` | PASS |
| C03 | @borso-app/pragma | `scripts/mutate-changed.sh $(git rev-parse 9be65899…) apps/pragma` (7 gated files) | 1. One survivor at `domain/band-link.core.ts:7:11`: `} catch { return null; }` → `} catch {}`. `parseAddress('drive.example.com')` then returns `undefined` where its signature promises `null`, and no test sees it. Both callers read it through `?.`, so every test passes. Score 99.62 against a break threshold of 100. Fix size: one line (`expect(parseAddress('drive.example.com')).toBeNull()` in `band-link.core.test.ts`). | FAIL (blocking) |
| C04 | @borso-app/pragma | every `*.utils.ts` in the workspace has a sibling test | `design-tokens.utils.ts` → `design-tokens.utils.test.ts`, which the core run picked up. No `.utils.ts` was added. | PASS |
| C05 | @borso-app/pragma | `vite build` (Acceptance 1 and 2) | exit 0, "built in 7.18s" | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Behaviour 1: `light-dark()` lowered at the 16.4 floor | **structural:** `cssTarget: OLDEST_SUPPORTED_BROWSERS, cssMinify: 'lightningcss'` at vite.config.ts:61-62 decides the output. Measured: the built CSS holds 0 `light-dark(` (A02). | PASS |
| D02 | Behaviour 3: band link checks work without `URL.canParse` | **structural:** `band-link.core.ts:4-14` and `band-link-form.core.ts:31` no longer name `canParse`. Behaviour kept: `it('refuses an http address, a script address and text that is not an address')` at domain/band-link.core.test.ts:10, `expect(isHttpsAddress('drive.example.com/folders/photos')).toBe(false);` (:13), and `it('reads the host of an address, and keeps text that is not one as it is')` at band-link-form.core.test.ts:42 | PASS |
| D03 | Behaviour 4: rewrite on `visualViewport` resize and scroll | `it('lifts the bars to the bottom of the visible area when the keyboard shrinks it')` at visual-viewport.adapter.test.ts:46, `expect(readBottomGap()).toBe(\`${KEYBOARD_HEIGHT}px\`)` (:53). `it('follows the visible area as it scrolls over the layout viewport')` at :56 | PASS |
| D04 | Behaviour 4: rewrite on window `resize` | `it.each(... 'the window resizes' ...)('rewrites the gap from the new layout height when %s')` at visual-viewport.adapter.test.ts:94-101. It sets `host.innerHeight = SCREEN_HEIGHT` and asserts `expect(readBottomGap()).toBe(\`${KEYBOARD_HEIGHT}px\`)` (:109). On `main` no host listener exists and the gap stays `0px`, so it fails there. | PASS |
| D05 | Behaviour 4: rewrite on `pageshow` | same `it.each`, row `'the page is shown again'` (:96), assertion :109 | PASS |
| D06 | Behaviour 4: rewrite on `visibilitychange` | same `it.each`, row `'the app comes back to the foreground'` (:97-100) dispatches on `document`, assertion :109 | PASS |
| D07 | Behaviour 5: a breach carries `innerHeight` | `it('reports a tab bar left under the keyboard once the screen settles')` at screen-placement.adapter.test.ts:61, `layoutHeight: SCREEN_HEIGHT,` in `toHaveBeenCalledExactlyOnceWith` (:75). Sent on to Sentry: `it('reports a breach tagged with its kind and the measured spans')` at error-reporting.adapter.test.ts:236, `extra: measurement` (:246) with `layoutHeight: 800` | PASS |
| D08 | Behaviour 2 (amendment): the scheme-dark warning keeps the dark warn colour with readable contrast | `['stage-warn', 'stage-bg']` in `TEXT_PAIRS` at design-tokens.utils.test.ts:57 | PASS |
| D09 | Behaviour 2: inside a `scheme-dark` subtree, tokens still resolve to their dark value under a light system theme | (none found). No test pins which tokens a `scheme-dark` subtree may read, and A03 shows `--color-focus` slipped through. | FAIL (blocking) |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Database writes | `git diff 9be65899…5f7ac664 -- '*.service.ts' '*.repository.ts' '*.controller.ts'` prints nothing. No `insert(`, `update(`, `delete(`, `onConflict` or `transaction(` added. | PASS |
| E02 | none | Per-process state | `grep -nE '^(let\|const) [a-zA-Z]+ = new (Map\|Set)\|^let '` on the changed files finds nothing added. The listeners in `visual-viewport.adapter.ts:28-32` keep browser state per tab, and the spec states no rule beyond the tab. | PASS |

## Blocking findings

- A03 — In a light system theme, the focus outline inside the scheme-dark transition strip and card now takes the light `--color-focus` (#2d5fa080, about 1.6:1 on stage-bg), where today it takes the dark one (about 3.9:1). Lowered tokens resolve on `:root`, and only `warn` got a fixed stage token.
- C03 — Stryker mutant survives at `domain/band-link.core.ts:7`: `catch {}` makes `parseAddress` return `undefined` instead of `null`, and no test reads `parseAddress` directly. The mutation gate fails at 99.62.
- D09 — No test covers which tokens a `scheme-dark` subtree reads once the tokens are lowered.

## Non-blocking findings

- A00 — The plan is absent (Tier 1 chained task). Files were taken from the diff.

## Notes

- A00: UNVERIFIABLE only because no plan exists by design. It does not block.
- Does the `::backdrop` of the transition card dialog (`SceneTransitionStrip.tsx:26-31`, `scheme-dark`) still get the dark `--color-scrim`? Lowered, it inherits the root-resolved light `#1d19144d` where Chromium resolved the dark `#00000099` from the originating element. The dialog opens over the already-dark Scene Mode, so the visible difference may be negligible. /visual-validation can see it.
- `visibilitychange` rewrites the gap on the way to hidden as well as back to visible (`visual-viewport.adapter.ts:32`). The spec names only "back to visible". The extra write is harmless, so this is not a finding.
- `parseAddress` carries `// @FollowsBlueprint core-decision` (band-link.core.ts:3), but it parses rather than decides. Is there a closer blueprint for a total parser?
- The tab bar and action strip claims for a real device (iOS 16.6.1 palette, bars after an app switch) are production checks the spec assigns to a device and to Sentry. They get no row.

## Verdict: FAIL
