# Friction log of claude/pragma-mashup-songs

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-26 11:01] `hook:agent-runs-in-worktree` a subagent call has no worktree isolation (where: Agent)
- [2026-12-26 11:01] `hook:worktree-agent-starts-on-branch` a worktree brief lacks its base branch or the guard rule (where: Agent)
- [2026-12-26 11:14] `mockup-canvas` Publishing one Design artboard that holds 8 app screens side by side printed 'These screens carry more than 25 visible words: Main.dc.html: 493 words'. The count covered the whole artboard, the reproduced app chrome and song titles included. (where: mcp__claude-artifacts__publish_files, hook mockup-copy)
- [2026-12-26 11:14] `mockup-canvas` The public Deezer search returned no track titled 'Tout donner' by Sexion d'Assaut. The only 'Tout donner' close to the band was 'Tout donner (Pilule violette)' by GIMS, track 130855276. (where: https://api.deezer.com/search?q=Tout donner Sexion d'Assaut)
- [2026-12-26 11:15] `hook:no-swallowed-push` piped git push or git commit without pipefail (where: Bash git add docs/kaizen/claude/pragma-mashup-songs.md docs/features/pragma/mashup-and-inspired-songs/spe … sion: https://claude.ai/code/session_01K69KnDXstcYSG1kQMUayCc" 2>&1 | tail -15; git log --oneline -1)
- [2026-12-26 11:15] `hook:no-swallowed-push` piped git push or git commit without pipefail (where: Bash git push -u origin claude/pragma-mashup-songs 2>&1 | tail -5)
- [2026-12-26 13:31] `hook:pre-push-conflict` pre-push refused a branch that conflicts with origin/main (where: .husky/pre-push)
- [2026-12-26 13:34] `hook:no-swallowed-push` piped git push or git commit without pipefail (where: Bash git commit -q --no-edit && git push -u origin claude/pragma-mashup-songs 2>&1 | tail -8; git status -sb | head -3)
- [2026-12-26 15:51] `hook:no-swallowed-push` piped git push or git commit without pipefail (where: Bash git push -u origin HEAD 2>&1 | tail -40)
- [2026-12-26 15:52] `hook:worktree-agent-starts-on-branch` a worktree brief lacks its base branch or the guard rule (where: Agent)
- [2026-12-26 16:01] `hook:open-pr` refused a pull request body: the pull request is outside the budget: [pr-body] Validation item 4: a gap links no docs/knowledge entry naming the missing tool; run the check instead, as PR #421 could have with jsqr [pr-body] 1 violation(s) in the title and body (where: Bash B=/tmp/claude-0/s/649708092418/scratchpad/pr/body.md && python3 - <<'E' p='/tmp/claude-0/s/649708092 … inspired song' -F body=@/tmp/claude-0/s/649708092418/scratchpad/pr/body.md --jq '.number, .html_url')
- [2026-12-26 16:01] `hook:open-pr` opened a pull request over uncommitted changes (where: Bash gh api repos/hugoleborso/borso.fr/pulls -X POST -f head=claude/pragma-mashup-songs -f base=main -f t … inspired song' -F body=@/tmp/claude-0/s/649708092418/scratchpad/pr/body.md --jq '.number, .html_url')
- [2026-12-26 16:02] `hook:open-pr` refused a pull request body: the pull request is outside the budget: [pr-body] Validation item 2: 101 countable chars, limit 100 [pr-body] 1 violation(s) in the title and body (where: Bash gh api repos/hugoleborso/borso.fr/pulls/597 -X PATCH -F body=@/tmp/claude-0/s/649708092418/scratchpa … & rm -rf docs/features/pragma/mashup-and-inspired-songs/validation/.pending-upload && git status -sb)
