# Friction log of claude/gracious-davinci-psscz4

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-17 11:29] `hook:agent-after-route` apps/pragma/site/src/components/organisms/GearStageBoard.tsx changed before /route ran (where: Bash python3 - <<'EOF' import re p='site/src/lib/stage-interaction.core.ts' s=open(p).read() s=s.replace( … ) open(p,'w').write(s) EOF grep -n "const objects = new Map" -A5 site/src/lib/stage-model.adapter.ts)
- [2026-12-17 11:32] `hook:worktree-agent-starts-on-branch` a worktree brief lacks its base commit or the guard rule (where: Agent)
- [2026-12-17 11:35] `visual-validator` record stop printed 'Recording encoder fell more than 500 ms behind capture' and left a 0-byte .webm (where: agent-browser record stop on /sessions/:id/gear (WebGL canvas, 1440x900))
- [2026-12-17 11:42] `visual-validator` the stage lights never came into frame, so 'a fixed stage object (the stage lights) stays drawn' had no browser action (where: /sessions/:id/gear 3D stage, every camera preset and a drag)
- [2026-12-17 11:42] `visual-validator` no UI path sets a gear item's stage object; re-adding a staged item needed a page fetch patch to inject stageObject into the form's POST (where: /sessions/:id/gear Add an item form)
