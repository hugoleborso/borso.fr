---
summary: '`vite preview` answers every asset with `Vary: Origin` and production CloudFront answers none, so a service worker cache misses module scripts under preview that it hits in production.'
triggers:
  paths:
    - 'apps/*/site/public/sw.js'
  commands:
    - 'vite\s+preview\b'
---

# `vite preview` answers with `Vary: Origin`

`vite preview` serves through its CORS middleware (`preview.cors`, which falls
back to `server.cors`, read in vite 6.4.5's `dist/node/chunks`). That
middleware adds `Vary: Origin` to every response. Production CloudFront sends
no `Vary` on pragma's assets (measured on PR #455).

The Cache API honours `Vary`. The worker's `addAll` stores each asset from a
request with no `Origin`. The page loads its entry bundle as a module script,
which is a CORS request and carries `Origin`. So `caches.match` misses it, and
an offline reload under `vite preview` shows a blank page that production does
not show.

On PR #455 the offline check passed only once the header was stripped from the
preview's answers (where: `http://localhost:4174/assets/*.js`). Before you
conclude a precache is broken, read the asset's headers with
`curl -sI <url> | grep -i vary`. A blank page with `Vary: Origin` on the
preview is this, not a worker defect.

Last verified: 2026-12-03, by `grep -n "cors" node_modules/.pnpm/vite@6.4.5*/node_modules/vite/dist/node/chunks/*.js`, which shows the preview server reading `preview.cors ?? server.cors`. The `Vary: Origin` answer itself was measured by the PR #455 session on `http://localhost:4174/assets/*.js`.
