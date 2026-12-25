---
date: 2026-12-25
introduced-at: implementation
detected-at: review
severity: low
related-pr: '#580'
fix-commits: [902a1100d, self]
eradication-level: 2
eradication-paths: [scripts/hooks/checks/no-hand-drawn-art.core.ts]
time-to-detect: minutes
tags: [archipel, reuse, hooks, agents]
zone: apps/archipel/site/src/lib/table-sound.adapter.ts
recurs: [the-logos-drawn-from-memory, the-eye-scar-drawn-by-hand-twice]
---

# The dice roll made of tones

## User impact

The operator, 2026-12-24 05:18: « Les sons, tu dois les trouver dans une banque de sons, tu dois pas inventer quelque chose. » The sounds were made twice.

| | Seen | Expected |
| --- | --- | --- |
| A die, a road, a card | tones computed by the browser | a recording of a die, of wood, of a card |

## Causal chain

- The table's new sounds were invented
  - Why? `806a33221` gave each kind of move its own tones, played by `createOscillator`
    - Why? The adapter already played three sounds that way, and the new ones followed the file's example
      - Why? The refusal that sends a drawing to a bank of free art read SVG only

## Root cause of occurrence

*Thought the rule against art made by hand was about drawings, actually it is about anything a person sees or hears that a professional has already made and given away.* (Machine)

`no-hand-drawn-art` tested `PATH_DATA` and SVG elements. The operator had corrected the same reflex for logos, icons and avatars, and each fix widened the check to one more kind of drawing.

## Detection failure causes

- **Hook:** it had no pattern for sound.
- **Spec:** behaviour 8 asked for « a short distinct sound » and did not say where it comes from. It does since the correction.

## Countermeasure

Thirteen recordings under CC0 from OpenGameArt, named in `apps/archipel/CREDITS.md` with author and link.

## Eradication

**Type:** DevX check (level 2)

**Reference:** commit [`902a1100d`](https://github.com/hugoleborso/borso.fr/commit/902a1100d) for the recordings, and the commit adding this file for the check.

```diff
+const SYNTHESISED_SOUND = /\b(?:createOscillator|OscillatorNode)\b/u;
-function isDrawing(written: string, file: string): boolean {
+function isMadeByHand(written: string, file: string): boolean {
```

**Proof it can fail:** the check's test « refuses art made by hand, written through a Write of the tones PR #580 first synthesised for a dice roll » feeds it `context.createOscillator()` in a site file and gets the refusal.

**Similar instances:** `grep -rln createOscillator apps packages` finds one file, `apps/borsouvertures/site/src/lib/move-sound.setup.ts`, the sound of a chess move. What a member hears there is the operator's choice, so it is left as it is.
