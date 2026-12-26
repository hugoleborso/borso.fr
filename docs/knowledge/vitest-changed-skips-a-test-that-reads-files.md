---
summary: '`vitest --changed` and `vitest related` select a test only through its imports, so a test that finds its subjects with `readdirSync` or a `?raw` glob is skipped when they change; a lazy module-level `import.meta.glob` puts them in its graph.'
triggers:
  commands:
    - 'vitest\s+(run\s+)?.*--changed\b'
    - 'vitest\s+related\b'
---

# `vitest --changed` skips a test that reads files

`--changed <base>` and `vitest related <file>` walk each test's module graph.
A test that reads its subjects from the disk has none of them in that graph.

On PR #406 the design token test of pragma scanned every site source with
`readdirSync`. The pre-push run, which uses `--changed`, skipped it, and an
undefined `bg-surface` failed first in CI's full run (measured, CI run
45788107468, job `app-tests (pragma)`).

What selects the test, measured with `vitest related --run --project core
site/src/routes/sessions/SessionGearPage.tsx` on 2026-11-26:

| How the test lists its files | Selected |
| --- | --- |
| `readdirSync` walk | no |
| `import.meta.glob(..., { query: '?raw', eager: true })` | no |
| `import.meta.glob([...])`, lazy, inside a `describe` callback | no |
| `import.meta.glob([...])`, lazy, in a module-level `const` | yes |

The lazy glob loads nothing, so the test still reads the content with
`readFileSync` on the glob's keys. See
`apps/pragma/site/src/lib/design-tokens.utils.test.ts`.

A key is the path from the test file. A pattern that climbs, such as
`../*/*.ts`, gives the files of the test's own folder back as `./name.ts` and
the others as `../slice/name.ts`. The sweep of PR #588 read the first part of
each key as a folder and listed thirteen file names as slices. Resolve each
key against the test's folder before reading a folder name from it, as
`apps/pragma/api/src/realtime/derived-read-roots.test.ts` does.

On PR #588 a fix round added `truncate` to a component, its `--changed` run
passed, and `screens-fit.test.tsx` failed first in CI, 26 minutes later. That
test used the eager `?raw` glob inside a function. The sweep converted it and
eleven more, and `oxlint:borso/site-test-lists-sources-as-modules` now refuses
the three unselected shapes in a front-end test
([the-name-cutting-test-no-changed-run-selected](../dantotsus/the-name-cutting-test-no-changed-run-selected.md)).

A `.sql` file is not a module, so a glob does not help there. The shared
`listRerunTriggers` of `scripts/vitest-coverage-gate.ts` names the
migrations instead, and a changed one reruns the whole project of its app
([the-new-table-no-local-test-saw](../dantotsus/the-new-table-no-local-test-saw.md)).
The pre-push runs `test:core` only, so each app's `migrations.audit.test.ts`,
a back-end test, still runs first in CI.

A test that spawns a shell script by path is skipped the same way. On PR #455,
`pnpm exec vitest run --changed <sha>` at the repository root printed
`No test files found` and exited 0, although
`scripts/preflight-cloudfront-aliases.sh` had changed and
`scripts/preflight-cloudfront-aliases.test.ts` runs it (measured by the
technical validator). Run the test that names the script, found with
`grep -rl <script-name> --include='*.test.ts' .`.

## `--update` takes the word after it

`vitest run --update <file>` reads the file as the value of `--update [type]`
and runs the whole project (PR #593). Put the file first, or write
`--update=all <file>`.
