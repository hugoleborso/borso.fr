---
status: refuted
closed: 2026-12-01
found-in: '#424'
right: 'The Claude Code cloud environment settings'
---

# Cloud environment project folder

Set the cloud environment so a session starts inside the repository checkout, not in the parent folder that holds several clones. A session started in the parent loads none of `.claude/settings.json`, so no hook runs, as `the-hooks-that-never-loaded.md` records. Its knowledge entry is delivered by a hook, so it cannot reach that case.

## Done when

A fresh session's SessionStart output shows the `[install-repo-deps]` lines, which only the repository's hook prints.

## Evidence

The folder was not the cause on 2026-12-01 (measured). This session started in `/home/user/borso.fr`, the checkout, and `/home/user` holds nothing else. The repository's hook loaded and crashed. `scripts/hooks/hook.ts` imported every check at load, `comment-only-change.core.ts` imports `oxc-parser`, and a fresh clone has no `node_modules`. So every hook died with `ERR_MODULE_NOT_FOUND` before the SessionStart check could run `scripts/install-repo-deps.sh`. That import arrived with #430 on 2026-11-29.

The pull request that closed this row makes `hook.ts` run the install script and import again when a package is missing. Run by hand on that fresh clone, the SessionStart hook then printed the `[install-repo-deps]` lines (measured).
