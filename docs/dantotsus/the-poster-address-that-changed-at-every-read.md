---
date: 2026-12-26
introduced-at: conception
detected-at: local
severity: low
related-pr: '#410'
fix-commits: [self]
eradication-level: 4
eradication-paths: [apps/pragma/api/src/concert-registrations/concert-poster.service.ts, apps/pragma/api/src/concert-registrations/concert-registrations.core.ts, apps/pragma/api/src/concert-registrations/concert-registrations.controller.test.ts]
time-to-detect: 29 days
tags: [caching, s3, offline, pragma]
zone: apps/pragma/api/src/concert-registrations/concert-registrations.service.ts
recurs: none (no earlier entry holds an address signed inside a list)
---

# The poster address that changed at every read

## User impact

| | Seen | Expected |
| --- | --- | --- |
| A member's phone, while a concert has a poster | The announcements list is downloaded whole at each refresh (read in the code, then reproduced in the test) | `304`, as for each list nobody changed |

## Causal chain

- The server answers 200 with a new body for a list nobody changed.
  - The entity tag is a hash of the body, and the body differs.
    - `posterUrl` held an address signed at each read, `await mintPosterUrl(concert.posterS3Key, now)`.
      - A signature carries its date and the session token of the Lambda instance.

## Root cause of occurrence

*Thought a signed address names the file, actually it names one permission to read it, for five minutes.*

The list was written in PR #410, before a phone compared lists. PR #593 made the
comparison the way every list stays cheap, and the plan's first slice noted that this one
would never match (`runs/.../agents/implementation-01.md`).

## Detection failure causes

- **Review and visual validation:** no bucket runs locally, so no seeded concert has a poster, and every list answered 304.
- **The pipeline:** the note sat in an agent's report, and no later agent had it as a task.

## Countermeasure

The lists carry `/api/concert-registrations/concerts/<id>/poster?file=<name>`. That route
signs the address when a browser asks for the picture, and redirects to it. The browser
keeps the redirect for four of the five minutes the signature lasts. The site puts the
API's host in front, because a preview's API answers on a host of its own. On the preview
of PR #599, the route served the 1414 x 2000 poster of a real concert (measured).

## Eradication

**Type:** detection (level 4). A test reads the announcements twice, ten minutes apart, and
expects 304 for the second.

**Reference:** the commit adding this file.

```diff
- posterUrl: await mintPosterUrl(concert.posterS3Key, now),
+ posterUrl: buildPosterAddress(concert.id, concert.posterS3Key),
```

**Proof it can fail:** with the time planted in the address, the test fails on its first
check of the address, before it reaches the 304 (measured).

**Similar instances:** `grep -rn mintChartGetUrl apps/pragma/api/src` finds the poster and the
routes that sign one file on demand. No other list signs an address.
