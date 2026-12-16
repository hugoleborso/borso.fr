# Friction log of claude/zealous-brahmagupta-ybusxf

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-15 19:11] `hook:agent-runs-in-worktree` a subagent call has no worktree isolation (where: Agent)
- [2026-12-16 01:12] `main` operator asked for icons on the Google Calendar choice, the native calendar choice and the Instagram link, after a text-only Google button shipped; operator: icons matter (where: apps/pragma/site/src/components/organisms/ConcertSignUpCard.tsx)
- [2026-12-16 01:23] `hook:no-discarding-reset` ran `git checkout -- apps/pragma/site/src/routes/concerts/calendar-choice.core.ts apps/pragma/site/src/routes/concerts/calend`, which would discard uncommitted work (where: Bash git status --short && git diff --stat && git checkout -- apps/pragma/site/src/routes/concerts/calend … LandingPage.test.tsx docs/features/pragma/concert-google-calendar/spec/spec.md && git status --short)
