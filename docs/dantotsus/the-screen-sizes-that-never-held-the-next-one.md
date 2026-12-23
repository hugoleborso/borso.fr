---
date: 2026-12-22
introduced-at: conception
detected-at: qa
severity: low
related-pr: '#557'
fix-commits: [f26af715e, 0c651ca2b]
eradication-level: 1
eradication-paths: [apps/borsouvertures/site/src/components/molecules/CoachScene.tsx]
time-to-detect: hours
tags: [borsouvertures, layout, css, validators, mobile]
zone: apps/borsouvertures/site/src/components/molecules/CoachScene.tsx
recurs: [the-coach-moved-four-times-for-one-overlap]
---


# The screen sizes that never held the next one

## User impact

Found before the merge. Expected in every row: the coach, the warning bands
and the app's name never touch.

| Report of 2026-12-22 | Seen |
| --- | --- |
| 16:06 to 17:24 | the coach's flame over the words of a band (D7, D8, D10) |
| 17:55, 18:21 | a band cuts the coach when he arrives, then the crown he tosses (D12, D13) |
| 19:57 | the crown over the app's name (D15) |
| 21:40 | the coach over the app's name at 375×553 (D16) |

`one-glance-screens` holds 11 visual reports, 10 of them FAIL. The flow plans one.

## Causal chain

- Each fix passed at the sizes and moods of its report, and the next report
  found another size or another mood.
  - Why? The coach had one width per breakpoint, so his height did not know how
    much room was left under the name.
    - Why, when PR #552 had tied his size to his room? That was done for the
      Grenadine look only. Its entry says the other looks kept their offsets.
      La Veillée, the look the operator kept, was one of them.
      - Why did ten rounds not say so? The spec and the validator both named a
        list of phone sizes. A height outside the list was nobody's row.

## Root cause of occurrence

*Thought a list of phone sizes describes the screens, actually the height is
continuous: Safari's bars, an installed app, an inset and a band each give one
that no list holds.*

## Detection failure causes

- **Component tests:** jsdom lays nothing out.
- **Visual validator:** its definition named two sizes and no alert, and a
  recheck reads only the rows that failed.
- **The session's own script:** it read the coach at rest and missed the top of
  his jump.

## Countermeasure

`c9a249221` made the coach smaller, and the 21:40 report failed it at the next height.

## Eradication

**Type:** structural impossibility (level 1), for the one look left. The coach
stands in a size container that fills his room, and his width comes from its
height. No animation runs under a band.

**Reference:** `0c651ca2b` and `f26af715e`.

```diff
+const COACH_ROOM_CLASS =
+  'absolute inset-0 z-1 pointer-events-none [container:coach-room/size] …';
+  w-[min(var(--widest-coach),70cqh-1.85rem)]
```

`visual-validator.md` now sweeps every height by steps of 20 px, crossed with
alerts and animations, in place of the two sizes. That line is knowledge.

**Proof it can fail:** the 21:40 report fails D16 on the previous commit. The
22:13 report passes it.

**Similar instances:** `grep -rn "cqh" apps/*/site/src` lists the scenes sized
by their room, and finds this one only. The other apps' drawings were not read.
