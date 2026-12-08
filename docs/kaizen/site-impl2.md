# Friction log of site-impl2

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-08 09:46] `site-impl2` The worktree guard refused a python heredoc and a sed with several expressions that named no git command; a script file in the scratchpad ran. (where: Bash: python3 heredoc editing apps/talos/site/src/i18n/fr.json)
- [2026-12-08 09:46] `site-impl2` Rewriting a file whose marker changed from organism-mutation-panel to organism-screen-that-cannot-scroll failed the commit until blueprint-indexing.ts --accept rewrote docs/standards/blueprint-subjects.json. (where: pre-commit blueprint-index on apps/talos/site/src/components/organisms/ProposalBoard.tsx)
- [2026-12-08 09:46] `site-impl2` max-lines refused the force-graph bridge at 431 then 357 lines, and its layout core at 323. (where: scripts/lint-staged-files.sh on apps/talos/site/src/components/organisms/AroundView.tsx)
- [2026-12-08 10:14] `site-impl2` The graph screen rendered blank with 'Cannot set properties of null (setting innerHTML)' from force-graph init inside a React state update, while App.graph.test.tsx with force-graph stubbed passed. (where: http://localhost:5180/brain/graph (scripts/dev-server.sh, site-impl2))
- [2026-12-08 10:14] `site-impl2` getComputedStyle(...).getPropertyValue('--color-node-person') returned the light-dark(...) text, and the canvas drew every node and label halo black. (where: apps/talos/site/src/lib/around-canvas.hook.ts canvas colours)
