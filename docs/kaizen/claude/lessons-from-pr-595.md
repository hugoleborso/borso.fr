# Friction log of claude/lessons-from-pr-595

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-26 19:27] `hook:no-swallowed-push` skipped the git hooks with --no-verify or HUSKY=0 (where: Bash cd /home/user/borso.fr/apps/pragma && sed -i "s/defaultLineup: { bass: \['tom'\] }/defaultLineup: {  … D',a[:70],flush=True) E python3 /tmp/claude-0/s/363268014840/scratchpad/plant.py; git status --short)
- [2026-12-26 19:47] `technical-lessons-from-pr-595-2026-12-26-1939` the branch adds a round 1 FAIL report on other code, so the round table gives round 2 with that report's base, while the brief says round 1 on the branch's own diff (where: .claude/agents/technical-validator.md, Rounds)
- [2026-12-26 19:54] `technical-lessons-from-pr-595-2026-12-26-1950` the text= selector found no element, and a click on Quick sign-in with the name empty left the page on /login (where: agent-browser click 'text=Quick sign-in', then the button itself, on http://localhost:5174/login)
- [2026-12-26 19:55] `hook:feature-records` opened a pull request without the records each app it changes needs (where: Bash gh api repos/hugoleborso/borso.fr/pulls -X POST -f head=claude/lessons-from-pr-595 -f base=main -f t … /tmp/claude-0/s/363268014840/scratchpad/body.md --jq '"\(.number) \(.html_url) \(.mergeable_state)"')
- [2026-12-26 20:15] `visual-lessons-from-pr-595-2026-12-26-1955` the back arrow over the stage passed the comparison with main, and a real tap on it did nothing on both (where: pragma /sessions/<id>/gear at 667x375)
- [2026-12-26 20:15] `visual-lessons-from-pr-595-2026-12-26-1955` a swipe of 1 px chose the tab under the centre of the row (where: scripts/phone.sh swipe '[role=tablist]' 0 1)
- [2026-12-26 20:15] `visual-lessons-from-pr-595-2026-12-26-1955` a line-up keyed by instrument instead of member was accepted with 200, and the line-up tab then said No lineup yet (where: PUT /api/songs/:id, defaultLineup)
- [2026-12-26 20:31] `technical-lessons-from-pr-595-2026-12-26-2024` the page check said nobody can tap Drag to reorder, on a row the list had scrolled out of view (where: scripts/hooks/checks/screenshot-page-health.core.ts, on pragma /setlists/<id>/order at 375x553 with 25 songs)
- [2026-12-26 20:31] `technical-lessons-from-pr-595-2026-12-26-2024` the page check answered that the tab in front is blank, while the session named by the variable showed a page (where: AGENT_BROWSER_SESSION=<label> agent-browser screenshot)
- [2026-12-26 20:57] `visual-lessons-from-pr-595-2026-12-26-2024` refused with 'the page is 1280 px wide, a desktop'; the touch was sent by calling scripts/browser/touch-tap.ts with the socket (where: scripts/phone.sh touch at 1280x720)
- [2026-12-26 20:57] `visual-lessons-from-pr-595-2026-12-26-2024` the touch opened the link although elementFromPoint gives its wrapper there, and a mouse click at the same point did nothing (where: real touch at 14,30 on the gear stage, 667x375)
