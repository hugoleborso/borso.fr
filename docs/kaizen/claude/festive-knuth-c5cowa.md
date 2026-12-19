# Friction log of claude/festive-knuth-c5cowa

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-19 11:08] `hook:worktree-agent-starts-on-branch` a worktree brief lacks its base branch or the guard rule (where: Agent)
- [2026-12-19 11:08] `hook:worktree-agent-starts-on-branch` a worktree brief lacks its base branch or the guard rule (where: Agent)
- [2026-12-19 11:08] `hook:worktree-agent-starts-on-branch` a worktree brief lacks its base branch or the guard rule (where: Agent)
- [2026-12-19 11:11] `modes` WebFetch and curl return only the title 'Colonist - FAQ'; the content is rendered by JS and FAQ strings are absent from the singleton, shared and shared-web bundles (where: https://colonist.io/faq)
- [2026-12-19 11:11] `repo-precedent` the doc tells the reader to create a biome.jsonc while the repo lints with oxlint (where: docs/adding-an-app.md:28)
- [2026-12-19 11:11] `repo-precedent` the doc says no app uses a DB yet while six apps have an api folder (where: docs/adding-an-app.md:66)
- [2026-12-19 11:12] `modes` WebFetch gets HTTP 403 on every colonist.featureupvote.com suggestion page (where: https://colonist.featureupvote.com/suggestions/94247/bot-trading-onoff)
- [2026-12-19 11:12] `bots` 403 from api.github.com; raw.githubusercontent.com and rendered github.com tree pages returned 200 (where: curl https://api.github.com/repos/jvstokes/catan/git/trees/HEAD)
- [2026-12-19 11:12] `bots` 303 redirect to idp.springer.com authorize page; paper full text not read (where: WebFetch https://link.springer.com/content/pdf/10.1007%2F978-3-642-12993-3_3.pdf)
- [2026-12-19 11:32] `mockups` the brief pointed to the spec on branch claude/festive-knuth-c5cowa; after git reset --hard to that branch the file was absent from the worktree and present only in the main checkout (where: docs/features/archipel/core-game/spec/spec.md)
- [2026-12-19 11:32] `mockups` self-contained HTML with an inlined font weighs 180 to 460 KB per file, and the 2x screenshots bring the folder to 30 MB (where: docs/features/archipel/core-game/mockups/)
- [2026-12-19 11:50] `main` the operator asked for mockups and received 15 PNG files in the thread; he said he wants an artifact every time he asks for mockups (where: operator's answer to the mockups question, 2026-12-19)
- [2026-12-19 11:50] `main` the operator rejected the mockups as not clean enough and saw content overflowing its containers; the agent's own overflow check had reported none (where: docs/features/archipel/core-game/spec/mockups/09-rush.html)
- [2026-12-19 11:50] `main` the standard asks for 3 or 4 alternatives side by side on one Design canvas artifact; the mockup brief asked for one direction in standalone HTML files (where: .claude/skills/specification/standard.md step 9)
- [2026-12-19 11:51] `hook:spec-brief-runs-a-skill` a brief names a spec but no skill that reads it (where: Agent)
- [2026-12-19 11:52] `hook:spec-brief-runs-a-skill` a brief names a spec but no skill that reads it (where: Agent)
- [2026-12-19 11:52] `main` a brief asking an agent for mockups of a spec's interface was refused twice; the accepted skill list holds no design skill (where: scripts/hooks/checks/spec-brief-runs-a-skill.core.ts:6)
