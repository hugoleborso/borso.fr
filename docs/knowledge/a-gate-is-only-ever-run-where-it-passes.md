---
summary: 'Pre-commit and CI run a gate only on a tree where it passes, so give each way its defect can be written a row in PLANTED_DEFECTS of scripts/gates/planted-defects.test.ts.'
triggers:
  paths:
    - 'scripts/gates/*.gate.ts'
    - '.husky/*'
---

# A gate only ever runs on a green tree

Pre-commit and CI run each gate on a tree where it is expected to pass, so
nothing there exercises its refusal. `scripts/gates/planted-defects.test.ts` does. For
every gate of `scripts/gates/` it gives a clean tree the gate must accept,
plants the defect and expects the gate to name it. A gate with no row fails the
suite.

The runner already refuses a gate that recognised nothing. It cannot see a net
that is too narrow, or a judge that answers "holds" wrongly. One row proves one
way of writing the defect, so plant the others too. See
[the dantotsu](../dantotsus/a-gate-that-recognised-nothing-printed-success.md).

A gate that counts lines from `git diff --numstat` needs `--no-renames`: with
rename detection a moved file prints as `docs/{knowledge => dantotsus}/moved.md`,
which no path pattern matches.
