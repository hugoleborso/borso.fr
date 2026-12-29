---
summary: 'CI runs a shell gate only on a tree where it passes, so give each way its defect can be written a row in PLANTED_DEFECTS of scripts/planted-defects.test.ts.'
triggers:
  paths:
    - 'scripts/check-*.sh'
    - '.husky/*'
---

# CI only ever runs the shell gates on a green tree

Pre-commit and CI run each gate on a tree where it is expected to pass, so
nothing there exercises its refusal. `scripts/planted-defects.test.ts` does. For
every `scripts/check-*.sh` it builds a scratch repository, runs the gate on a
clean case it must accept, plants the defect and expects the gate to name it. A
gate with no row fails the suite.

One row proves one way of writing the defect. Plant the others too: the same
tag over two lines, its attributes in another order, a file in the other site
layout. Three gates that read HTML line by line passed such a page until
2026-12-29. See
[the dantotsu](../dantotsus/three-gates-that-read-a-tag-one-line-at-a-time.md).

A gate that counts lines from `git diff --numstat` needs `--no-renames`: with
rename detection a moved file prints as `docs/{knowledge => dantotsus}/moved.md`,
which no path pattern matches.
