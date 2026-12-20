# Friction log of claude/talos-apprentissages

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-20 17:18] `main` npx installed prettier and reformatted 180 files across apps/talos, the repo formats with oxfmt (where: npx prettier --write api/src domain)
- [2026-12-20 17:25] `main` the operator flagged npx as a friction; npx tsc and npx oxlint ran instead of pnpm exec, npx prettier downloaded a formatter the repo does not use (where: Bash npx tsc, npx oxlint, npx prettier (apps/talos))
- [2026-12-20 17:25] `main` the operator asked why pnpm exec when the package has typecheck, lint, test:core, test:e2e and the root has format (where: apps/talos/package.json scripts)
- [2026-12-20 17:43] `main` the operator wanted to validate mockups before development; the screen was coded straight from the brief, as PR #464 and semaine-rail were not (where: docs/features/talos/learnings (Tier 2, no mockup))
- [2026-12-20 17:51] `technical-validator` round-2 brief passed base_ref a1a1fcbc (the round-1 Reviewed SHA), while the round-1 report's Base is 067f6c5c (where: round-2 brief base_ref vs technical-validation-2026-12-20-1729.md Base line)
- [2026-12-20 18:01] `main` the operator asked why no workflow ran; the Tier 2 chain was walked by hand instead of /feature-pipeline (where: CLAUDE.md Feature flow, Tier 2)
- [2026-12-20 18:18] `visual-validator` page-health listed useContext/useRef null TypeErrors on the first screenshot of a reused default session that had lived through Vite HMR reloads; after close and reopen the same page listed none (where: agent-browser screenshot http://localhost:5180/learnings)
- [2026-12-20 18:28] `visual-validator` Refused with 'no visible element matches' for a row present in the DOM but below the fold of the scrolling list; scrollintoview first made the same selector work (where: scripts/phone.sh touch 'button[aria-label*="Lire le lieu"]' on /learnings)
- [2026-12-20 18:29] `hook:no-swallowed-push` sent git push or git commit errors to /dev/null (where: Bash W=.claude/worktrees/agent-a1f42717c5952db16; V=docs/features/talos/learnings/validation; cp $W/$V/vi … tchpad/c9.log; git push > /dev/null 2>/tmp/claude-0/s/433651400731/scratchpad/push.log; echo push=$?)
- [2026-12-20 18:31] `main` the operator said the Workflow tool must not wait for an explicit request; the committed workflows are to be used (where: CLAUDE.md Feature flow)
