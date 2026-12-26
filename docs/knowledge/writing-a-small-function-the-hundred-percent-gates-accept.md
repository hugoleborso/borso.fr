---
summary: 'Shapes the 100% coverage and mutation gates reject: a `noUncheckedIndexedAccess` guard no test reaches, a named no-op that is an equivalent mutant, a `flatMap` that returns `[]` before a filter, a surviving conditional that signals a design problem. And one root test run with `--coverage` fails on every gated file it does not import; add `--coverage.include=<file>` or use `--changed <base>`.'
triggers:
  paths:
    - '**/*.core.ts'
    - '**/*.utils.ts'
    - '**/*.adapter.ts'
  output:
    - 'does not meet global threshold \(100%\) for scripts/'
---

# Writing a small function the 100% gates accept

Two gates run on every `*.core.ts`, `*.utils.ts` and `*.adapter.ts`: 100% on
all four coverage axes, and a mutation run that fails on a single survivor.
Both are worth having. Both also reject shapes that are perfectly reasonable
in isolation, and knowing which shapes ahead of time saves a cycle each time.

## A guard that satisfies `noUncheckedIndexedAccess` is a branch nothing covers

`tsconfig.json` sets `noUncheckedIndexedAccess`, so indexing an array yields
`T | undefined`. The obvious response is a guard:

```ts
const [mediaType] = contentType.split(';');
if (mediaType === undefined) return false;
```

`String.prototype.split` never returns an empty array, so that branch cannot
be taken, and the branch coverage gate reports the file at 95.83% with no test
able to fix it. The type checker demands the guard and the coverage gate
refuses it.

Reach for an accessor that returns a defined value instead of one that returns
`T | undefined`:

```ts
const separatorIndex = contentType.indexOf(';');
const mediaType = separatorIndex === -1 ? contentType : contentType.slice(0, separatorIndex);
```

Both arms are reachable and both are covered by inputs a test already wants to
pass. The same trick applies to `at(0)`, `match()[1]` and any destructure of a
`split` or `filter` result: prefer `indexOf` plus `slice`, a regex with a
guaranteed group, or a helper that takes a default.

## A named no-op helper is an equivalent mutant

Stryker mutates a function body to an empty block. For most functions that
changes the result and a test kills it. For a helper whose only job is to
return `undefined`, the two forms are indistinguishable:

```ts
function ignoreRefusal(): undefined {
  return undefined;
}
```

becomes `function ignoreRefusal(): undefined {}`, which behaves identically,
survives every test, and cannot be killed by any test that could ever be
written. Inline it instead, because `() => undefined` is already the form
Stryker mutates arrow bodies *to*, so it produces no mutant of its own:

```ts
await dropEveryCache().catch(() => undefined);
```

## A `flatMap` that returns `[]` before a filter is an equivalent mutant

Stryker's array mutator replaces an empty array literal with
`["Stryker was here"]` (read in
`@stryker-mutator/instrumenter/dist/src/mutators/array-declaration-mutator.js`,
version 9.6.1). A `flatMap` that rejects an item by returning `[]` therefore
gets a mutant that lets a placeholder string through. When the next step
filters on a property, the placeholder has none, the comparison is false, and
the placeholder is dropped again. No test can tell the two versions apart.

The fix agent of PR #300 logged this shape on talos's
`computed-sections.core.ts`. The snippet is rebuilt from its log line and from
the code that shipped, so it is inferred, not the committed text:

```ts
facts
  .flatMap((fact) => (isIsoDay(fact.learnedOn) ? [fact] : []))
  .filter((fact) => fact.learnedOn >= windowStart);
```

Reject with a type guard instead. A `filter` holds no array literal, so the
mutant does not exist, and the guard narrows the type as the `flatMap` did:

```ts
facts.filter(isLearnedOnADay).filter((fact) => fact.learnedOn >= windowStart);
```

A `flatMap` whose result is joined or returned as is does not have the
problem: the placeholder reaches the output and a test kills it.

## A surviving conditional mutant is usually a design signal

Two `in` guards inside one shared `try`/`catch` both survived:

```ts
try {
  if ('caches' in globalThis) { … }
  if ('serviceWorker' in navigator) { … }
} catch { … } finally { reload(); }
```

Replacing either condition with `true` throws inside the `try`, the shared
`catch` swallows it, and the observable outcome is the same, so no test can
tell the versions apart. That is not a gap in the tests. It is the code
saying that the two guards do not change anything a caller can see, which was
true and was itself the bug: a browser with no Cache Storage skipped the
worker unregistration as well.

Splitting each lever into its own function with its own `catch` made the
difference observable, and the mutants died to a test asserting that a refused
`caches.keys()` still unregisters the worker. Treat a survivor as a question
about the design before treating it as a missing assertion.

## One root test run with `--coverage` fails on files it never imports

The root `vitest.config.ts` sets `coverage.include` to every gated file under
`scripts/` with a pure suffix (`PURE_FILE_SUFFIXES`) with per-file thresholds. That is how CI catches
a gated file no test imports. It also means one test run alone fails on every
other gated file at 0%:

```text
$ pnpm exec vitest run scripts/strip-heredocs.test.ts --coverage
ERROR: Coverage for lines (0%) does not meet global threshold (100%) for scripts/wiki/wiki-pages.core.ts
```

Measure one file by narrowing the include, which reported 100% on all four axes
(measured on 2026-11-15):

```sh
pnpm exec vitest run scripts/wiki/wiki-pages.core.test.ts --coverage --coverage.include=scripts/wiki/wiki-pages.core.ts
```

Or measure a branch with `pnpm exec vitest run --changed <base-sha> --coverage`,
as `/technical-validation` does. The round-2 validator of PR #353 lost a run to this.

## A guard before a parse is an equivalent mutant when the parse refuses the same value

talos PR #464, `readReadyStep` in `apps/talos/api/src/todos/todos.core.ts`.
An `=== undefined` guard and a `?? ''` fallback sat in front of
`URL.canParse`, which refuses both `undefined` and `''`. Stryker kept a
mutant on each, because removing either changes no answer. Parsing the raw
value with one schema that states the whole rule, `z.url({ protocol })`,
deleted both lines and both mutants.

## Test data built at module level reaches no test

last-loop-lepin PR #513, `archived-race.core.test.ts`. The replay marks were
built once, at the top of the test file. Stryker runs a mutant only against
the tests that covered the mutated line, and a line run while the file loads
belongs to no test. 16 mutants of `archived-race.core.ts` survived (measured
in the PR's technical validation, C03). Building the data inside each `it`,
or in a function the test calls, gave every line a test, and they died.

## See also

- [`docs/standards/10-testing.md`](../standards/10-testing.md) for what the gates cover and why.

## Tests that pass while the mutant lives

From the 72 survivors of PR #593.

- `toMatchObject([{ changes: {} }])` passes when `changes` is undefined. Use
  `toEqual` on a field whose absence is a defect.
- A fake store that returns rows in write order hides a missing sort. A real
  IndexedDB `getAll` returns them in key order, so the fake sorts by key.
