---
date: 2026-12-25
introduced-at: implementation
detected-at: qa
severity: low
related-pr: '#499'
fix-commits: [self]
eradication-level: 1
eradication-paths: [scripts/browser/touch-tap.ts]
time-to-detect: days
tags: [visual-validation, agent-browser, touch, tooling, agents]
zone: scripts/browser/touch-tap.ts
recurs: [the-touch-verdict-judged-the-label-not-the-chip]
---

# The tap refused on a tile that opened

## User impact

| `scripts/phone.sh touch 'button[aria-label^="Agrandir"]'`, PR #579 | Seen | Expected |
| --- | --- | --- |
| On a tile that holds a chart | exit 1, « the target's centre stayed covered by `<svg>` » | the tile opens |

Five agents logged it on 24 December. A sixth had met it on Borsouvertures on 22 December, on a tile's own number. Each one aimed at the drawing instead.

## Causal chain

- The tool refused to tap.
  - Why? It looked at one point, the centre of the button, and the drawing stood there.
    - Why is the button under the drawing? It fills the tile for the keyboard and the screen reader, and the drawing above it turns under a finger. The tile answers a tap on either.
      - The faulty line looks at the centre only.

        ```ts
        const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2); // ❌
        ```

## Root cause of occurrence

*Thought an element whose centre is covered cannot be tapped, actually a finger taps it wherever it shows.* (Method)

The rule was written against menus and sheets that slide over a target, which cover all of it.

## Detection failure causes

- **Earlier sweep:** PR #510 met the same refusal behind an inert page, and changed the message. The rule about the centre stayed.

## Countermeasure

None apart from the eradication.

## Eradication

**Type:** structural impossibility (level 1). After the wait, the tool looks at 25 points of the target and taps the first where the target shows. It refuses only when none does, and `coverBeforeScroll` still names what stood on the centre.

**Reference:** the commit adding this file.

**Proof it works:** on the seeded board « Le point du matin », `touch 'text=Agrandir Points par tâche'` opened the chart, with a real touch at the edge of its tile. A button wholly under a panel is still refused, « the whole target stayed covered » (both measured).

**Similar instances:** `grep -rn elementFromPoint scripts/browser` finds this script and `touch-drag.ts`, which reads where a drag was lifted and refuses nothing for a cover.
