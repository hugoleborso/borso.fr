# Friction log of claude/lessons-from-pr-493

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-15 13:13] `impl-meta` the worktree guard refused the whole call, including the echo that wrote the probe input, so the next call failed on a missing file (where: Bash call running node /home/user/borso.fr/scripts/hooks/hook.ts after git -C /home/user/borso.fr log)
- [2026-12-15 13:13] `impl-art` printed nothing, while git ls-files 'apps/*/site/public/*.svg' lists apps/borso-fr/site/public/favicon.svg and apps/borsouvertures/site/public/favicon.svg, both containing <svg (where: git grep -n 'svg' apps/*/site/public)
- [2026-12-15 13:08] `transcript` 100-event pages of this session cover 3 to 7 minutes each and spill at 120k to 290k characters; each page still costs two tool calls in context (the call and a cursor read from the spilled file) (where: mcp__claude-code-remote__list_events session_01K69KnEZRvuALJt7FLn1re6 kinds=[user])
- [2026-12-15 13:09] `transcript` 16 pages reached back only from 13:05 to 11:05 on 2026-12-15 of a session that started 2026-12-11 08:58; inline pages under 50k characters land whole in context at about 15k tokens each, so 400 pages do not fit one agent's context (where: mcp__claude-code-remote__list_events session_01K69KnEZRvuALJt7FLn1re6)
- [2026-12-15 13:15] `knowledge` 106 published files and none is support.js, which every project/*.dc.html loads (where: Artifact list scope files on the PR #493 Design canvas)
- [2026-12-15 13:15] `knowledge` help lists removeinitscript only; addinitscript is absent from help and answers Unknown command, while PR #493 logged it as listed (where: agent-browser --help on 0.45.0)
- [2026-12-15 13:15] `knowledge` agent-browser-cli-quirks.md summary went over 400 characters after adding PR #493 traps; the entry is about 460 lines against the README's ~100-line guide (where: scripts/check-knowledge-triggers.sh)
- [2026-12-15 13:20] `impl-messages` the sweep session's own transcript holds no line the operator typed (its only prompt carries clientPlatform claude_code_mcp_seed), so the shape of a typed user line could not be observed, only inferred from the seeded and meta lines (where: ~/.claude/projects/*/3e77cbfb-156d-5fb0-bfb7-1721bb9b54d3.jsonl)
- [2026-12-15 13:14] `impl-app` no __test route moves a click's claim deadline or a seat's hold; proving the dev sweep meant a real signed-out click and a 10-minute wait for its claim deadline (where: apps/last-loop-lepin/api/src/__test/test-seed.controller.ts)
- [2026-12-15 13:14] `impl-app` exec vitest on back-e2e stops at globalSetup with DATABASE_URL must be set; pnpm run test:e2e <file> works (where: pnpm exec vitest run --project back-e2e api/src/__test/test-seed.controller.test.ts)
