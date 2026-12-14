# Friction log of claude/lessons-from-pr-494-496

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-14 13:31] `transcript-reader` the parser listed 9 typed messages but not the 4 artifact comments the operator wrote at 17:17-17:18 (in a ArtifactComments tool_result) nor the [Request interrupted by user] at 17:18:55; 37 pages of kinds [user] for an 18 h session, 34 of them spilled (108k to 873k chars each) (where: scripts/kaizen/operator-messages.ts on session_01K69KnBvUstroc5CjWS1pTY)
- [2026-12-14 13:40] `hook:open-pr` refused a pull request body: the body field is a shell expansion, $D/body.md, which this hook reads before the shell expands it; pass a literal value, or write it to a file in an earlier call and pass the file's literal path (where: Bash cd /home/user/borso.fr; D=/tmp/claude-0/s/086668027363/scratchpad/main; n=$(gh api repos/hugoleborso/borso.fr/pulls -f title='docs: lessons from PRs #494 and #496' -f head=claude/lessons-from-pr-494-4)
