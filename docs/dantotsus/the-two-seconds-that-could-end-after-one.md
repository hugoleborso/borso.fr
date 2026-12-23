---
date: 2026-12-23
introduced-at: implementation
detected-at: review
severity: medium
related-pr: '#532'
fix-commits: [98421a279, 6285b948d]
eradication-level: 4
eradication-paths: [apps/pragma/api/src/oauth/oauth.controller.test.ts, apps/pragma/api/src/auth/account-handling.adapter.test.ts]
time-to-detect: three days on main
tags: [pragma, oauth, better-auth, testing]
zone: apps/pragma/api/src/auth/account-handling.adapter.ts
recurs: none (no earlier entry has a duration cut by a rounded clock)
---

# The two seconds that could end after one

## User impact

An assistant connected to pragma that repeats a refresh whose answer it lost could be signed out, and its member had to connect it again. How often it happened in production is unknown.

| Rotation at | Sent again after | Seen | Expected |
| --- | --- | --- | --- |
| .900 of a second | 1.2 s | 400 `invalid_grant`, grant revoked | the same tokens |
| .000 of a second | 1.9 s | the same tokens | the same tokens |

Measured by the technical validator on the local database, report 2026-12-23-0711.

## Causal chain

- The grant was revoked 1.2 s after the rotation.
  - The library treats a rotated token as stolen once `rotationReplayExpiresAt` has passed.
    - That moment was 1.1 s after the rotation, because it is counted from `iat`:

      ```js
      const iat = Math.floor(Date.now() / 1e3);
      rotationUpdate.rotationReplayExpiresAt = new Date((iat + reuseInterval) * 1e3); // ❌ up to 1 s early
      ```

      - pragma passed `2`, the number of seconds its rule promises.

## Root cause of occurrence

*Thought an interval of two seconds runs from the rotation, actually the library runs it from the start of the second the rotation fell in, so it lasts between one and two.*

Read in `@better-auth/oauth-provider` 1.7.31, `dist/authorize-J-KKLn2h.mjs`, the two lines above.

## Detection failure causes

- **Tests:** the one test sent the second request at once, so any interval passed.
- **Invariant:** `INVARIANTS.md` said two seconds and named that test, which measured none.
- **Review of PR #532:** the number in the code equalled the number in the rule.
- **CI:** the same test failed on 2026-12-23 for another reason, its exact 3,600 seconds. The review of that fix is what found this.

## Countermeasure

pragma passes three seconds, two for its rule and one for the rounding. A repeat is answered for at least two seconds and at most three.

## Eradication

**Type:** detection (level 4)

**Reference:** commit [`98421a279`](https://github.com/hugoleborso/borso.fr/commit/98421a279) and [`6285b948d`](https://github.com/hugoleborso/borso.fr/commit/6285b948d).

```diff
+ const SECOND_LOST_WHEN_THE_ROTATION_MOMENT_IS_ROUNDED_DOWN = 1;
```

The end-to-end test holds the clock at .900 of a second and repeats the request 1.999 s later, then 3 s later.

**Proof it can fail:** with the constant at 0, `answers a refresh sent again just under two seconds after its rotation` fails and the 32 others pass.

**Similar instances:** `git grep -n "refreshTokenReuseInterval\|refreshReuseIntervalSeconds"` finds pragma alone. talos dropped its authorization server in PR #546.
