---
date: 2026-12-24
introduced-at: implementation
detected-at: qa
severity: low
related-pr: '#200'
fix-commits: [self]
eradication-level: 1
eradication-paths: [scripts/phone.sh, scripts/browser/cdp-session.ts]
time-to-detect: 58 days
tags: [visual-validation, agent-browser, touch, tooling, agents]
zone: scripts/browser/cdp-session.ts
recurs: none (the earlier touch entries are about the width and the kind of press)
---

# The tap that landed in another tab

## User impact

| | Seen | Expected |
| --- | --- | --- |
| `scripts/phone.sh touch 'dialog input[name=points]'` | `no visible element matches` | a tap in the open dialog |

The visual validator of PR #576 closed the other tab by hand and tapped again.

## Causal chain

- The tap searched a page that had no dialog.
  - Why? The script took the first page of Chromium's `/json/list`.
    - Why was that another page? The validator's Playwright script had opened the dialog in `pages()[0]`, Chrome's hidden new tab, which the list gives second.
      - Why did the script not know? `phone.sh` passed the port of the browser, and the tab agent-browser holds was lost there.

## Root cause of occurrence

*Thought the browser of a session has one page, actually it starts with two,
and only agent-browser knows which one it drives.*

`agent-browser tab list --json` marks it `active` and gives its `targetId`.

## Detection failure causes

- **Tests:** they covered the choice among a list of pages, with the rule itself taken for granted.
- **The message:** it named the selector and never the page searched.

## Countermeasure

`phone.sh` gives the scripts the socket of the active tab. They bring it to the
front first, because Chrome never answers a touch sent to a hidden page: the
replay hung past 120 seconds without it (measured).

## Eradication

**Type:** structural impossibility (level 1). The code that chose a page is
gone, and a call without a socket is refused.

**Reference:** the commit adding this file.

```diff
-    port="$(cdp_port)"
+    socket="$(active_tab_socket)"
```

**Proof it can fail:** with the target opened in the hidden new tab, the former
script answers `no visible element matches button`. The new one taps it, then
swipes it, both with a passing verdict.

**Similar instances:** `grep -rn "json/list" scripts` finds no other reader. The
knowledge entry on agent-browser now says to pick a Playwright page by its URL.
