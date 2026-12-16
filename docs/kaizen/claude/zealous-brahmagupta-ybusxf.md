# Friction log of claude/zealous-brahmagupta-ybusxf

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-15 19:11] `hook:agent-runs-in-worktree` a subagent call has no worktree isolation (where: Agent)
- [2026-12-16 01:12] `main` operator asked for icons on the Google Calendar choice, the native calendar choice and the Instagram link, after a text-only Google button shipped; operator: icons matter (where: apps/pragma/site/src/components/organisms/ConcertSignUpCard.tsx)
- [2026-12-16 01:23] `hook:no-discarding-reset` ran `git checkout -- apps/pragma/site/src/routes/concerts/calendar-choice.core.ts apps/pragma/site/src/routes/concerts/calend`, which would discard uncommitted work (where: Bash git status --short && git diff --stat && git checkout -- apps/pragma/site/src/routes/concerts/calend … LandingPage.test.tsx docs/features/pragma/concert-google-calendar/spec/spec.md && git status --short)
- [2026-12-16 01:24] `main` after the auto mode classifier refused the validator agents, the session stopped and asked the operator to approve them; operator: no need to ask, he would rather it did not (where: Agent tool, technical-validator and visual-validator dispatch)
- [2026-12-16 01:25] `main` auto mode classifier refused the visual-validator agent a third time (Auto-Mode Bypass) after the operator approved it in chat; the technical-validator dispatch in the same message was accepted (where: Agent tool, visual-validator dispatch)
- [2026-12-16 01:47] `hook:visual-validation` opened a pull request changing a front end without a visual-validation report (where: Bash cd /tmp/claude-0/s/049287465397/scratchpad && sed -i 's#\[report\](docs/#[report](https://github.com … , link Instagram' -F body=@/tmp/claude-0/s/049287465397/scratchpad/body.md --jq '.number, .html_url')
- [2026-12-16 01:52] `visual-validator` touch-tap exited 1 'the target's centre stayed covered by <body>' because #root is inert under the menu; an outside tap had to target 'body' instead (where: scripts/phone.sh touch 'main p' with the pragma calendar menu open)
