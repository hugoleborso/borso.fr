---
summary: 'Ways a mutant survives a test that looks sufficient: a one-line `Stryker disable`, `toContain` blind to a prepended digit, an equivalent mutant, dead code, a call at `describe` level, `toHaveBeenCalledWith` blind to `undefined`, a `vi.resetModules` re-import, and a test that fails alone, whose kills are false. `# timeout` counts detected mutants, not survivors.'
triggers:
  output:
    - '#\d+\.\s*\[Survived\]'
    - 'Survived\s*\|?\s*[1-9]'
    - '# timeout'
---

# Three ways a mutant survives a test that looks like it covers it

From the hardening pass that took this repository's own tooling from 77.40% to
100% with zero survivors. All three are cases where the test reads as
sufficient and is not.

## A `Stryker disable next-line` comment covers exactly one line

The comment applies to the line immediately after it — after the whole comment
block, not after each line of it. So this covers only `sources`:

```ts
// Stryker disable next-line ArrayDeclaration: equivalent mutant, because the
// fallback stands in for a key the map has no entry for and the loop body
// reads only `verdict`.
const sources = readSources();
return sources
  .filter((each) => each.kind === 'gate') // <- mutants here are NOT disabled
  .map((each) => each.name);
```

A statement spread over several lines needs the disable on the line the mutant
is actually reported on, which is the line with the operator, not the line the
statement starts on. Read the survivor's reported line number rather than
assuming it is the head of the expression.

A disable names a mutator, not a mutant. On one line, it covers every mutant
of that mutator. On PR #518, a `MethodExpression` disable written above
`text.normalize('NFD').replaceAll(...).trim().toLowerCase()` for the
equivalent `toUpperCase` mutant also hid the mutants that drop `.trim()` and
the accent fold. Stryker's killed count fell from 15 to 14 (measured). Moving
the equivalent call to its own line,
`return withoutAccents.toLowerCase();`, brought it back to 15 killed and 0
survived (measured). Compare the killed count before and after a disable.

Better still: if you are writing a disable, check first whether the code can be
rewritten so no mutant exists. Two `OptionalChaining` suppressions in
`defects.core.ts` went away when a `matchAll` scan became an `indexOf` walk, and
an `ArrayDeclaration` one went away when a `?? []` fallback stopped being needed.
A suppression is a claim a reviewer has to re-derive; code with nothing to
suppress is better.

## `toContain` cannot see a changed leading digit

```ts
expect(report).toContain('5 more file(s)');
```

passes against the mutant that renders `55 more file(s)`, because the mutated
string still contains the expected substring. Any assertion that a number
appears in rendered text has this hole for every mutation that *prepends*
digits.

Assert the whole line, or match with an anchored pattern:

```ts
expect(report).toMatch(/^5 more file\(s\)/m);
```

## A regex mutant that only moves a capture-group boundary is always equivalent

For a rewrite of the form "match a keyword and re-emit what followed":

```ts
statement.replace(/\bCREATE TABLE(\s+(?!IF\s+NOT\s+EXISTS))/, 'CREATE TABLE IF NOT EXISTS$1');
```

Stryker will mutate the capture group's boundary. Because whatever the group
captures is re-emitted verbatim through `$1`, moving that boundary produces the
identical output for every input the function can receive. The mutant is
genuinely equivalent and no assertion can kill it — this idiom cannot reach
100% without a justified disable.

If the 100% threshold matters more than the idiom, restructure so the
whitespace is matched by a lookahead rather than captured:
`/\bCREATE TABLE(?=\s)(?!\s+IF\s+NOT\s+EXISTS)/` with no `$1` in the
replacement. That is what the migration rewrites in `infra/cdk` do now, and it
fixed a real bug at the same time — the greedy `\s+` inside the lookahead
backtracked to one character, so a statement with two spaces before `IF NOT
EXISTS` had the clause doubled.

See also
[`a-green-mutation-gate-is-not-a-green-coverage-gate.md`](../dantotsus/a-green-mutation-gate-is-not-a-green-coverage-gate.md)
and
[`a-sed-delimiter-disarmed-the-mutation-gate.md`](../dantotsus/a-sed-delimiter-disarmed-the-mutation-gate.md).

## The mutant survives because the code it mutates is dead

Three survivors from PR #100, all the same shape, none of them a missing
test:

```
[Survived] ConditionalExpression   site/src/lib/formatters.utils.ts:32
-     if (Number.isNaN(dueEpochMs)) return false;
+     if (false) return false;
```

`NaN < nowEpochMs` is already `false`, so the guard the mutant deletes
changes nothing, and no test can tell the two versions apart — because there
is nothing to tell apart. Same for a `if (songId === null) return null;`
sitting above a `find(...)?.title ?? null` that answers `null` for a null id
on its own.

