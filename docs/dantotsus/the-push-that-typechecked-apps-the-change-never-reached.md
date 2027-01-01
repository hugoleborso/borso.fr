---
date: 2026-12-31
introduced-at: implementation
detected-at: local
severity: low
related-pr: '#610'
fix-commits: [self]
eradication-kind: removed
eradication-paths: [.husky/pre-push, scripts/pre-push-apps.sh, scripts/deploy/apps-importing-shared.sh]
time-to-detect: four days
tags: [pre-push, gates, typescript, ci, hooks]
zone: .husky/pre-push
recurs: [the-lists-that-named-the-apps-by-hand]
---

# Pre-push: 9 applications type-checked and tested for one shared module instead of the 2 that import it

## User impact

An agent that changes one module of `packages/shared` waits, at its push, for
applications the change cannot reach. CI already leaves them out.

| | Seen | Expected |
| --- | --- | --- |
| Push of `packages/shared/oauth/oauth-request.adapter.ts` | types and tests of 9 applications | of the 2 that import it, as CI |
| The 78 modules of `packages/shared`, one at a time | 9 applications each | 5.0 on average, 4 at the median |
| The 37 commits that touched the package since 2026-12-13 | 9 applications each | 8.1 on average |

Measured on 2026-12-31 by running `apps-importing-changed-module.ts` on each
module, then on the files of each commit. A real commit changes several
modules at once, so its gain is smaller than that of one module. The seconds
saved were not measured.

## Causal chain

- The push starts the types and the tests of nine applications.
  - because `.husky/pre-push` asks which applications depend on the package,
    and all nine do:

    ```sh
    scripts/deploy/apps-importing-shared.sh '["shared"]' | jq -r '.[]'
    ```

    - because pull request #610 moved the question « which applications import
      this module » to a new script, and gave it to `ci.yml` alone.
      - because the header of `apps-importing-shared.sh` listed who reads it,
        and the hook was not in the list: « ci.yml tests them, and deploy.yml
        and preview.yml synthesize them ». #610 rewrote that very sentence.

**Trigger.** `echo packages/shared/oauth/oauth-request.adapter.ts | scripts/pre-push-apps.sh`
prints 2 applications. The line above prints 9.

## Root cause of occurrence

*Thought the readers of a script are those its header names, actually the hook
had read it since the day it was written, and only `git grep` says so.*
(Material)

Commit `0ef753e6d` wrote the script, its header and the call in the hook
together, and the header already left the hook out.

## Detection failure causes

- **CI:** it never runs the hook, and its own narrowing worked.
- **Test:** the hook's rule was inline shell, which no test could call.
- **Review of #610:** the spec asked for « a CI that never runs longer than five minutes », so the push was in no assertion to check.
- **The person who pushes:** the hook prints the nine names, and does not say that CI would take fewer.

## Options

| Option | Seen at | Result |
| --- | --- | --- |
| Leave it | ours, measured | 9 applications for any shared change |
| Ask the script CI asks | ours, `scripts/deploy/apps-importing-changed-module.ts` | 5.0 of 9 for one module, 8.1 of 9 for a real commit. **Shipped** |
| Ask the workspace which packages depend on the changed one | [pnpm](https://pnpm.io/filtering), installed: `--filter "...[<since>]"` « selects all the packages changed since the specified commit », and those that depend on them | Set aside: it stops at the package, and all nine applications depend on it |
| Take the types off the push | `ci.yml` runs `pnpm run typecheck` on every application | Not run. A type error in the changed application would come back from CI instead of the push |

## Countermeasure

`scripts/pre-push-apps.sh` reads the changed paths and prints the applications
to check. Four cases of `scripts/pre-push-apps.test.ts` hold it. A shared file
no import traces, such as a global type, still reaches all of them.

A type error in an application the tracer misses is now met by CI, which
type-checks every application on every pull request (`ci.yml`, `pnpm run
typecheck`). The push used to meet it first.

## Eradication

The hook no longer holds a rule of its own for who a shared change reaches. The
header of the wide script no longer lists its readers. It says what its answer
is for, a deploy, and names the script that answers for tests.

**Reference:** the commit adding this file.

```diff
-      scripts/deploy/apps-importing-shared.sh '["shared"]' | jq -r '.[]'
+changed_app_slugs=$(printf '%s\n' "$changed" | scripts/pre-push-apps.sh)
```

**Gone:** the wide question asked by a test station, and the hand-kept list of readers that hid it
**Search:** `git grep -n 'scripts/deploy/apps-importing-shared.sh' -- .husky .github/workflows scripts`, which finds `deploy.yml` and `preview.yml`, both choosing what to synthesize, and the script's own usage line
