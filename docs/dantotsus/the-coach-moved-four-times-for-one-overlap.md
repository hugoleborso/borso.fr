---
date: 2026-12-22
introduced-at: implementation
detected-at: qa
severity: low
related-pr: '#552'
fix-commits: [a78a02be8]
eradication-level: 1
eradication-paths: [apps/borsouvertures/site/src/components/molecules/CoachScene.tsx]
time-to-detect: hours
tags: [borsouvertures, layout, css, validators, mobile]
zone: apps/borsouvertures/site/src/components/molecules/CoachScene.tsx
recurs: none (first layout sized by hand against content that changes)
---

# The coach moved four times for one overlap

## User impact

Found before the merge, in the Grenadine look. Expected in every row: the
sentence, the points and the coach never touch.

| Report | Seen |
| --- | --- |
| 06:43 and 07:07 | the sentence over the giant points figure (D10), then over the top bar (D14) |
| 07:21 | the straw cut by the edge of the screen (D17) |
| 07:53 | the straw over the sentence, the foot over the points bar (D18, D19) |
| 08:17 | the crown over the sentence, the head over a fourth digit (D18, D21) |

It took seven visual reports, where `/visual-validation` plans one.

## Causal chain

- Each fix cleared the reported case and the next report found another.
  - Why? The coach, the figure and the sentence were placed with fixed offsets
    and widths, such as `-right-2 -bottom-4.5 w-51.5`.
    - Why does one offset fail elsewhere? The free room depends on the length
      of the sentence, the mood, the character, the number of digits, the
      height of the phone and its safe-area insets.
      - Why was each fix another offset? Each round read the new report as a
        wrong number, and moved or resized the coach for that case.

## Root cause of occurrence

*Thought the coach stood in the wrong place, actually no fixed place is right,
because the sentence decides the room that is left.*

## Detection failure causes

- **Component tests:** jsdom lays nothing out.
- **The first six reports:** each checked the states it thought of. Insets were
  0 until the report of 07:21, and four digits came at 08:17.
- **The session:** two fixes on one premise had failed the same gate, which is
  when CLAUDE.md asks to test the premise. Two more followed.

## Countermeasure

`a78a02be8`, checked by the last report, which passes D18 and D21.

## Eradication

**Type:** structural impossibility (level 1), for this scene. The stand is a
size container that fills the room under the sentence, and the coach takes its
size from it. A longer sentence, a shorter phone or an inset makes the coach
smaller instead of making it overlap.

**Reference:** `a78a02be8`.

```diff
+    standRoom: 'absolute z-1 inset-0 [container-type:size]',
+    coach: 'absolute right-6 bottom-2 w-[min(9rem,calc((100cqh-0.5rem)/1.45))] roomy:w-51.5',
```

`visual-validator.md` now asks for the longest content and real insets in the
first round. That line is knowledge, not the eradication.

**Proof it can fail:** the report of 08:17 fails D18 and D21 on the previous
commit, and the report of 09:05 passes both.

**Similar instances:** `grep -n "coach: 'absolute" apps/borsouvertures/site/src/components/molecules/CoachScene.tsx`
lists the scenes. The three other looks still use offsets. Their bubble takes
its place in the flow since `55aeb49ac`, and the later reports found no overlap
in them.
