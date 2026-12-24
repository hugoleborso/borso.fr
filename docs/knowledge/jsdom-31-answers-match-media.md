---
summary: 'jsdom 31 implements `matchMedia` over a 1024 px window, so `(min-width: 64rem)` matches and a component test renders the desktop layout unless it stubs the width.'
triggers:
  paths:
    - 'media-query|wide-table'
  commands:
    - '\bmatchMedia\b'
---

# jsdom 31 answers `matchMedia`, as a 1024 px window

Under jsdom 31.1.0, `window.innerWidth` is 1024 and `matchMedia('(min-width:
64rem)').matches` is `true`, while `65rem` is `false` (measured on 2026-12-24).
Tailwind's `lg` is 64rem. A component that reads that query renders its
desktop layout in every test, and tests written for the phone fail or check the
wrong layout.

Say the width in the test. `stubWindowWidth` in
`apps/archipel/site/src/lib/wide-table.test-utils.ts` does it for Archipel.
