# Invariants of talos, in `api/src/pages`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/talos/`.

## Page

- A page's title is its first top-level heading.

Held by: `domain/markdown-page.core.test.ts` › reads the first level one heading
