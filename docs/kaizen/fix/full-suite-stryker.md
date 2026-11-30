# Friction log of fix/full-suite-stryker

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-11-30 12:14] `hook:agent-after-route` apps/pragma/site/src/routes/concerts/poster-pdf.core.ts changed before /route ran (where: Edit /home/user/borso.fr/apps/pragma/site/src/routes/concerts/poster-pdf.core.ts)
- [2026-11-30 12:14] `hook:agent-after-route` apps/pragma/site/src/routes/concerts/poster-pdf.core.ts changed before /route ran (where: Edit /home/user/borso.fr/apps/pragma/site/src/routes/concerts/poster-pdf.core.ts)
- [2026-11-30 12:20] `main` rewrote isBlankPixel for speed before timing the instrumented test; instrumented time stayed 1016-1190 ms and a ?? 0 mutant survived; reverted (where: apps/pragma/site/src/routes/concerts/poster-pdf.core.ts:22)
- [2026-11-30 12:20] `main` git stash refused with 'Entry docs/kaizen/fix/full-suite-stryker.md not uptodate', the staged kaizen log blocks a stash (where: git stash in apps/borso-fr)
- [2026-11-30 12:20] `main` PR #430 changed apps/borso-fr/vitest.config.ts, no gated file, so the PR mutation job never ran borso-fr's Stryker; full-suite on main found it (where: .github/workflows/ci.yml mutation job / scripts/mutate-changed.sh)
- [2026-11-30 12:33] `technical-validator` exits ERR_MODULE_NOT_FOUND for blueprint-utils.js under the container's Node v22.23.5; package.json wants >=24 (where: node .claude/skills/blueprint/blueprint-indexing.ts --check)
- [2026-11-30 12:46] `hook:no-swallowed-push` skipped the git hooks with --no-verify or HUSKY=0 (where: Bash cd /home/user/borso.fr/apps/borso-fr && sed -i "s|const CONFIG_FILES_THAT_RERUN_EVERY_TEST = \['\*\*/{vitest,vite}.config.\*'\];|const CONFIG_FILES_THAT_RERUN_EVERY_TEST = ['**/{vitest,vite}.config.*')
- [2026-11-30 12:50] `visual-validator` bash: agent-browser: command not found; the binary exists only at node_modules/.bin/agent-browser (where: agent-browser --version)
- [2026-11-30 12:50] `visual-validator` evidence names an upload on the preview, but branch fix/full-suite-stryker has no pull request and no preview at validation time; local poster-upload answers 500 UploadsConfigError (where: spec.md 'Organisers see the same poster' row)
- [2026-11-30 12:57] `main` aws: command not found in this cloud container; screenshots committed beside the report instead (where: open-pr step 5b, aws s3 cp)
