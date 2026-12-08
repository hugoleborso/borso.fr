# Friction log of claude/awesome-faraday-i42ew5

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-08 22:22] `hook:agent-after-route` apps/borso-fr/site/src/components/organisms/Galaxy.tsx changed before /route ran (where: Bash python3 - <<'EOF' p='apps/borso-fr/site/src/components/organisms/Galaxy.tsx' s=open(p).read() s=s.replace("import { useEffect, useRef } from 'react';","import { useEffect, useRef, useState } from 'rea)
- [2026-12-08 22:23] `hook:no-prettier` ran Prettier in a repository that formats with oxfmt (where: Bash d=apps/borso-fr/site/src/components/organisms && cat >> $d/galaxy-clock.core.ts <<'EOF' export function isLostContextToRebuild( visibilityState: DocumentVisibilityState, isContextLost: boolean, ): boo)
- [2026-12-08 22:30] `visual-validator` headless Chromium ran the Galaxy frame loop at about 5 requestAnimationFrame callbacks per second, so a jump of 420 ms yields one or two sampled frames (where: agent-browser eval on http://localhost:5173/ (Galaxy rAF counter))
- [2026-12-08 22:30] `visual-validator` the real-iPhone backgrounding check has no browser action here; the closest was agent-browser tab new then tab t1, which fired a real hidden then visible visibilitychange (where: spec Proof section, galaxy-context-loss)
