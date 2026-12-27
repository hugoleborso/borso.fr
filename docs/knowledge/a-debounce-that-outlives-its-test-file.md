---
summary: 'A timer still pending when a jsdom test file ends fires after jsdom is gone and fails the run with "window is not defined"; a green rerun in isolation proves nothing. Hold the value in `useSettledValue`, and never fake the timers to hide it.'
triggers:
  output:
    - 'window is not defined'
---

# A debounce that outlives its test file

Vitest prints `ReferenceError: window is not defined` under *Unhandled Errors*
and fails the run while every test passes. A timer called a React state setter
after vitest had removed the page of that file. It shows when the file ends
before the timer, so under load, and hides when the file runs alone.

The timer is the defect, not the test. In production it fires after its screen
has closed. Find the `setTimeout` under the file the error names. When it sets
state, hold the value in `useSettledValue` of `@borso/shared`, which
`borso/no-state-set-from-timer` asks for. When it sets state through another
function, the rule does not see it: stop the timer when the element leaves, or
check `isConnected` before acting, as `apps/talos/site/src/lib/press-gesture.hook.ts` does.

PR #235 faked the timers of one test file in place of this, and the same error
came back from another field on `main`
([dantotsu](../dantotsus/the-timer-that-outlived-its-screen.md)).
