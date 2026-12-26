# Friction log of claude/happy-hamilton-ysc8kj

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-26 00:23] `hook:worktree-agent-starts-on-branch` a worktree brief lacks its base branch or the guard rule (where: Agent)
- [2026-12-26 00:32] `spec-playlist` the brief's reading list names this file and it does not exist; the band route folder has no INVARIANTS.md (where: apps/pragma/site/src/routes/band/INVARIANTS.md)
- [2026-12-26 00:32] `spec-playlist` the template sends a subagent to SKILL.md's section 'A piloted subagent cannot ask', and SKILL.md has no section of that name (where: .claude/skills/specification/template.md:15)
- [2026-12-26 00:32] `spec-playlist` Node's fetch got 400 on the token request with a placeholder Basic header, and curl with the same header got 200 (where: node measure.mjs, fetch to https://accounts.spotify.com/api/token)
- [2026-12-26 00:32] `spec-playlist` the brief gives the redirect URI on pragma.borso.fr, and the stack names that host legacy and redirects it to pragma-music.fr (where: apps/pragma/cdk/lib/constructs/production-domain.ts:10)
- [2026-12-26 00:36] `hook:no-swallowed-push` piped git push or git commit without pipefail (where: Bash git push -u origin claude/happy-hamilton-ysc8kj 2>&1 | tail -4)
- [2026-12-26 00:51] `hook:spec-brief-runs-a-skill` a brief names a spec but not what to walk in it (where: Agent)
- [2026-12-26 00:52] `hook:spec-brief-runs-a-skill` a brief names a spec but not what to walk in it (where: Agent)
- [2026-12-26 04:32] `hook:open-pr` opened a pull request over uncommitted changes (where: Bash gh api repos/hugoleborso/borso.fr/pulls -X POST -f head=claude/happy-hamilton-ysc8kj -f base=main -f … e -F body=@/tmp/claude-0/s/215088170120/scratchpad/open-pr-01/body.md --jq '{number,html_url,draft}')
- [2026-12-26 04:34] `open-pr-01` the workflow brief had me append a dispatch line to docs/features/pragma/setlist-spotify-playlist/runs/2026-12-26-0100-setlist-spotify-playlist/journal.md.jsonl and forbids me to commit, and the open-pr hook then refused the create call because that file is uncommitted (where: gh api repos/hugoleborso/borso.fr/pulls -X POST, hook gh-pr-create)
- [2026-12-26 04:46] `hook:no-swallowed-push` piped git push or git commit without pipefail (where: Bash git log --oneline -3 && git push -u origin claude/happy-hamilton-ysc8kj 2>&1 | grep -v "^remote:"; echo exit=$?)
- [2026-12-26 04:48] `hook:open-pr` refused a pull request body: the pull request is outside the budget: [pr-body] Validation item 1: 117 countable chars, limit 100 [pr-body] 1 violation(s) in the title and body (where: Bash B=/tmp/claude-0/s/215088170120/scratchpad/open-pr-01/body.md && sed -i 's|Three of its four non-bloc … /pulls/588 -X PATCH -F body=@"$B" --jq .number && pnpm exec tsx scripts/pr/check-pr-body.ts --pr 588)
- [2026-12-26 10:58] `hook:feature-records` opened a pull request without the records CI asks of each app it changes (where: Bash gh api repos/hugoleborso/borso.fr/pulls -X POST -f head=claude/happy-hamilton-ysc8kj -f base=main -f … s Spotify' -F body=@/tmp/claude-0/s/215088170120/scratchpad/logo-pr/body.md --jq '{number,html_url}')
- [2026-12-26 10:58] `hook:no-swallowed-push` piped git push or git commit without pipefail (where: Bash git add docs/kaizen/claude/happy-hamilton-ysc8kj.md && git commit -q -m "docs(meta): log the frictio … .sh --url docs/features/pragma/setlist-spotify-playlist/validation/visual-validation-2026-12-26-1058)
