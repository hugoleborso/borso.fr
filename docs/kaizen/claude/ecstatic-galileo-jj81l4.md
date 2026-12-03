# Friction log of claude/ecstatic-galileo-jj81l4

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-03 12:13] `main` the alias preflight printed 'no Aliases declared in synth' for a pragma prod synth whose distribution declares pragma.borso.fr (where: scripts/preflight-cloudfront-aliases.sh pragma cdk.out)
- [2026-12-03 12:13] `main` vite preview answers every asset with Vary: Origin, production CloudFront answers none; the worker's precached bundles missed the page's requests offline until the header was stripped (where: apps/pragma vite preview, http://localhost:4174/assets/*.js)
- [2026-12-03 12:13] `main` a signed-in reload offline right after a first visit showed a blank page on main's worker (where: apps/pragma/site/public/sw.js install)
- [2026-12-03 12:13] `main` a /* global */ comment did not silence no-undef in a .code.js file (where: infra/cdk/src/internal/*.code.js, oxlint)
