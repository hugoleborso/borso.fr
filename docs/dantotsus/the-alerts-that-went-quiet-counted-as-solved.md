---
date: 2026-12-29
introduced-at: conception
detected-at: review
severity: medium
related-pr: none (the target of zero was set on 2026-11-14 with a window of seven days)
fix-commits: [self]
eradication-kind: detection
eradication-paths: [scripts/quality/quality-dashboard.core.ts, scripts/quality/dashboard/live-datasets.json]
time-to-detect: 45 days
tags: [sentry, monitoring, quality, process]
zone: docs/quality/targets.md
recurs: none (no earlier entry is about an alert left open)
---

# Sentry: 40 alerts are open and 31 of them are already repaired, instead of 0 open

## User impact

Nobody can tell a live failure from a dead one. The alerts are named here by
their Sentry number.

| | Seen | Expected |
| --- | --- | --- |
| Alerts open | 40 of the 41 ever created (measured) | 0, the target of 2026-11-14 |
| Repaired in the code and never closed | 31 (code read), 5 more probable | 0 |
| Still able to happen | Pragma's reads refused at ten calls at once (Q), Borsouvertures' analysis not saved on an iPhone (19), Skull King's `toSorted` crash (10), probably a robot | each studied when it came |
| Repaired by this pull request | Pragma's tab bar (S) | before the 32nd event |

## Causal chain

- 40 alerts are open, and the board shows few or none.
  - The figure counts alerts seen in the last seven days. One that goes quiet leaves it, open.
    - It counted six applications of nine. Skull King, Archipel and Mois des darons had no row in `targets.md`, so an alert there missed no target.
  - 31 repairs reached production and closed nothing.
    - Sentry closes an alert when the merge message says `Fixes BORSOFR-<n>`. One of the last 500 pull requests carries such a line (#345).
      - The Talos specification says why nobody added it. « Resolving the existing issues in Sentry. They stop receiving events once this deploys. »

## Root cause of occurrence

*Thought an alert is solved once it stops, actually silence also means that
nobody opened the screen, that Sentry dropped the events, or that the
application is not counted.* (Method)

`is:unresolved` over 90 days returns 14 alerts of the 40. Sentry no longer
serves the events of the other 26 (measured on 2026-12-29).

## Detection failure causes

- **Monitoring:** six alert rules exist. Five name one Borsouvertures error each, the sixth is Sentry's own, and none ever fired.
- **The kaizen:** it read the friction log, the pull request and the red CI. Its list of sources did not name Sentry.
- **Local validation:** a preview reports nothing to Sentry, so its target of ten errors is always met.

## Options

| Option | Seen at | Result |
| --- | --- | --- |
| Count over 30 days in place of seven | ours | 14 alerts seen on 29 December. An alert still leaves after a month |
| Count over 90 days | [Sentry's search](https://docs.sentry.io/concepts/search/) | the same 14 |
| One rule that tells the operator of each new or returning alert | [Sentry alerts](https://docs.sentry.io/product/alerts/) | not created, because it writes in his Sentry account. It is the one that acts before the silence |
| Close by hand the 31 repaired | ours | clears the figure once, and keeps its cause |

## Countermeasure

Borsouvertures tries a second time when the browser aborts the save of an
analysis. The merge message of this pull request carries one `Fixes` line for
each of the 31 alerts and for the tab bar. The alerts still able to happen stay
open.

## Eradication

A target now names `every app`. The list of applications with Sentry, copied in
the board's code, is deleted. The window is 30 days. A kaizen starts from what
people met, and reads the open alerts first.

**Reference:** the commit adding this file.

```diff
-| `sentry-issues-open` | pragma | 0 |
-| `sentry-issues-open` | last-loop-lepin | 0 |
-| `sentry-issues-open` | banana-rush | 0 |
+| `sentry-issues-open` | every app | 0 |
```

| Way | Run | Result |
| --- | --- | --- |
| holds an application created after a row for every app, unless a row names it | `scripts/quality/quality-dashboard.core.test.ts` | refused |
| refuses to read a missing row as zero, because the call that fills it can fail | `scripts/quality/quality-dashboard.core.test.ts` | refused |
| An alert silent for more than 30 days | `is:unresolved` over 90 days, 14 alerts of 40 | passes |
| A new alert, before somebody opens the board | `find_alert_rules`, which lists no rule for it | passes |
| A site whose reporting import is gone, read as zero errors | `scripts/quality/quality-dashboard.core.ts`, read. Archipel showed it for 14 days | passes |
| An event without its `app` tag | `scripts/quality/quality-dashboard.core.ts`, read. Its count is asked by tag | passes |
| A repair merged without its `Fixes` line | `git log`, where one of 500 pull requests carries one | passes |
