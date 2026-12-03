---
date: 2026-12-03
introduced-at: implementation
detected-at: review
severity: medium
related-pr: '#412, #458'
fix-commits: [bd45063e6]
eradication-level: 5
eradication-paths: [.claude/agents/visual-validator.md]
time-to-detect: days
tags: [pragma, frontend, css, mobile, visual-validation]
zone: apps/pragma/site/src/components/organisms
recurs: none (the other entries on these tags are about sizes and touch, this one is about how a 375 px check measures an overflow)
---

# An hour clipped by a page that could not scroll sideways

## User impact

Every fan reading pragma's concert page in English on a phone narrower than
about 420 px saw the ticket's hour cut, from PR #412 until PR #458. The #458
visual validator measured "7:39 PM" ending at 381.6 px on a 375 px screen,
with "PM" clipped. The operator's recording shows "8:30 PM" touching the edge
of a 402 px screen. French ("19 h 39") fitted.

## Causal chain

- The English hour left the ticket at 375 px.
  - The date column, its gap and the hour needed 345 px in a band that leaves
    303 px (measured).
    - The hour shrank to 21 px only below 375 px (`max-[374px]:`), a
      breakpoint that never reached a 375 px or 402 px phone.
  - No check of #412 saw it.
    - The #412 report shows the English locale at 375 px and marks it PASS
      with "8:29 PM" (`docs/features/pragma/concert-sign-up/validation/visual-validation-2026-11-26-1925.md`, row 40).
      - The 375 px rule is checked as "the page does not scroll sideways",
        through `scrollWidth`.
        - pragma's `tokens.css` sets `html { overflow-x: hidden }`, carried
          over from the shell's old scrolling `<main>`. An element past the
          edge is clipped, the page never scrolls sideways, and
          `scrollWidth` stays at 375. (Method)

## Root cause of occurrence

*Thought a page that does not scroll sideways has nothing past its edge,
actually a page that hides its horizontal overflow clips what is past its
edge, so the sideways-scroll check reads a clean page.*

Method. The visual validator's definition says how to tap and how to size a
screen, and nothing on how to find an element past the edge.

## Detection failure causes

- **Visual validation:** measured `scrollWidth`, which `overflow-x: hidden`
  holds at the viewport width.
- **Screenshot review:** the cut "PM" sits at the screen edge, where a reader
  sees an edge, not a cut.
- **Unit tests:** jsdom computes no layout.

## Countermeasure

PR #458 sizes the hour with `--text-ticket-hour-fluid`, from 21 px to 34 px
with the screen width, and lets it wrap under the date when a long date still
leaves no room.

## Eradication

**Type:** instruction (level 5) in `.claude/agents/visual-validator.md`, which
every visual validation reads. At each width it lists the elements whose
right edge passes the viewport, instead of trusting `scrollWidth`.

Two removals were weighed. Deleting `overflow-x: hidden` would turn the next
clipped pixel into a page that scrolls sideways under the user's thumb, which
is something a fan sees and the operator decides. A check the app runs on
itself and reports, like `screen-placement.adapter.ts`, adds code this sweep
cannot earn by deleting.

**Similar instances:** the #458 report's row 08 found no element past 375 px,
and its rows 10, 12 and 13 measured the hour inside the ticket from 360 to
430 px, in English and in French. Other pragma screens were not measured.
