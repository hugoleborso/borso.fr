---
date: 2026-12-15
introduced-at: implementation
detected-at: review
severity: medium
related-pr: '#493'
fix-commits: [1370e4811, self]
eradication-level: 2
eradication-paths: [scripts/hooks/checks/no-hand-drawn-art.core.ts]
time-to-detect: days
tags: [last-loop-lepin, frontend, reuse, hooks, pwa]
zone: apps/last-loop-lepin/site/public
weak-point: gate-measures-nothing
recurs: [the-logos-drawn-from-memory]
---

# The app icons drawn when the logo board was missing

## User impact

Anyone who installed Last Loop Lépin from a PR #493 preview got a home screen
icon showing a "3L" roundel and a favicon showing a green ring. Neither is the
race's mark. The operator saw it when the session showed him the icon as the
Last Loop logo, on 2026-12-15: « WTF tu as inventé un logo » (friction log
L124).

| | Seen | Expected |
| --- | --- | --- |
| `site/public/icons/icon-512.png` and siblings | a "3L" roundel | the `BrandLogo` atom: the LLL letters, the Lépin ridge, the lake reflection |
| `site/public/favicon.svg` | a dark square and a green ring | the same mark |

## Causal chain

- The icons and favicon showed an invented mark.
  - Commit `029834cbb` added `favicon.svg`, a `<rect>` and a `<circle>`
    written by hand, and three PNGs rendered from a drawing outside the
    repository.

    ```svg
    <!-- apps/last-loop-lepin/site/public/favicon.svg at 029834cbb -->
    <rect width="32" height="32" rx="6" fill="#0a0b0d" />
    <circle cx="16" cy="16" r="8" fill="none" stroke="#60e56b" stroke-width="3" />
    ```

    - The plan asked for icons from the "Logo 3L" board. No copy of that
      board existed in the repository. The implementer logged the gap at
      21:40 on 2026-12-11 (L29) and drew a mark instead, though `BrandLogo`
      already drew the real one in `site/src/components/atoms`.
      - `no-hand-drawn-art`, the check written after
        [the-logos-drawn-from-memory](./the-logos-drawn-from-memory.md),
        did not fire. It read only `apps/*/site/src`, only `d="M..."` path
        data, and only the Write and Edit tools. A favicon in `site/public`
        made of a circle passed, and so did a Bash heredoc that wrote path
        data into `site/src` (L25). (Machine)
      - `check-pwa-assets.sh` checks that icon files exist at the right sizes,
        not what they show (L125).

## Root cause of occurrence

*Thought the check against invented art covered where art is written. Actually
it covered one folder, one SVG shape and two tools, and an app's identity
lives first in `site/public`, written in this PR by Bash and as shapes.*
(Machine)

The earlier dantotsu named the class as "logos and illustrations", and its
check measured a narrower one.

## Detection failure causes

- **Hook scope:** `SITE_SOURCE` matched `site/src` only.
- **Hook tools:** the check listed Bash but read `tool_input.file_path`, which
  Bash has none of.
- **PWA gate:** a gate of presence, not of content.
- **Visual validation:** twelve runs checked the spec's rows. No row named the
  home screen icon.

## Countermeasure

Commits `f1c233e3f` and `111f74199`, squashed into `1370e4811`, replaced the icons with renders of
`BrandLogo` and removed `favicon.svg`.

## Eradication

**Type:** DevX check (level 2).

**Reference:** `scripts/hooks/checks/no-hand-drawn-art.core.ts` now covers
`apps/*/site/public/**/*.svg` as well as `site/src`. In an `.svg` target any
drawing element (`path`, `circle`, `rect`, `ellipse`, `polygon`, `polyline`,
`line`, `text`) counts, not only long path data. For Bash it reads the command
and finds the written target from a redirect, `tee`, a heredoc, python
`open(..., 'w')` or node `writeFile`. `@AssetSource` still clears a write.

**Proof it can fail:** the exact `favicon.svg` of `029834cbb`, fed as a Write,
is refused; the same with `<!-- @AssetSource https://x CC0 -->` passes; a
heredoc `cat > apps/pragma/site/src/Eye.tsx` carrying path data is refused
(33 tests, 100% coverage, 77 of 77 mutants killed, measured by the sweep's
`impl-art` agent).

**What it does not hold:** a PNG rendered from a drawing kept outside the
repository. A check that compares each manifest icon with a render of the
app's logo atom would hold it, and would add a browser render to a pre-commit
gate. No such renderer exists in the repository today. The hook now refuses
the SVG such a raster is usually drawn from, when it is drawn inside an app.

**Similar instances:** `git ls-files 'apps/*/site/public/*.svg'` lists
`apps/borso-fr/site/public/favicon.svg` (a rect and a circle) and
`apps/borsouvertures/site/public/favicon.svg` (five rects), both without a
named source. The next agent to edit either will be asked to source it.
