---
date: 2027-01-01
introduced-at: implementation
detected-at: production
severity: medium
related-pr: '#389'
fix-commits: [self]
eradication-kind: structure
eradication-paths: [packages/shared/build/site-program.tsconfig.json, packages/shared/build/worker-program.tsconfig.json, packages/shared/build/public-worker-program.tsconfig.json, packages/shared/build/api-program.tsconfig.json, packages/shared/package.json, scripts/gates/browser-programs.gate.ts, scripts/gates/non-module-scripts.gate.ts, lint-rules/browser-code.test.js, .oxlintrc.json]
time-to-detect: days
tags: [frontend, typescript, browser-support, skull-king]
zone: apps/skull-king/tsconfig.json
recurs: [a-black-screen-on-safari-16-from-a-colour-function]
---

# Skull King: the home page shows the crash screen instead of the Play button on an engine without `toSorted`

## User impact

One visitor on 2026-11-30 at 01:48:36 UTC, signed out, met the crash screen one
second after opening the home page (Sentry `BORSOFR-10`, erased since). He said
Chrome 116, which has `toSorted`, and his engine did not, so he was probably a
robot (inferred). Only his address would settle it, and the site keeps none.

The crash is real for a real browser. Chromium 109.0.5414.46, the last Chrome of
Windows 7, opened each screen of the walks of `test/screens` at 375 px on
2027-01-01 (measured).

| Site in Chrome 109 | Seen | Expected |
| --- | --- | --- |
| Skull King | 39 of 59 screens broken, the home page first | 0 |
| Talos | 43 of 132, and « Aujourd'hui » is an empty page | 0 |
| Mois des darons | 110 of 183 | 0 |
| Pragma | 150 of 153 | 0 |
| Last Loop Lépin | 64 of 188 | 0 |
| Archipel | 132 of 132 | 0 |
| Banana Rush | 19 of 35 | 0 |
| Borsouvertures | 181 of 181 | 0 |

## Causal chain

- The crash screen replaces the home page of Skull King.
  - because `AppErrorBoundary` catches `e.toSorted is not a function`
    - because `sortNewestFirst` calls `games.toSorted` at the first paint, and
      `typeof [].toSorted` is `undefined` in that engine instead of `function`

      ```ts
      return games.toSorted(
      ```

      - because `tsc` accepts the call in `site/src`. This is the line of
        defect, in `apps/skull-king/tsconfig.json`, where the oldest browser
        served has the functions of ES2022. Vite rewrites the syntax and leaves
        the functions as they are.

        ```json
        "lib": ["ES2023", "DOM", "DOM.Iterable"],
        ```

        - because the same `include` holds `site/src` for the browser and
          `api/src` for Node 24, and three sorts of the API of Last Loop, the
          first application with this file, were refused by `tsc` under ES2022

          ```ts
          .toSorted((left, right) => left.loopIndex - right.loopIndex)
          ```

          - because its author believed that `lib` lists the functions his code
            asks for, as the message of `tsc` says.

**Trigger.** Open the home page of Skull King signed out, in Chrome 109.

## Root cause of occurrence

*Thought `lib` lists the functions my code asks for, actually it declares the
functions the engine that runs the file has. Raising it silences `tsc` and gives
the visitor's browser nothing.* (Machine)

