---
summary: 'After an edit under a running dev server, a page script that imports `/src/….ts` drives a second copy of the module, and the screen keeps the first. Restart the server, or import the URL the page loaded.'
triggers:
  commands:
    - 'scripts/dev-server\.sh\s+start\s+\S+\s*($|[|;&>2])'
---

# A page script that imports `/src/` drives a second copy

Seen on PR #557, then by three agents of PR #589 within five hours.

After an edit, Vite serves the changed module to the page as `/src/x.ts?t=…`. A
script in the page that imports `/src/x.ts` gets another instance. Its stores
and machines move, the screen does not, and each measure reads the same stale
state.

Do one of these.

- Restart the server after the last edit, then import.
- Import the URL listed in `performance.getEntriesByType('resource')`. Read it
  before Playwright's `clock.install`, after which that list was empty.
- Serve with `--built` and drive the screen by its controls, as a reader does.
