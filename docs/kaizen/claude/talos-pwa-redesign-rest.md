# Friction log of claude/talos-pwa-redesign-rest

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-08 08:39] `planner2` The graph maps the node kind 'objectifs' to a colour and label, while memory-changes.schema.ts:32 lists the entity kind as 'objectif'. (where: apps/talos/site/src/components/organisms/knowledge-graph.core.ts:47)
- [2026-12-08 08:46] `planner2` onClickCapture suppresses the click only when a gesture fired; a horizontal drag released short of the swipe threshold still produces a click on the row. (where: apps/talos/site/src/lib/press-gesture.hook.ts:93)
