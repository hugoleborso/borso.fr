# Friction log of claude/ecstatic-galileo-jj81l4

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-03 12:13] `main` the alias preflight printed 'no Aliases declared in synth' for a pragma prod synth whose distribution declares pragma.borso.fr (where: scripts/preflight-cloudfront-aliases.sh pragma cdk.out)
- [2026-12-03 12:13] `main` vite preview answers every asset with Vary: Origin, production CloudFront answers none; the worker's precached bundles missed the page's requests offline until the header was stripped (where: apps/pragma vite preview, http://localhost:4174/assets/*.js)
- [2026-12-03 12:13] `main` a signed-in reload offline right after a first visit showed a blank page on main's worker (where: apps/pragma/site/public/sw.js install)
- [2026-12-03 12:13] `main` a /* global */ comment did not silence no-undef in a .code.js file (where: infra/cdk/src/internal/*.code.js, oxlint)
- [2026-12-03 12:20] `visual-validator` Browser.setPermission and grantPermissions answered {} and Notification.permission stayed default; the app's Enable on this device showed Blocked by this browser and permission read denied (where: agent-browser Browser.setPermission notifications on http://127.0.0.1:4175)
- [2026-12-03 12:23] `visual-validator` Turn on quick sign-in sends options request that answers 500 Internal Server Error on 5174, 4174 and 4176; the dev:api script sets no WEBAUTHN_RELYING_PARTY_ID or WEBAUTHN_ORIGIN, same script on main (where: POST http://localhost:5174/api/me/passkeys/options (pnpm dev pragma))
- [2026-12-03 12:25] `visual-validator` GET /app?a=1&a=2 answered Location ?a=2 and ?q=caf%C3%A9 answered raw bytes; the stand-in builds the event from decoded searchParams with no multiValue, so the function's query handling was not observable through it (where: old-host stand-in http://127.0.0.1:4175 (scratchpad/pwa/old-host.ts))
- [2026-12-03 12:25] `visual-validator` the stand-in redirects to localhost:4174 while the brief named localhost:4176 as the new origin, so redirected tabs landed on a third origin (where: old-host stand-in http://127.0.0.1:4175)
- [2026-12-03 12:35] `technical-validator` HEAD moved from bc3bd198 to 6dd59a4d (knip.json, apps/pragma/package.json, a visual-validation report) while the technical validator was reviewing bc3bd198 (where: git rev-parse HEAD during /technical-validation round 1)
- [2026-12-03 12:35] `technical-validator` the base synth resolved @borso/infra to the main checkout's HEAD source and failed with PathNotUnderRoot until @borso was relinked to the worktree (where: npx cdk synth in a git worktree of base f26fd075 with apps/pragma/node_modules symlinked to the main checkout)
- [2026-12-03 12:41] `technical-validator` printed 'No test files found' and exit 0 although scripts/preflight-cloudfront-aliases.sh changed and scripts/preflight-cloudfront-aliases.test.ts exercises it (where: pnpm exec vitest run --changed <bc3bd198> (repo root))
