---
date: 2026-12-26
introduced-at: implementation
detected-at: ci
severity: medium
related-pr: '#588'
fix-commits: [self]
eradication-level: 2
eradication-paths: [lint-rules/site-test-lists-sources-as-modules.js, lint-rules/site-test-lists-sources-as-modules.test.js, apps/pragma/site/src/screens-fit.test.tsx, apps/pragma/api/src/realtime/derived-read-roots.test.ts]
time-to-detect: 26 minutes
tags: [vitest, testing, frontend, ci, test-selection]
zone: apps/pragma/site/src/screens-fit.test.tsx
recurs: [the-new-table-no-local-test-saw]
---

# The name-cutting test no changed-file run selected

## User impact

| | Seen | Expected |
| --- | --- | --- |
| PR #588, the first CI run after it opened, 04:38 UTC | `app-tests (pragma)` red, 1 test failed of 6,726: `screens-fit.test.tsx` refused `truncate` in `BandSpotifyRow.tsx` (job log) | Green. The agent that wrote the class reads the refusal before it commits |
| The fix round of 04:12 UTC, commit `39e90c732` | Its changed-file run passed, and the pipeline opened the pull request on it | The same refusal, 26 minutes earlier and before any pull request |

## Causal chain

- CI was the first run to execute the test that forbids cutting a name.
  - Every local run of the pipeline is `vitest run --changed <sha>`, which selects a test through its module graph.
    - `screens-fit.test.tsx` listed the components with `import.meta.glob(..., { query: '?raw', eager: true })` inside a function, so no component was in its graph.
      - `vitest related --run --project core site/src/components/organisms/BandSpotifyRow.tsx` selected 6 files, and not that one (measured before the fix).
  - Ten more front-end tests listed their sources the same way, or with `readdirSync` (`grep -rln` over `apps/*/site/src`).

## Root cause of occurrence

*Thought a test that scans every source runs whenever a source changes, actually a changed-file run only knows the files a test imports.*

`docs/knowledge/vitest-changed-skips-a-test-that-reads-files.md` has said so
since PR #406, with the table of what is selected. That fix converted one test
and wrote the entry. Nothing refused the next test written the old way.

## Detection failure causes

- **Local, the fix round:** `--changed` skipped the test, as above.
- **Visual validation, run 2:** it saw the ellipsis and wrote it as a question, because the rule lives in a test the validator does not run.
- **Knowledge:** the entry fires on a `vitest --changed` command, which is every run. It names no file to fix.

## Countermeasure

The eleven tests now list their sources with a lazy `import.meta.glob([...])`
in a module-level `const` and read each key with `readFileSync`. With `truncate`
planted in `BandSpotifyRow.tsx`, the same `vitest related` run selects 8 files
and fails on "cuts no name in any component but the closed select" (measured).

## Eradication

**Type:** DevX check (level 2). `oxlint:borso/site-test-lists-sources-as-modules`
refuses, in a front-end test, a `readdirSync`, a glob that carries a `query`,
and a glob outside a module-level `const`.

**Reference:** the commit adding this file.

```diff
- const sources = import.meta.glob<string>('./components/**/*.tsx', { query: '?raw', import: 'default', eager: true });
+ const COMPONENT_MODULES = import.meta.glob(['./components/**/*.tsx', '!./**/*.test.tsx']);
```

**Proof it can fail:** a planted `apps/pragma/site/src/zz-plant.test.ts` with a
`readdirSync` import and an eager `?raw` glob inside `it` got two
`borso(site-test-lists-sources-as-modules)` errors from `pnpm exec oxlint`
(measured). The rule's own test holds six refused shapes.

**Similar instances:** `grep -rln readdirSync apps/*/api/src --include='*.test.ts'`
finds one back-end test that scanned TypeScript sources,
`apps/pragma/api/src/realtime/derived-read-roots.test.ts`. It is converted here,
and `vitest related` on `api/src/setlists/setlists.service.ts` now selects it
(measured after, not before). The rule stops at front-end tests, because the
other back-end hits are each app's `migrations.audit.test.ts` and
`apps/mois-des-darons/cdk/test/stack.test.ts`, which list `.sql` files. A glob
cannot hold those, and `listRerunTriggers` already reruns their project. A
module-level eager glob with no `query`, as the i18n catalogue tests use, stays
allowed. Its selection by `--changed` is assumed from the table, not measured.
