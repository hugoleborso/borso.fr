---
date: 2026-12-26
introduced-at: implementation
detected-at: local
severity: low
related-pr: '#589'
fix-commits: [self]
eradication-level: 2
eradication-paths: [scripts/check-tailwind-classes-generate.ts]
time-to-detect: minutes
tags: [tailwind, frontend, css, tooling, meta]
zone: apps/borsouvertures/site/src/components/molecules/TrainingChoicesBody.tsx
recurs: [a-tailwind-variant-that-compiled-to-nothing]
---

# The silent class left as a proposal

## User impact

The operator saw nothing. Two agents of PR #589 wrote a class that did nothing, and each found out by measuring the browser.

| Class | Seen | Expected |
| --- | --- | --- |
| `gap-1.125` | no gap between the choices | a gap of 4.5 px |
| `not-sideways:…` | the class did nothing on an upright phone | the rule applied there |

No build, lint or type error in either case (friction log, 05:16 and 05:45).

## Causal chain

- Two classes had no effect on the page.
  - Why? Tailwind wrote no rule for `gap-1.125`, whose step is off the scale. For `not-sideways:` it wrote `@media not (min-width: 601px) and (max-height: 41.25rem)`, which a browser drops (both reproduced in this sweep on 4.3.5).
    - Why did no gate say so? The gate of August was a grep for one spelling, `[word_&]:`.

      ```bash
      readonly PATTERN='\[[A-Za-z][^] ]*&[^] ]*\]:' # ❌ one spelling of a silent class
      ```

      - Why one spelling? Its entry wrote the general check under **Proposed**, and shipped the grep. PR #216 then built that check for Pragma alone, and for colours, text, radii and shadows alone.

## Root cause of occurrence

*Thought a gate for the spelling that failed closes the class of defect, actually each new spelling of it passes until someone meets it.* (Method)

The August entry says it itself: « It covers one spelling of a wider class. »

## Detection failure causes

- **Typing:** a class is a string.
- **Linter:** `no-arbitrary-tailwind-value` reads the shape of a class, never what Tailwind makes of it.
- **Build:** Tailwind drops an unknown class in silence. It prints a warning for the invalid query, and only in the optimized build, where nothing reads it.
- **Unit tests:** jsdom applies no stylesheet.

## Countermeasure

Both classes were rewritten in PR #589 before its merge. No class of the nine applications is silent today.

## Eradication

**Type:** DevX check (level 2)

**Reference:** the commit adding this file.

`scripts/check-tailwind-classes-generate.ts` gives every class of each application to the Tailwind that builds it, with that application's `tokens.css`. It runs at commit and in CI, in 1.4 s for the nine (measured).

```diff
-run_check tailwind-arbitrary-variants '^. apps/[^/]+/site/' \
-  scripts/check-tailwind-arbitrary-variants.sh
+run_check tailwind-classes-generate '^. apps/[^/]+/site/.*\.(tsx?|html|css)$' \
+  node --import ./scripts/typescript-resolve.mjs scripts/check-tailwind-classes-generate.ts
```

The grep is gone. It also refused `[body.jumping_&]:`, which Tailwind 4.3.5 compiles. The new check reads `className`, the `*_CLASS` constants, the `.variants.ts` files, the pages, and any string of several words. Pragma's own test stays, because it also reads a lone class in any other string.

`eslint-plugin-better-tailwindcss` has a `no-unknown-classes` rule and was not taken. It would be a new dependency, oxlint opens no `.html`, and a rule that compiles to an invalid query is not unknown to it (inferred from its documented purpose, not tried).

**Proof it can fail:** `scripts/check-tailwind-classes-generate.test.ts` plants both classes, and the check exits 1 with `src/a.tsx: gap-1.125` and `src/a.tsx: not-sideways:hidden`.

**What stays possible:** a misspelled root, such as `itmes-center`, reads as a plain word and passes.

**Similar instances:** the check finds none in `apps/*/site`.

| Way | Run | Result |
| --- | --- | --- |
| An entry that closes one way and calls the class closed, outside Tailwind, in [Kaizen: 24 of December's 168 dantotsus remove what let the defect in, and 64 add a check, instead of the reverse](./the-case-stopped-showing-and-its-cause-stayed.md) | `scripts/check-tailwind-classes-generate.ts`, which reads class names alone | passes |
