---
summary: 'Under jsdom, React never hears `animationend`: jsdom has no `AnimationEvent`, so React listens to `webkitAnimationEnd`. Dispatch that one to test `onAnimationEnd`.'
triggers:
  commands:
    - '\bonAnimationEnd\b|\banimationend\b'
  paths:
    - 'apps/*/site/src/**/BoardStage.test.tsx'
    - 'apps/*/site/src/**/*nimat*.test.tsx'
---

# React listens to `webkitAnimationEnd` under jsdom

On PR #580 a test dispatched `new Event('animationend', { bubbles: true })` and
`onAnimationEnd` was not called. `webkitAnimationEnd` reached it.

`react-dom` picks the event name once, at load. It drops the unprefixed name
when `'AnimationEvent' in window` is false (`react-dom-client.development.js`,
read on 2026-12-25). jsdom 31.3 ships `TransitionEvent` and no
`AnimationEvent`, so transitions are not concerned.