The instinct on a survivor is to add an assertion. When the mutant is
equivalent, an assertion cannot kill it: the correct move is to delete the
guard, and the survivor was the gate pointing at redundant code rather than
at a hole in the suite. Both deletions above shipped, and the score went to
100% by *removing* lines.

The third survivor was a real test weakness and did need a better input:

```
[Survived] EqualityOperator   site/src/routes/compos/compos-page.core.ts:42
-     .filter((instrumentIds) => instrumentIds.length > 0).length
+     .filter((instrumentIds) => instrumentIds.length <= 0).length
```

The test passed `{one non-empty, one empty}`, so counting the non-empty and
counting the empty both answered 1. Three members — two holding something,
one sitting out — tell the two apart.

So the triage on a survivor is one question before writing any test: **would
the original and the mutant ever answer differently?** If no, the code is
redundant and the fix is a deletion. If yes, the inputs are too symmetric and
the fix is a better case.

## A subject rendered at `describe` level hides every mutant in it

Stryker activates one mutant per test and judges it by the tests that run
while it is active. A test file that renders or computes its subject in the
body of a `describe`, outside any `it`, runs that code once while the file is
collected, before any mutant is active, and every `it` then asserts on that
one unmutated result. On PR #162 66 mutants survived in a module whose tests
all passed, and every one was killed once the call moved inside the tests.

The tell: a whole file's mutants survive at once, including ones that would
obviously change the output. Look for work done at `describe` level before
writing a single new assertion.

## A call made at `describe` level is covered by no test

`stryker.shared.js` sets `coverageAnalysis: 'perTest'`, so Stryker runs only
the tests that covered a mutant. Code a test file calls in the `describe`
body, outside any `it`, runs at collection time and is credited to no test.
Every mutant in it then reports as survived, which reads as missing
assertions. On PR #263, 29 mutants in `buildGatewayIndicators` survived for
this reason while the assertions on its result were all there (measured).
Move the call into each `it`, or into a helper each `it` calls.

## `toHaveBeenCalledWith` reads `body: undefined` as no `body`

`toHaveBeenCalledWith` compares arguments with recursive equality, which
treats a property set to `undefined` as a missing one. On PR #261 two mutants
that made the streaks report send `{ body: undefined }` for a plain `Error`
survived, because the test expected the call without `body` (commit
`4a12e46`). Compare the call with `toStrictEqual` on `mock.calls[0]`, which
tells the two apart.

## A test that re-imports a module turns its constants into live mutants

A constant declared at the top of a module is evaluated once, when the module
loads, which Stryker calls a static mutant. `stryker.shared.js` sets
`ignoreStatic: true`, so those are normally skipped. A test that calls
`vi.resetModules()` and imports the module again evaluates the constant inside
that test, so per-test coverage credits the constant to it and Stryker runs
the mutant against that test alone (inferred from `ignoreStatic` and the
two log lines below).

On PR #290 the adapter test re-imported `wide-event.core.ts`. Its constants
were then tested only by the adapter test, which never read them, and they
survived though the core test asserted their values (logged by `wide-events`
and `wide-events-rollout`). They passed once the one function that read them,
`selectRouteName`, moved to a module the adapter does not import.

Read a surviving constant as a question about which test loads its module.
Keep `vi.resetModules()` out of a test of a module that imports a gated one,
or move the constant beside the function that reads it, in a module that
test does not load.

## The `# timeout` column of the report is not survivors

_2026-11-13_ (PR #321, `mutation-fix-01`): a brief read the `4` under
`# timeout` in Stryker's clear-text table as four survivors and pointed the fix
at `review-event-store.adapter.ts`. A timed-out mutant counts as detected. The
real survivor was in `deck-folders.adapter.ts`, in the `# survived` column.
Read the survivors from the `[Survived]` lines above the table, which name the
file and line, not from a column count.

## A test that needs its neighbour kills every mutant it covers

Stryker runs only the tests that cover a mutant. A test that passes after the
one before it and fails alone then fails for any mutant, and each failure
counts as a kill. On PR #552, 9 tests in 6 page files did that. The score read
100, and 14 mutants survived in 9 files once each test passed alone (logged by
`main` and `alone`).

The tell: a mutant plain Vitest passes is reported Killed, by a test about
something else. Run that test alone with `vitest run <file> -t '<name>'`. If it
fails, give it its own setup, or join it to the test it follows.

`--sequence.shuffle.tests` asks for more than this. Tried on borsouvertures
after the fix, it failed 9 tests that all pass alone, because a page suite
shares one application's stores. It is not a gate for those files.
