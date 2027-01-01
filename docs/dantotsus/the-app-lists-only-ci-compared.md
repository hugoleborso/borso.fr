---
date: 2026-12-23
introduced-at: implementation
detected-at: ci
severity: low
related-pr: '#568'
fix-commits: [self]
eradication-level: 1
eradication-paths: [commitlint.config.js, scripts/gates/app-registration.gate.ts]
time-to-detect: 1 day
tags: [ci, app-registration, previews, commitlint, meta]
zone: commitlint.config.js
recurs: none (first app added since the edge list has a test)
---

# The app lists only CI compared

## User impact

| | Seen | Expected |
| --- | --- | --- |
| Pull request #568, at its opening | Two red CI runs in a row, `commitlint` then `build`, each on a list that did not know the new app | Refused at the commit |

No visitor was touched. Until the `shared-deploy`, a preview of the new app would
have answered a deep link with an error (inferred from the function, not tried).

## Causal chain

- CI refused the branch twice.
  - `commitlint` refused the first commits, which name the app before its rename.
    - The rename replaced the old slug in the scope list, and each commit had been linted alone, on the day it was written.
  - `build` refused `SINGLE_PAGE_APPS`, which did not name the new app.
    - The list lives in `infra/cdk`, and the test comparing it to `apps/` runs before a push only when `infra/` changed.
      - Adding an app changes `apps/`, never `infra/`.

## Root cause of occurrence

*Thought the commit gate knew every list a new app must join, actually it knew
three, and two of the lists were copies of the folders of `apps/`.*

## Detection failure causes

- **Tests:** the comparison existed, in a workspace the change does not touch.
- **Docs:** neither `docs/adding-an-app.md` nor `docs/adding-a-fullstack-app.md` named `SINGLE_PAGE_APPS`.

## Countermeasure

The app joined the list inside #568, which also let the old scope
through. This change removes that exception.

## Eradication

**Type:** structural impossibility (level 1) for the scopes, DevX check (level 2)
for the edge function.

**Reference:** the commit adding this file.

- `commitlint.config.js` reads the scopes from the folders of `apps/`. No list is
  left to forget, and the check that guarded it is deleted.
- `scripts/gates/app-registration.gate.ts` compares `SINGLE_PAGE_APPS` at the commit,
  and the test in `infra/cdk` is deleted. The function runs at the edge, with no
  file system, so its list stays.
- The push lints every commit of the branch, as CI does.

**Proof it can fail:** with `mois-des-darons` misspelt in the function, the check
exits 1 and names the file. `feat(mois-du-daron): x` is refused.

**Similar instances:** `docs/adding-a-fullstack-app.md`, *What has to learn the
application's name*, lists the others with their gate.
