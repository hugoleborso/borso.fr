# Friction log of claude/brave-gauss-zk8kox

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-09 11:53] `hook:agent-after-route` apps/pragma/site/src/components/organisms/ConcertTicket.tsx changed before /route ran (where: Bash f=apps/pragma/site/src/components/organisms/ConcertTicket.tsx && sed -i 's/max-md:/§STACK§/g; s/\bmd:/ticket-split:/g; s/§STACK§/ticket-stacked:/g' $f && grep -c "ticket-split:" $f && grep -n "md:" $f)
- [2026-12-09 11:54] `hook:no-prettier` ran Prettier in a repository that formats with oxfmt (where: Bash f=apps/pragma/site/src/components/organisms/ConcertTicket.tsx && sed -i "50s/ticket-split:pb-9';/ticket-split:pb-9 md:ticket-stacked:mx-auto md:ticket-stacked:max-w-120';/" $f && cd /tmp/claude-0/s/32)
- [2026-12-09 12:05] `hook:no-broad-kill` reached for `pkill -f ""` on a machine other agents share (where: Bash pkill -f "vite --port 5199"; pkill -f "http.server 8799"; cd /home/user/borso.fr && git worktree remove --force /tmp/claude-0/s/324253298357/scratchpad/visval/base && git worktree list; git status --s)
- [2026-12-09 12:06] `visual-validator` checking it needed a second site built from main (git worktree + pnpm install --offline + vite on another port) to compare against; no baseline tool exists (where: docs/features/pragma/concert-ticket-poster-fills/spec/spec.md 'Nothing changes for a ticket without a poster')
- [2026-12-09 12:06] `visual-validator` the poster fixture needed its own http.server on a second port, since a route body cannot serve a binary PNG (where: agent-browser network route --body with posterUrl)
