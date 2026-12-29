---
date: 2026-12-22
introduced-at: implementation
detected-at: qa
severity: low
related-pr: '#552'
fix-commits: [4f8a3421d, self]
eradication-level: 2
eradication-paths: [scripts/gates/stylesheet-contents.gate.ts]
time-to-detect: hours
tags: [borsouvertures, css, tailwind, design-tokens]
zone: apps/borsouvertures/site/src/components/atoms/GameProgressBar.tsx
recurs: none (the earlier entries are about utilities, and this is a property read by name)
---


# The progress bar that was zero pixels high

## User impact

| | Seen | Expected |
| --- | --- | --- |
| Analysing a game, in production from the merge of PR #552 to that of PR #557 | the text « Je cherche tes gaffes… » alone | a bar that fills up |

## Causal chain

- The bar was 0 px high.
  - Why? Its class was `h-(--progress-height)`, and nothing declared that name.
    - Why? `20f09637b` removed the token with an old stylesheet, and the bar
      still read it.
      - Why did nothing fail? A browser drops a declaration whose `var()` is
        undefined, with no error, and Tailwind emits the utility as written.

## Root cause of occurrence

*Thought removing a token breaks whatever reads it, actually CSS ignores the
reader in silence.*

## Detection failure causes

- **Stylesheet gate:** it read the stylesheet and never the components.
- **Visual reports of PR #552:** none looked at the bar while it moved (inferred
  from their rows).

## Countermeasure

`4f8a3421d` gives the bar a declared height.

## Eradication

**Type:** DevX check (level 2). `check-stylesheet-contents.sh` compares the
`--name` each site reads with those it declares, in the commit hook and in CI.
It absorbed `check-single-stylesheet.sh`, which is deleted.

**Reference:** the commit adding this file.

**Proof it can fail:** with `h-(--progress-height)` planted in `BoardStage.tsx`,
it prints `reads a property nothing declares: --progress-height` and exits 1.

**Similar instances:** the check passes on every app, so none is left. It does
not read a utility built on a missing token, such as `rounded-progress`. Only
pragma's `design-tokens.utils.test.ts` does. A name built at run time, such as
`--color-${tone}`, is skipped, and so is one read with a fallback. The first
version missed `(length:--name)`, and
`scripts/gates/stylesheet-contents.gate.test.ts` now holds both forms.
