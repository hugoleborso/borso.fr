# Friction log of claude/lessons-from-pr-603

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-26 23:08] `hook:no-swallowed-push` piped git push or git commit without pipefail (where: Bash git add -u && git add lint-rules/no-state-set-from-timer.js lint-rules/no-state-set-from-timer.test. …  .claude/skills/dantotsu/scripts/list.ts 2>/dev/null | grep -iE "timer|debounc|teardown|flak" | head)
- [2026-12-26 23:27] `hook:npx-runs-pnpm-exec` ran npx, which downloads a tool the workspace does not install (where: Bash S=/tmp/claude-0/s/354904067023/scratchpad; W=$S/visual-lessons-from-pr-603-2026-12-26-2316; E=$PWD/d … ode $W/a3.mjs vl603-arch; ls $E | tail -8 npx --no-install agent-browser --session vl603-arch errors)
- [2026-12-26 23:32] `visual-lessons-from-pr-603-2026-12-26-2316` Escape in the OpenStreetMap search field emptied the field and left the form open, so a check of closing the form counted no request for another reason (where: http://localhost:5174/bars, New bar)
- [2026-12-26 23:32] `visual-lessons-from-pr-603-2026-12-26-2316` 'Each search field of Pragma' covers fields that filter a local list at each letter and one no screen opens, so two rows had no verdict (where: docs/features/meta/lessons-from-pr-603/inventory.md, What a member can check, item 1)
- [2026-12-26 23:32] `visual-lessons-from-pr-603-2026-12-26-2316` the seed holds no channel, so the copy button of the channels never shows without a database edit (where: http://localhost:5174/sessions/<concert>/gear, Channels)
- [2026-12-26 23:34] `technical-lessons-from-pr-603-2026-12-26-2316` the hook's pnpm printed Unsupported engine: wanted node >=24, current v22.24.0, while node in Bash is v24.24.0 (where: PreToolUse hook output on the first git call in the worktree)
- [2026-12-26 23:35] `hook:pre-push-conflict` pre-push refused a branch that conflicts with origin/main (where: .husky/pre-push)
- [2026-12-26 23:35] `hook:pre-push-conflict` pre-push refused a branch that conflicts with origin/main (where: .husky/pre-push)
- [2026-12-26 23:54] `visual-lessons-from-pr-603-2026-12-26-2347` The page measured 1280x720 and the PNG came out 375x667, cropped (where: agent-browser screenshot after playwright setViewportSize over CDP)
- [2026-12-27 00:33] `hook:merge-on-moved-base` tried to merge a pull request beside base commits no CI run tested with it (where: Bash gh api repos/hugoleborso/borso.fr/pulls/605/merge -X PUT -f merge_method=squash -f sha=cae4d3bb47823f5c682776f443cfcab2a8674b4a --jq '"\(.merged) \(.sha)"')
