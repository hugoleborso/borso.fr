# Invariants of talos, in `api/src/pages`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/talos/`.

## Page

- A page's title is its first top-level heading.

Held by: `domain/markdown-page.core.test.ts` › reads the first level one heading
