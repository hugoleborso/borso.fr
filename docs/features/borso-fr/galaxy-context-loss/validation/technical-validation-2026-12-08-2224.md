# Technical validation — The home galaxy survives a lost WebGL context

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1 change, no plan by design)
- Branch: claude/awesome-faraday-i42ew5
- Base: 52ba4fa1ea34a4f5708b9d4b501b42a586759473
- Run at: 2026-12-08T22:26:26Z
- Round: 1
- Reviewed: cd692c7baa204624fae232c1062e3fac56f03487
- Touched workspaces: @borso-app/borso-fr (front-end only, no `api/`)

The spec is in the short form (*Why*, *Behaviour*, *Out of scope*, *Proof*). Category A and D rows come from its five *Behaviour* bullets, and files from the diff. *Out of scope* (shaders, no-WebGL fallback) has no rows. HEAD did not move during the review. No merge commit sits above the base.

5 use cases routed to /visual-validation; out of scope for this report (Behaviour 1, 2a, 2b, 3, and the event wiring of 4). A real iPhone backgrounding the tab is the spec's own device gap.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 1 | "On load, the home page shows the moving star field" | apps/borso-fr/site/src/components/organisms/Galaxy.tsx:227-228 | `frame.handle = requestAnimationFrame(update);` / `container.appendChild(renderingContext.canvas);` (unchanged mount path) | PASS |
| A02 | Behaviour 2 | On context loss, `preventDefault` on `webglcontextlost` and stop the frame loop | Galaxy.tsx:233-236, 244 | `const onContextLost = (event: Event) => {` / `event.preventDefault();` / `cancelAnimationFrame(frame.handle);` / `renderingContext.canvas.addEventListener('webglcontextlost', onContextLost);` | PASS |
| A03 | Behaviour 3 | On `webglcontextrestored`, rebuild the renderer on a fresh canvas | Galaxy.tsx:230-232, 245, 291 | `setContextGeneration((generation) => generation + 1);` / `addEventListener('webglcontextrestored', rebuildContext);` / dependency `contextGeneration,` re-runs the effect, whose cleanup removes the old canvas (l.271) and whose body calls `new Renderer(...)` (l.147), which makes a new canvas | PASS |
| A04 | Behaviour 4 | On `visibilitychange` or `pageshow` with a lost context, rebuild the same way | Galaxy.tsx:237-247; galaxy-clock.core.ts:37-42 | `isLostContextToRebuild(document.visibilityState, renderingContext.isContextLost())` / `document.addEventListener('visibilitychange', …)` / `window.addEventListener('pageshow', …)` / `return visibilityState === 'visible' && isContextLost;` | PASS |
| A05 | Behaviour 5 | Rebuilt field keeps the same parameters, the reduced-motion pause and the Jump | Galaxy.tsx:161-176, 200-202 | Uniforms built from the same props (`uDensity: { value: density }`), `readJumpIntensity(timestamp)` read every frame, `selectStarClock(isAnimationPaused, …)` | PASS |
| A06 | Behaviour 2-4 | Listeners removed with the renderer they belong to | Galaxy.tsx:266-269 | `renderingContext.canvas.removeEventListener('webglcontextlost', onContextLost);` … `window.removeEventListener('pageshow', rebuildContextIfLostWhileHidden);` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware Galaxy.tsx galaxy-clock.core.ts galaxy-clock.core.test.ts` | exit 0, no output | PASS |
| B02 | Knip | `pnpm exec knip --workspace apps/borso-fr` | exit 0 | PASS |
| B03 | No abbreviations or one-letter locals | read in full | `generation`, `renderingContext`, `visibilityState`, `isContextLost`; none found | PASS |
| B04 | Magic numbers and strings are named constants | read in full | only DOM event names and the DOM `'visible'` state literal, which are the platform API | PASS |
| B05 | No `any`, assertions only `as const` / `as unknown` | `grep -nP '\bany\b\|\bas [A-Z]'` on changed files | none found | PASS |
| B06 | `noUncheckedIndexedAccess` | read in full | the diff adds no array access | PASS |
| B07 | `useEffect` is a smell | `grep -nE '\buseEffect\('` | Galaxy.tsx:143, the existing effect. It subscribes to the ogl WebGL canvas (`webglcontextlost`, `webglcontextrestored`), `document` `visibilitychange` and `window` `pageshow`. The new `useState` (l.134) is set only from those external event handlers, never derived from React state | PASS |
| B08 | Standards 07: "the reason on a surviving effect names the external system it synchronises with" | read in full | Galaxy.tsx:142 `-- synchronises React with the ogl WebGL renderer, which owns its own canvas, resize listener and animation frame lifecycle`. Still true; the context events belong to that renderer's canvas | PASS |
| B09 | Standards 01: "a file name says what the file holds" | read in full | `export function isLostContextToRebuild(` at apps/borso-fr/site/src/components/organisms/galaxy-clock.core.ts:37. The file is named for the star clock, and this decision is about the WebGL context lifecycle, not the clock. Introduced: this branch; Fix size: one file (move to `galaxy-context.core.ts` with its test) | FAIL (non-blocking) |
| B10 | Names carry intent / Standards 10: "a test name states the behaviour and the condition" | read in full | `const rebuildContextIfLostWhileHidden = () => {` at Galaxy.tsx:237 and `it('rebuilds a context lost while the page was hidden once the page shows again'` at galaxy-clock.core.test.ts:48. Neither the handler nor `isLostContextToRebuild` knows when the context was lost. A context lost while visible followed by a `pageshow` also rebuilds, so the name states a condition the code does not check. `rebuildLostContextOnceVisible` would match. Introduced: this branch; Fix size: one line each | FAIL (non-blocking) |
| B11 | Standards 01: boolean not negated; verb table | read in full | `isLostContextToRebuild` returns `boolean`, not negated, no `find`/`get`/`select` verb added | PASS |
| B12 | Standards 02: choice between `.core.ts` and `.utils.ts` | read in full | the rebuild decision is Galaxy behaviour in the app vocabulary (`Galaxy`, apps/borso-fr/VOCABULARY.md:96), so `.core.ts` fits | PASS |
| B13 | Standards 01: comments document what code cannot say | read in full | the diff adds no comment | PASS |
| B14 | Standards 01: `VOCABULARY.md` / `INVARIANTS.md` still true | read apps/borso-fr/site/src/components/organisms/INVARIANTS.md in full | "Mounted into `#bg-canvas-wrap` with one parameter set fixed at mount" still holds, since a rebuild reuses the same props | PASS |
| B15 | Standards 05 / 08 (375 px, `svh`, variants, labels) | read in full | the diff changes no layout class, size, prop set or visible text | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/borso-fr | `pnpm --filter @borso-app/borso-fr exec vitest run --changed 52ba4fa1ea34a4f5708b9d4b501b42a586759473 --coverage --reporter=verbose` | 0; ran `site/src/components/organisms/galaxy-clock.core.test.ts`, 10 tests passed, galaxy-clock.core.ts 100% statements, branches, functions, lines | PASS |
| C02 | @borso-app/borso-fr | `scripts/mutate-changed.sh 52ba4fa1ea34a4f5708b9d4b501b42a586759473 apps/borso-fr` | 0; galaxy-clock.core.ts 21 mutants, 21 killed, 0 survived | PASS |
| C03 | @borso-app/borso-fr | every `*.utils.ts` has a sibling `*.utils.test.ts` | 0; six `*.utils.ts` under apps/borso-fr/site, all with tests | PASS |
| C04 | @borso-app/borso-fr | e2e | not run: no api/ or domain/ file changed (front-end-only app) | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Behaviour 4: a context lost while the page is hidden, then shown again, is rebuilt (decision) | `it('rebuilds a context lost while the page was hidden once the page shows again'` at apps/borso-fr/site/src/components/organisms/galaxy-clock.core.test.ts:48; assertion l.49 `expect(isLostContextToRebuild('visible', true)).toBe(true);` | PASS |
| D02 | Behaviour 4: no rebuild while the page is still hidden (decision) | `it('waits while the page is still hidden'` at galaxy-clock.core.test.ts:52; assertion l.53 `expect(isLostContextToRebuild('hidden', true)).toBe(false);` | PASS |
| D03 | Behaviour 4: no rebuild when the context is not lost (decision) | `it('keeps a context that was never lost'` at galaxy-clock.core.test.ts:56; assertion l.57 `expect(isLostContextToRebuild('visible', false)).toBe(false);` | PASS |
| D04 | Behaviour 5: the rebuilt field keeps the same parameters | **structural:** the effect reads the same props on every run (Galaxy.tsx:161-176), and `contextGeneration` is the only new dependency (l.291) | PASS |
| D05 | Behaviour 5: the rebuilt field keeps the reduced-motion pause | **structural:** Galaxy.tsx:201-202 `selectStarClock(isAnimationPaused, …)` in the rebuilt frame loop, and `it('holds the previous reading while the animation is paused'` at galaxy-clock.core.test.ts:32, assertion l.33 `expect(selectStarClock(true, 2000, 0.5, PREVIOUS_CLOCK)).toBe(PREVIOUS_CLOCK);` | PASS |
| D06 | Behaviour 5: the rebuilt field keeps the Jump | **structural:** Galaxy.tsx:200 `const jumpIntensity = readJumpIntensity(timestamp);` runs in every frame of every renderer, reading the module store | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep server state? | `git diff <base>...HEAD --name-only \| grep -E '\.(service\|repository\|controller)\.ts$\|/api/'` prints nothing (exit 1). The only state added is per-tab React state `contextGeneration` (Galaxy.tsx:134) | PASS |

## Blocking findings

- none

## Non-blocking findings

- B09 — `isLostContextToRebuild` lives in `galaxy-clock.core.ts`, a file named for the star clock.
- B10 — `rebuildContextIfLostWhileHidden` and the first test name claim a "lost while hidden" condition that the code never checks.

## Notes

- A rebuild starts a fresh clock (`uTime: { value: 0 }`, `uStarSpeed: { value: starSpeed }`, Galaxy.tsx:153, 163), so a field that was moving restarts from its initial travelled distance after a context loss. The spec does not say the field must continue where it stopped. Is a visible restart acceptable, or should the clock survive the rebuild through a ref?
- The organisms `INVARIANTS.md` *Galaxy* section does not record the new rebuild-on-context-loss rule. No reviewer bullet requires it. Should it be added with a `Held by:` line pointing at `galaxy-clock.core.test.ts`?
- When `pageshow` and `visibilitychange` both fire before React commits, `contextGeneration` rises twice. React batches both into one render, so one rebuild runs (inferred from React 18+ batching, not measured).

## Verdict: PASS
