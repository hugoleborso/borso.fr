---
summary: '`form.reset(values)` in TanStack Form leaves the form untouched, so the next render that passes other `defaultValues` to `useForm` replaces them; write a value the member chose with `setFieldValue`.'
triggers:
  commands:
    - 'form\.reset\('
  paths:
    - 'apps/.*/site/src/.*Form\.tsx'
---

# `form.reset(values)` is replaced at the next render

`reset(values)` stores `values` as the form's default values and clears the
touched state of every field (read in `@tanstack/form-core` 1.33.6,
`FormApi.ts`, `reset`). `useForm` calls `update` at each render, and `update`
writes the `defaultValues` it is given over the form's values while the form
is not touched (same file, `shouldUpdateValues`).

On PR #597 the song edit form called `form.reset(next)` when a member picked a
Deezer track. The page rendered again with the loaded song as `defaultValues`,
and the pick was gone (friction log, 2026-12-26 13:14).

Write what a member chose with `form.setFieldValue`, which marks the field
touched. `listChangedFields` in `apps/pragma/site/src/lib/form-values.utils.ts`
gives the fields to write when a whole draft changes. Keep `reset` for the
values the server sent back after a save.
