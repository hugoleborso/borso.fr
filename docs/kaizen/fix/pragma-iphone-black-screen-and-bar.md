# Friction log of fix/pragma-iphone-black-screen-and-bar

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-01 01:36] `main` Tailwind targets Safari 16.4 but passes exclude: Features.LightDark, so 51 light-dark() reached the pragma bundle; iOS 16.6.1 rendered no palette (where: node_modules/@tailwindcss/node/dist/index.mjs optimize())
- [2026-12-01 01:36] `main` the bottom gap was rewritten only on visualViewport events; Sentry e95ccd2b shows the tab bar 45 px below the visible bottom after an app switch (where: apps/pragma/site/src/lib/visual-viewport.adapter.ts)
- [2026-12-01 01:36] `hook:commitlint` commitlint refused a commit message: fix(pragma): show the palette on Safari 16 and parse band links without URL.canParse (where: .husky/commit-msg)
- [2026-12-01 01:48] `technical-validator` pnpm prints 'Unsupported engine: wanted node >=24 (current v22.23.5)' on every command in this sandbox (where: pnpm exec oxlint / vitest (apps/pragma))
- [2026-12-01 02:01] `technical-validator` a bare line 'undefined' prints between Stryker's 'Done in 9 seconds' and the pnpm error (where: scripts/mutate-changed.sh <base> apps/pragma)
- [2026-12-01 02:16] `visual-validator` the brief's dev_url serves unlowered CSS (51 light-dark() rules in document.styleSheets); the spec's lowering is only visible on vite preview of dist, which the validator had to build and serve on :4174 (where: http://localhost:5174/ (Vite dev))
- [2026-12-01 02:17] `hook:no-broad-kill` reached for pkill or killall on a machine other agents share (where: Bash pkill -f "vite preview --port 4174" ; agent-browser close; echo done)
- [2026-12-01 02:18] `hook:open-pr` refused a pull request body: the body field points at a missing path: body.md. This hook reads it before the command runs, so write it in an earlier call (where: Bash cd /tmp/claude-0/-home-user-borso-fr/f6809bc3-ce08-5d45-96a7-1548b36a7403/scratchpad/pr && gh api repos/hugoleborso/borso.fr/pulls -X POST -f head=fix/pragma-iphone-black-screen-and-bar -f base=main -)
- [2026-12-01 02:23] `main` one Escape closed the transition card and Scene Mode together after a synthetic click; after agent-browser click, a phone.sh touch tap and Playwright clicks, Escape closed only the card (where: agent-browser eval "document.querySelector('button.scheme-dark').click()" then press Escape, /setlists/<id>/scene)