The [TSConfig reference](https://www.typescriptlang.org/tsconfig/#lib) says « Specify
a set of bundled library declaration files that describe the target runtime
environment ». The message of `tsc` says the opposite, « Try changing the 'lib'
compiler option to 'es2023' or later ».

The belief is written in `8b2c78a38`, for Borsouvertures: « The app's tsconfig
now declares ES2023, which its array methods already need ». Its calls were in
`domain/`, `scripts/` and `site/src`, and none in `api/src`. In Last Loop,
`92fb11aa3` raised `lib` for three sorts of the API, and `a387b4985` wrote the
first `toSorted` of the site 17 minutes later. `a59a28e98` wrote one more on
2026-12-31, in the shared module eight sites run on each answer of their API.

## Detection failure causes

- **Typing:** `tsc` judged the site in the program of the API, so it answered
  whether Node has the function.
- **Linter:** the typed rules of oxlint read the same `tsconfig.json`.
- **Tests:** Node 24 and the Chromium of Playwright 1.65 both have `toSorted`.
- **Kaizen of 2026-11-12 (`fc5679071`):** it met the same message of `tsc` in
  `infra/cdk` and raised `lib` there, where only Node runs. It read no site.
- **Monitoring:** Sentry rang one second after the crash. The first study trusted
  the name « Chrome 116 » and concluded nothing.

## Options

| Option | Seen at | Result |
| --- | --- | --- |
| One TypeScript program per engine, the site at ES2022 | the `react-ts` template of Vite 6.4.1, with `tsconfig.app.json` and `tsconfig.node.json` | `tsc` refuses the 211 calls. In Chrome 109, no screen of 1,063 broken instead of 738 |
| The same program at the floor already written, `chrome111`, so ES2023 | `packages/shared/build/browser-floor.config.ts`, and [Tailwind 4](https://tailwindcss.com/docs/compatibility) | Nothing to rewrite, and the crash stays below Chrome 110. That list sets how far Vite lowers colours. Talos works in Chrome 109, colours included, once its 22 calls are rewritten |
| `lib` at ES2022 for the whole application | `apps/last-loop-lepin/tsconfig.json` before `92fb11aa3` | `tsc` also refuses 21 lines Node runs. The next need of the API raises the site again |
| Polyfills | `@vitejs/plugin-legacy` 6.1.2 | 321,308 to 372,648 compressed bytes of JavaScript for every player, and the root stays |
| `beforeSend` drops the error | the SDK of Sentry | The visitor keeps the crash screen |

## Countermeasure

`my-games.core.ts` and `game-scores.core.ts` sort a copy of the list with `sort`.
The planks were also missing in Chrome 109, which has no `image-set()`. Beside a
`var()` that declaration is dropped after the `url()` before it has lost, so
`tokens.css` now asks `@supports` first. Both were replayed in Chromium 109.

## Eradication

An author who follows the advice of `tsc` finds no `lib` to raise. Each site and
each service worker takes its functions from one shared program, which the API
does not read. The API writes its types, and the site reads those alone. The
types of Node are gone from the sites, and the `site` condition in the `exports`
of `packages/shared` closes three server modules to them. What is left to him is
to rewrite his line.

`tsc` judges only the code it reads, with the types it knows. Three ways
escaped it, and all are closed.

- A rule of `domain/` took a sort from `@api/games/…`, and `@api/*` led to the
  types of the API without its code. `tsconfig.site.json` now knows `@api/app`
  alone, the type of the router, and the `vite.config.ts` of each site no longer
  finds the folder of the API. The seven builds come out byte for byte the same
  (measured). oxlint had a rule against that import, whose group `@api/*` stops
  at one folder. It reads `@api/**` now.
- A parameter with no type is `any` in `site/public/*.js`, and `any` accepts each
  method. That program is now strict, so the author writes the type. What the
  browser itself types `any`, such as `event.data`, oxlint refuses to call
  (`no-unsafe-call`), with the types of a service worker.
- A script written inside an HTML page is read by neither. `les-filles.html` of
  borso.fr held the only one. It is now `sisters-page.setup.ts`, which `tsc` and oxlint
  read, and `non-module-scripts.gate.ts` refuses the next one in a page.

**Reference:** the commit adding this file.

```diff
-    "typecheck": "../../scripts/typecheck-workspace.sh tsconfig.cdk.json tsconfig.sw.json tsconfig.json",
+    "typecheck": "tsc -p tsconfig.api.json && ../../scripts/typecheck-workspace.sh tsconfig.site.json tsconfig.cdk.json tsconfig.sw.json tsconfig.json",
```

`git grep -nE '\.(toSorted|toReversed|toSpliced|findLast|findLastIndex)\(' -- 'apps/*/site/*' 'apps/*/domain/*' 'packages/shared/http/browser/*'`
found 211 calls outside tests, all rewritten.

| Way | Run | Result |
| --- | --- | --- |
| the sort of the defect, in a site | `scripts/gates/browser-programs.gate.test.ts` | refused |
| the same sort, in the rules a site shares with its API | `scripts/gates/browser-programs.gate.test.ts` | refused |
| the same sort, in a service worker | `scripts/gates/browser-programs.gate.test.ts` | refused |
| the same sort, in a service worker written in the public folder | `scripts/gates/browser-programs.gate.test.ts` | refused |
| the same sort, in a script deeper in the public folder | `scripts/gates/browser-programs.gate.test.ts` | refused |
| the same sort on a list whose type nobody wrote, in the public folder | `scripts/gates/browser-programs.gate.test.ts` | refused |
| the public folder checked without the types its author left out | `scripts/gates/planted-defects.test.ts` | refused |
| a service worker sorts what a message brings, whose type is any | `lint-rules/browser-code.test.js` | refused |
| a service worker sorts a list its author typed any | `lint-rules/browser-code.test.js` | refused |
| a service worker takes the functions of a newer engine | `lint-rules/browser-code.test.js` | refused |
| a service worker that tsc is told to skip | `lint-rules/browser-code.test.js` | refused |
| the rules of a game take a sort from the API | `lint-rules/browser-code.test.js` | refused |
| the same rules, deeper, reach the API by its folder | `lint-rules/browser-code.test.js` | refused |
| a site given the types of the whole API, whose code tsc then never reads | `scripts/gates/planted-defects.test.ts` | refused |
| a build that finds the code of the API | `scripts/gates/planted-defects.test.ts` | refused |
| a function of Node, in a site | `scripts/gates/browser-programs.gate.test.ts` | refused |
| a module of Node, in a site | `scripts/gates/browser-programs.gate.test.ts` | refused |
| a server module of the shared package, in a site | `scripts/gates/browser-programs.gate.test.ts` | refused |
| a site that raises lib, as tsc advises | `scripts/gates/planted-defects.test.ts` | refused |
| a site that raises target, which brings the newer lib | `scripts/gates/planted-defects.test.ts` | refused |
| every site given a newer lib | `scripts/gates/planted-defects.test.ts` | refused |
| every site given a newer target | `scripts/gates/planted-defects.test.ts` | refused |
| a typecheck script that skips the site | `scripts/gates/planted-defects.test.ts` | refused |
| `/// <reference lib="es2023" />` in a file of a site | `pnpm exec oxlint` | refused |
| a function of the browser itself, such as `URL.canParse`, which TypeScript gives no date | `pnpm exec tsc -p apps/pragma/tsconfig.site.json` | passes |
| a script written inside its page, which no program reads | `scripts/gates/planted-defects.test.ts` | refused |
| a handler written in a tag, such as `onclick`, of which no page has one | `scripts/gates/run.ts non-module-scripts` | passes |
