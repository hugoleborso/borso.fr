---
summary: 'Vitest 4.1.11 run by an agent prints no `console.log` from a passing test; add `--reporter=default` to see it, instead of writing the value to a scratch file.'
triggers:
  paths:
    - 'apps/*/cdk/test/**/*.test.ts'
    - 'infra/cdk/test/**/*.test.ts'
  commands:
    - '\bvitest\b[^|;&]*\bcdk/test\b'
    - '\bvitest\b[^|;&]*--project[ =]core\b'
---

# Vitest hides the console of a passing test from an agent

On PR #377 a technical validator met it again with a probe test in pragma's
core project, and made the probe fail an assertion to see its values.

On PR #234 an implementer added a `console.log` to a CDK test in pragma to read
a synthesized resource. The test passed and printed nothing, so the value went
to a scratch file instead.

Measured on 2026-10-29, Vitest 4.1.11, `apps/pragma`, a core-project test that
logs `PROBE-LOG-LINE` and passes:

| Command | Lines with `PROBE` |
| --- | --- |
| `vitest run --project core <file>` | 0 |
| `vitest run --project core --silent=false <file>` | 0 |
| `vitest run --project core --reporter=default <file>` | 1 |

The config sets neither `silent` nor a reporter, and nothing rewrites the
command. So the reporter Vitest picks when an agent runs it
drops the console of a passing test (inferred from the table). `--silent=false`
does not bring it back. `--reporter=default` does.

A failing test still prints its console, so the trap is only when you log in
order to read a value.

## A scratch test that matches no include runs nothing

On PR #496 a scratch `api/src/week-load/zz-dbg.test.ts` printed nothing, even
with `--reporter=default`. It never ran. Talos's `core` project includes only
layer suffixes under `api/src` (`*.core.test.ts`, `*.utils.test.ts`,
`*.adapter.test.ts`, `*.schema.test.ts`), so Vitest answers with its filter and
include lists and no test (measured on 2026-12-14 with a `zz-probe.test.ts`).
Name a scratch test with its layer's suffix, such as `zz-probe.core.test.ts`.
