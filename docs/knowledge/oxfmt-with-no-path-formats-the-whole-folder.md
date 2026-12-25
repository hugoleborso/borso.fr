---
summary: '`oxfmt` given no path formats the whole current folder in place, so an unquoted empty variable (`oxfmt $FILES`) rewrites the repository; test the variable first.'
triggers:
  commands:
    - '\boxfmt\b[^|;&]*\$'
---

# `oxfmt` with no path formats the whole folder

`oxfmt --help` says it of `PATH`: « If not provided, current working directory
is used », and `--write` is the default. On PR #580 an agent ran
`pnpm exec oxfmt $F` with `F` empty and it formatted the repository (friction
log, 2026-12-24 10:57). Replayed on a folder of one file, the call exits 0 and
rewrites it (measured, 2026-12-25).

Write `[ -z "$F" ] || pnpm exec oxfmt $F`. A commit formats what it stages, so
the call is rarely needed.
