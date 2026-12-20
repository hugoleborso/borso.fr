---
date: 2026-12-20
introduced-at: implementation
detected-at: local
severity: low
related-pr: '#536'
fix-commits: [self]
eradication-level: 2
eradication-paths: [scripts/hooks/checks/npx-runs-pnpm-exec.core.ts, scripts/hooks/hook-events.ts]
time-to-detect: minutes
tags: [tooling, hooks, harness, agents]
zone: scripts/install-repo-deps.sh
recurs: [prettier-ran-in-an-oxfmt-repository, the-hook-that-sent-agents-back-to-format-by-hand]
---

# npx fetched the formatter the shim had replaced

## User impact

The talos session on PR #536 lost a commit cycle to files it never meant to
change, and the operator had to ask twice why it ran tools that way.

| | Seen | Expected |
| --- | --- | --- |
| 17:18, `npx prettier --write api/src domain` in `apps/talos` | 180 files reformatted by Prettier (friction log) | only the edited files change, formatted by oxfmt |
| 17:24, the operator | « Tu utilises npx ? Pourquoi ? » then « Et pourquoi pnpm exec, y'a pas une commande ? » | the package scripts `typecheck`, `lint`, `test:core` and the root `format` |

## Causal chain

- Prettier rewrote 180 files.
  - `npx prettier` ran Prettier 3.10.3, not oxfmt.
    - `npx` resolves a name in `node_modules/.bin`, then downloads it from
      the registry. It never looks at `PATH`, so the `~/.local/bin/prettier`
      link to oxfmt that PR #508 added is invisible to it (measured this
      session: `npx --yes prettier --version` printed `3.10.3` from both
      `apps/talos` and the root, bare `prettier --version` printed
      `Version: 0.81.0`).
      - PR #508 deleted the `no-prettier` hook that refused `npx prettier`,
        and replaced it with a `PATH` link that only covers a bare call.

## Root cause of occurrence

*Thought every route to Prettier goes through `PATH`, actually `npx` has its
own resolution and a download behind it.* (Method)

Commit `1bba63c6a` says "install-repo-deps.sh now links ~/.local/bin/prettier
to the repository's oxfmt ... The no-prettier hook, its rewrite and the parser
spans it needed are deleted." The property it dropped was named for `--parser`
flags, not for `npx`.

The habit under it is reaching for `npx <tool>` at all. Every tool a session
needs is a workspace dependency, and the package scripts already name the
steps. `npx` adds nothing here except the download.

## Detection failure causes

- **PR #508's validation:** it proved the link with a bare `prettier` call
  and never ran the `npx` form the original dantotsu listed first.
- **Pre-commit:** oxfmt checks staged files only, so the 180 files were
  invisible until the session looked at `git status`.

## Countermeasure

A PreToolUse check refuses a call with an `npx` command word and quotes the
call to send instead, each `npx` replaced by `pnpm exec`, without `--yes` or
`-y`. `pnpm exec` runs only what the workspace installed and puts
`node_modules/.bin` ahead of `PATH`, so `prettier` still lands on the oxfmt
link (measured: `pnpm exec prettier --version` from `apps/talos` printed
`Version: 0.81.0`). Its message points at `pnpm run`, which lists the package
scripts, answering the operator's second question.

A refusal and not a rewrite, because open kaizen PR #537 removes the hooks'
`rewrite` verdict: auto mode refuses a call a hook changed whenever it flagged
the original. PR #508 measured 19 refused calls a month for Prettier, and the
logs hold eight `npx` lines in all, so the refusal costs little.

The rejected options: an `npx` link in `~/.local/bin` loses to
`/opt/node24/bin`, which comes first on `PATH` (measured). `yes=false` in
`.npmrc` still runs a package already in the npx cache (measured: it ran the
cached Prettier 3.10.3).

The same pull request deletes the Prettier fallback of `format-write`. This
repository has no `node_modules/.bin/prettier`, so the branch never ran.

## Eradication

**Type:** DevX check (level 2)

**Reference:** the commit adding this file.

```diff
+    const instead = listCommandSpans(command)
+      .filter(({ words }) => words[0] === 'npx')
+      .toReversed()
+      .reduce(
+        (text, { start, end }) =>
+          `${text.slice(0, start)}${text.slice(start, end).replace(NPX_WORD, 'pnpm exec ')}${text.slice(end)}`,
+        command,
+      );
+    if (instead === command) return PASS;
+    return refuse(RULE, 'ran npx, which downloads a tool the workspace does not install', [
+      ...,
+      'Otherwise send this instead, which runs only what the workspace installed:',
+      instead,
+    ]);
```

**Proof it can fail:** in this session, `npx prettier --version` from
`apps/talos` printed `3.10.3` before the check. After it, the same call ran
nothing and printed `Otherwise send this instead` with
`cd /home/user/borso.fr/apps/talos && pnpm exec prettier --version`. Mutation score of the
check: 100 %.

**Similar instances:** `grep -rn 'npx' docs/kaizen` finds eight lines. Three
are `npx tsx` scratch runs of PR #493's validators, which `pnpm exec tsx` runs
the same. One is the PR #508 sweep itself downloading `npx -y jscpd@4`, a tool
no workspace installs, which `pnpm exec` now refuses with "command not found".
`bunx` and `pnpm dlx` download the same way and appear in no log
(`grep -rln 'bunx\|pnpm dlx' docs/kaizen docs/features/*/*/kaizen.md` printed
nothing).
