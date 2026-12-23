---
date: 2026-12-22
introduced-at: implementation
detected-at: local
severity: low
related-pr: '#552'
fix-commits: [self]
eradication-level: 1
eradication-paths: [apps/borsouvertures/vite.config.ts]
time-to-detect: hours
tags: [borsouvertures, pwa, vite, deploy]
zone: apps/borsouvertures/vite.config.ts
recurs: none (the earlier entries on deploys are about inputs that did change)
---

# The build that changed with no change

## User impact

| | Seen | Expected |
| --- | --- | --- |
| A pull request that touches no shipped file of borsouvertures | `deploy-fanout.ts` prints `borsouvertures`, so a preview and a deploy run | no application |
| An installed app after such a deploy | its service worker differs, so it updates (inferred) | nothing |

## Causal chain

- Two builds of one tree give two different `sw.js`.
  - Why? The 42 files to keep offline are the same, listed in another order.
    - Why? `includeAssets` held several patterns, and the order of what they
      find is not fixed from one build to the next (measured on two builds).
      - Why did it start now? PR #552 added the patterns of pieces and puzzles.

## Root cause of occurrence

*Thought a list of files builds the same way twice, actually the plugin does
not order what several patterns find.*

## Detection failure causes

- **Deploy gate:** it compares one build of each side, and reads an order as a
  change. It can only deploy too much, so nothing went red.

## Countermeasure

The same change.

## Eradication

**Type:** structural impossibility (level 1). The files are listed in Workbox's
`globPatterns`, and `includeAssets` is gone.

**Reference:** the commit adding this file.

**Proof it works:** three builds side by side give the same `sw.js`, with the
same 42 files as before.

**Similar instances:** `git grep -n includeAssets -- apps` finds none left.
