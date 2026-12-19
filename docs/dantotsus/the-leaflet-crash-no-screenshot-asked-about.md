---
date: 2026-12-16
introduced-at: implementation
detected-at: review
severity: low
related-pr: '#505'
fix-commits: [ca13faba8, self]
eradication-level: 2
eradication-paths: [scripts/hooks/checks/screenshot-page-health.core.ts]
time-to-detect: hours
tags: [harness, hooks, agents, visual-validation, screenshots]
zone: scripts/hooks/checks
recurs: [described-screenshot-without-checking-pixels]
---

# The Leaflet crash no screenshot asked about

## User impact

From PR #505's merge (2026-12-15 18:49 UTC) to PR #507's (2026-12-16 01:10
UTC), the Last Loop Lépin home page threw
`TypeError: Cannot read properties of undefined (reading '_leaflet_pos')` on
load (measured by PR #507's visual validator on `/` at 375 px, from
`agent-browser errors`). The page rendered and the shotgun card was correct
(same report). Whether prod Sentry recorded it is unknown: this session holds
no Sentry tool.

## Causal chain

- The home page threw on load.
  - The topo contours load with a dynamic import. Their callback set the max
    bounds of the map it was given (`keepViewInside`, `CourseMap.tsx:96`).
    - React rebuilt the map before the import resolved, because `stations`
      changes from the empty default to the loaded list and the map's ref
      callback depends on it (inferred from `SpectatorPage.tsx:91` and the
      `useCallback` dependencies).
    - The callback moved the removed map, and Leaflet threw.
  - PR #505 added that callback (`git log -S onDrawnBoundsChange` prints
    `d4e5fea9c`).
- No check of PR #505 saw it.
  - PR #505's visual validators ran five times on 2026-12-15
    (`visual-validation-2026-12-15-0918` to `-1524`). None quotes
    `agent-browser errors` (measured, `grep -c`).
  - After each screenshot they ran `scripts/browser/broken-images.sh`, which
    read images only.
  - Page errors were one line of the validator's cheat sheet, run only when
    an agent thought of it. The run of 2026-12-12 did, those of 2026-12-15
    did not.

## Root cause of occurrence

*Thought a rendered screenshot with every image loaded meant a healthy page,
actually a page can throw and still draw.* (Method) The per-screenshot check
was the only page check every run made, and it never read the error buffer.

## Detection failure causes

- **Unit tests:** no test renders `CourseMap`. One would not have thrown
  either. jsdom has no layout, and `keepViewInside` returns on a 0 × 0 frame
  before it moves the map (inferred, `CourseMap.tsx:105`).
- **Visual validation:** see the chain. The check ran by hand and read images
  only.
- **Prod:** previews run with Sentry off, so the preview of PR #505 reported
  nothing.

## Countermeasure

Commit `8b357e2ed`, squashed into `ca13faba8` (PR #507), makes the basemap target read no basemap once
its map is detached, so the contour callback returns.

## Eradication

**Type:** DevX check (level 2). A PostToolUse check,
`screenshot-page-health`, runs after every `agent-browser … screenshot` with
the same flags. It scans the images as `broken-images.sh` did, reads every
page error since its last run, clears the buffer, and tells the session the
page is broken. The script is gone, folded into the check, which has tests
where the script had none. The written lines in `visual-validator.md` and
`/implementation` that asked agents to run the script now only say what the
check's `[page-health]` output means.

The hook is a check, not a structural impossibility. A library could not
remove this class: `react-leaflet` hands the same map instance to an async
callback, which can outlive it the same way (inferred from its `useMap`
contract). So no library was adopted.

**Reference:** this entry's commit, in the kaizen pull request of PR #507.

**Proof it can fail:** fed a real `agent-browser --session kz6 screenshot` of
a page that throws and loses an image, `scripts/hooks/hook.ts` printed the
`[page-health]` context with the `TypeError` (run 2026-12-16 in this sweep).
The check's tests reach a mutation score of 100.

**Similar instances:** `grep -rn "void [a-zA-Z.]*(.*)\.then(" apps/*/site/src --include=*.tsx`
prints `CourseMap.tsx`, `CopyRow.tsx` and `ShareLinkButton.tsx`. The last two
set React state, which React ignores after unmount, so they cannot throw this
way (read from their source).
