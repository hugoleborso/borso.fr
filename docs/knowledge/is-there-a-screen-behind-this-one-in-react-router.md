---
summary: 'To know whether back has a screen to return to, read `window.history.state.idx > 0`, which React Router writes. `location.key === "default"` and `history.length` both lie, and jsdom keeps `history.length` growing across the tests of one file.'
triggers:
  paths:
    - 'apps/*/site/src/lib/back-navigation*'
    - 'apps/*/site/src/lib/router-history*'
---

# Is there a screen behind this one, in React Router

A page opened directly, from a notification or a shared link, has nothing
behind it. `navigate(-1)` then does nothing, and a « Retour » or a « Supprimer
then go back » leaves the user on the page. PR #473 found this on talos's
commitment, todo and second-brain pages (visual run 2, row 12) and fixed it
with `apps/talos/site/src/lib/back-navigation.core.ts`.

Measured on PR #473 with react-router 7.18.5.

| Signal | Why it fails |
| --- | --- |
| `location.key === 'default'` | React Router gives `'default'` only while `history.state` has no key (`createBrowserLocation`, `react-router/dist/development/chunk-6KYCQHYJ.mjs:144`). One `navigate(..., { replace: true })` on the first entry writes a fresh key while the entry is still the first |
| `window.history.length` | Counts entries from before the app loaded, and in jsdom it keeps growing across the tests of one file, so an assertion of 1 read 3 |
| `window.history.state.idx` | React Router's own index of the entry in this tab. `0` is the first entry, so `idx > 0` means back stays in the app |

Tests open a tab at a given depth with `openTabAt` in
`apps/talos/site/src/lib/router-history.test-utils.ts`, which writes the same
`{ usr, key, idx }` state React Router writes.
