---
date: 2026-12-03
introduced-at: implementation
detected-at: production
severity: medium
related-pr: '#412, #458'
fix-commits: [bd45063e6]
eradication-level: 5
eradication-paths: [docs/standards/08-styling.md]
time-to-detect: days
tags: [pragma, frontend, css, mobile, visual-validation]
zone: apps/pragma/site/src/components/organisms
recurs: [the-keyboard-shrank-a-screen-css-could-not-see]
---

# A poster sized on the toolbar resized at every scroll

## User impact

Every fan who opened pragma's public concert page on an iPhone in Safari saw
the ticket jump while scrolling, from PR #412 until PR #458. The operator
filmed it on 2026-12-03. On the 17 frames sampled from his 11.6 s recording,
the poster is taller when Safari's toolbar is collapsed and shorter when it is
expanded, and the date band and the logo move with it.

| | Seen | Expected |
| --- | --- | --- |
| Scrolling the concert page in iOS Safari | The poster grows and shrinks, the ticket moves under the finger | The ticket scrolls as one piece |

## Causal chain

- The ticket moved while the page scrolled.
  - The poster's height changed at each scroll.
    - Its cap was `max-md:max-h-[calc(100dvh-365px-…)]`
      (`ConcertTicket.tsx` before `bd45063e6`). `dvh` follows Safari's
      toolbar, which collapses and expands while the page scrolls.
      - PR #412 wanted the ticket to fit one phone screen, and reached for the
        unit that measures the screen as it is right now.
        - Nothing a writer reads says that a size in the page's flow, built on
          `dvh`, changes while the page scrolls. The keyboard entry says
          `dvh` measures the layout viewport, which is true and does not warn
          about scrolling. (Method)

## Root cause of occurrence

*Thought `dvh` is the safe screen height for content that must fit one
screen, actually it is the screen height of this instant, and on iOS that
instant changes at every scroll, so anything in the page sized on it resizes
while the user scrolls.*

Method. `docs/standards/08-styling.md` held rules on dialogs, scroll
containers and arbitrary values, and none on viewport units.

## Detection failure causes

- **Typing and lint:** a class name is a string, and `dvh` is a valid unit.
- **Unit tests:** jsdom computes no layout.
- **Visual validation of #412:** it ran in headless Chromium, where no
  toolbar collapses, so `100dvh` and `100svh` are the same 812 px (measured by
  the #458 validator).
- **QA:** the operator saw it on his own phone, after release.

## Countermeasure

PR #458 (`bd45063e6`) moved the cap to `100svh`, the small viewport height,
which does not change while the toolbar moves.

## Eradication

**Type:** instruction (level 5), a `reviewer` bullet in
`docs/standards/08-styling.md` that the technical validator reads.

A gate was weighed and rejected. pragma's other `dvh` sizes are right where
they are, on fixed overlays and sheets that follow the toolbar on purpose
(`grep -rn dvh apps/pragma/site/src`), so a ban on the unit would flag them,
and telling an element in the page's flow from a fixed one needs the rendered
tree, which a class-string check does not have.

**Similar instances:** `grep -rnE '(min-|max-)?h-\[?[^ ]*dvh' apps/*/site/src`
lists the rest. pragma's `AppShell` root is `min-h-dvh`, in the flow, and is
taller than one screen on every page that scrolls, so its change is not seen
(inferred). The others are fixed or full-screen.
