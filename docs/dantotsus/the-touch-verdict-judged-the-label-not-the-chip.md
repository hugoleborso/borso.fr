---
date: 2026-12-14
introduced-at: implementation
detected-at: qa
severity: medium
related-pr: '#494'
fix-commits: [self]
eradication-level: 1
eradication-paths: [scripts/browser/cdp-session.ts, scripts/browser/touch-tap.ts]
time-to-detect: minutes
tags: [visual-validation, agent-browser, touch, tooling, agents]
zone: scripts/browser/touch-tap.ts
recurs: [the-touch-probe-that-left-with-the-page]
---

# The touch verdict judged the label, not the chip

## User impact

`scripts/phone.sh touch` taps an element with a real touch and exits 1 when
the tap did not reach it. On PR #494 it answered wrong six times, for three
agents. Four times a tap that worked read as failed. Twice the first tap after
a load did nothing and the second one worked (friction log
`docs/kaizen/claude/talos-focus-libre.md`, lines of `pr494` at 16:34 and of
`visual-validator` at 16:47, 22:38 and 23:02).

| | Seen | Expected |
| --- | --- | --- |
| Tap on a focus chip, `text=Livrer la revue Atlas` | the chip's sheet opens, `isRealTouch: false`, every event `isOnTarget: false`, exit 1 | sheet opens, exit 0 |
| First tap after the page loads | nothing opens, exit 1. The same tap again works | the tap opens the item, or the tool says what covers it |

Reproduced on 2026-12-14 with a page holding one chip built like `FocusChip`
(measured). The probe at the merge of #496 printed `isRealTouch: false` and
exit 1 while the chip's handler ran. With a `fixed inset-0` layer removed after
1.5 s, it exited 1 and the handler never ran. The probe in this pull request
exits 0 in both cases, and the handler runs.

## Causal chain

- A tap that opened the chip read as missed.
  - The probe counts an event as on target when the target contains the
    event's target.
    - For `text=<name>` the target was the innermost element whose text is
      the name, the chip's inner `<span>`.
      - The chip's button draws an `::after` that covers its whole box, to
        widen the tap area. A hit on a pseudo-element is reported on its
        element, the `<button>`, which the `<span>` does not contain.
- The first tap after a load did nothing.
  - Talos's opening animation is a `fixed inset-0 z-50` layer that closes on
    a click (`OpeningOverlay.tsx`). The probe tapped the centre of the target
    without asking what sat on top of it.

## Root cause of occurrence

**Machine.** The probe named a target by its text and then judged the tap
against that text node's element, not against the control a person taps. It
also assumed the target's centre was hit-testable, which nothing checked. The
knowledge entry `talos-checks-only-production-can-run.md` already said "the
first phone tap lands on the splash", and agents still lost the tap, because
an entry cannot wait for an animation.

## Detection failure causes

- The probe's tests (`touch-tap.core.test.ts`) judge recorded events. No test
  drives a target with a pseudo-element overlay or a covering layer, because
  the preparation script runs only in a browser.
- The agents logged each miss and moved on with a CSS selector or a second
  tap. Six lines over two days stayed friction instead of a defect.

## Countermeasure

`text=<name>` now resolves to the nearest control around the named element: a
button, link, label, summary or element with an interactive role
(`FIRST_VISIBLE_SCRIPT`, `cdp-session.ts`). Before it touches, the tap probe
waits up to 5 s until `elementFromPoint` at the target's centre is inside the
target, and fails naming the covering element otherwise (`touch-tap.ts`).

## Eradication

Level 1, structural impossibility. A tap verdict can no longer be judged
against a label inside the control, and a tap can no longer be sent to a
centre another layer covers. `phone.sh drag` shares the resolution, so a drag
named by text starts from its control too. `agent-browser click` keeps the
trap for a click, since it is not ours, and `agent-browser-cli-quirks.md`
names the opening layer to wait for.
