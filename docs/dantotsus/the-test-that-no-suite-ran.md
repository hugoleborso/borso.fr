---
date: 2027-01-01
introduced-at: implementation
detected-at: local
severity: low
related-pr: '#633'
fix-commits: [self]
eradication-kind: check
eradication-paths: [scripts/quality/check-tests-nobody-runs.ts, .husky/pre-commit, .github/workflows/ci.yml, scripts/app-core-tests.test.ts]
time-to-detect: six hours
tags: [vitest, tests, shared, gates, ci]
zone: packages/shared/vitest.mutation.config.ts
recurs: none (the-browser-test-config-that-ran-every-unit-test is the opposite miss)
---

# Shared form: 2,696 test files of 2,697 run instead of all

## User impact

Nobody saw a defect. The submit button that names a refused field was given to
every site with a test that had never run. Run for the first time six hours
later, 2 of its cases failed, because they expected an older text.

## Causal chain

- `form.hook.test.tsx` was committed at 18:47 on 2026-12-31, and no run printed its name.
  - because `packages/shared` took its tests from this pattern:

    ```ts
    include: ['[a-z]*/**/*.test.ts'],
    ```

    - because every test of the package was a `.test.ts` until that day. The
      applications take both endings, each in a pattern of its own.
      - because a pattern leaves a file out in silence. Vitest prints the count
        of the files it found, and none of those it did not.

**Trigger.** Add a `.test.tsx` whose only case is `expect(1).toBe(2)` to
`packages/shared/form`, with the pattern above, then `pnpm exec vitest run`. It passes.

## Root cause of occurrence

*Thought a file named like a test is run by the suite of its package, actually
each package chooses by a pattern of its own, and this one chose `.test.ts`.*
(Method)

## Detection failure causes

- **Types:** the package type-checked `**/*.ts` alone, so the file was not read there either.
- **Coverage:** the hook it tests is no gated file, and nothing asked for its lines.
- **The commit and the push:** they run the tests a change affects, and Vitest said it had found none to run.
- **The push of 2027-01-01** found it by chance. It refused a gated file beside it for its coverage, and the missing cases were in this test.

## Options

| Option | Seen at | Result |
| --- | --- | --- |
| Widen the pattern of this package alone | ours | The next package does it again. Done, and not enough |
| One pattern for every package, written once | ours, reasoned | The projects of an application split its tests by what they need, so each keeps patterns. A file can still fall between two |
| Ask Vitest which files it takes, and compare with git | [Vitest, `vitest list`](https://vitest.dev/guide/cli#vitest-list) | 3.3 s for the 2,697 files, 1.1 s for one. **Shipped** |
| A lint rule on the name of a test file | ours, reasoned | It would repeat each pattern by hand. Set aside |

## Countermeasure

`packages/shared` takes `.test.ts` and `.test.tsx`, in its tests and its types.
The two cases expect the text of today.

## Eradication

`scripts/quality/check-tests-nobody-runs.ts` asks each Vitest configuration for
its files and refuses a tracked test file none of them takes. The commit asks for
the files it adds, and for all when it changes a configuration. CI asks for all.

It does not ask whether a command runs that configuration. For the applications,
`scripts/app-core-tests.test.ts` refuses a project whose name CI never runs.

**Reference:** the commit that adds `scripts/quality/check-tests-nobody-runs.ts`.

```diff
+ queue_node_check tests-nobody-runs \
+   '^(A .*\.test\.[cm]?[jt]sx?|. (.*/)?vitest\.[a-z.]*config\.ts|…)$' \
+   scripts/quality/check-tests-nobody-runs.ts --staged
```

**Success check.** On 2027-01-15, `pnpm exec tsx scripts/quality/check-tests-nobody-runs.ts`
names no file on `main`. It named 1 of 2,697 before.

| Way | Run | Result |
| --- | --- | --- |
| The pattern of `packages/shared` goes back to `.test.ts` | that pattern staged, then `scripts/quality/check-tests-nobody-runs.ts --staged`, which names the test of the form | refused |
| A commit adds a `.test.tsx` to a package that takes `.test.ts` | an empty one staged in `infra/shared`, then `scripts/quality/check-tests-nobody-runs.ts --staged`, which names it | refused |
| A test file is named `.spec.ts` or `-test.ts` | `git ls-files '*.spec.ts' '*-test.ts'`, which the check does not read | passes |
| a project that CI never runs | `scripts/app-core-tests.test.ts` | refused |
| A new package has a configuration of its own that no command names | `scripts/quality/check-tests-nobody-runs.ts` exits 0 | passes |
