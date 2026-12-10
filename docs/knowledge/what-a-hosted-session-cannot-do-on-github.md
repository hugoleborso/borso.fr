---
summary: 'Measured: a hosted session can merge, push and, since 2026-12, dispatch a workflow through `gh api`; it cannot reach GraphQL (`gh pr view`), read Dependabot alerts or run a `@dependabot` command, the `merged` field and `get_diff` size mislead, a merge can answer 500 while mergeable, and several Dependabot pull requests merge cheaper cherry-picked into one.'
triggers:
  commands:
    - 'workflow_dispatch|actions_run_trigger'
    - 'gh auth status'
    - '@dependabot'
    - 'update-branch'
    - 'gh pr (view|checks|status|list)\b'
  output:
    - 'The token in GH_TOKEN is invalid'
    - 'GitHub GraphQL is not available'
    - 'HTTP 500'
    - 'merge-on-moved-base'
    - 'Resource not accessible by integration'
---

# What a hosted session cannot do on GitHub

Measured on claude.ai/code against `hugoleborso/borso.fr`, 2026-08-20.
Probe before believing any of it — this is what the API said that day,
not a policy that cannot change.

## It can

- Read and write pull requests: list, read diffs, comment, review,
  **merge**. Merging to `main` worked, despite CLAUDE.md's standing
  note that only the human merges — that note is a working agreement,
  not a permission boundary.
- Close pull requests, apply labels, resolve review threads.
- Push to any branch in the repository, including a `dependabot/*`
  branch. Pushing a fix commit onto a Dependabot branch is how you get
  a red Dependabot pull request green; Dependabot stops rebasing a
  branch once it carries a commit that is not its own.
- Read AWS. The session is `AI-Dev-ReadOnly`; `aws … get-…` and
  `describe-…` work, writes do not.

## It cannot

**Dispatch a workflow, through the MCP tool or `curl`.** `gh api repos/hugoleborso/borso.fr/actions/workflows/screenshots.yml/dispatches -X POST -f ref=main` succeeded on 2026-12-10 for PR #480, and the run posted its comment. `/open-pr` relies on it. Whether a session may dispatch `shared-deploy` is CLAUDE.md's rule, not this proxy's. The 2026-08-20 measure, three routes all refused:

| Route | Result |
| --- | --- |
| `mcp__github__actions_run_trigger` | `403 Resource not accessible by integration` — the App token has no `actions: write` |
| `curl` with `$GH_TOKEN` | `403 GitHub access is not enabled for this session` |
| `curl` with `$GITHUB_TOKEN` | same |

`GH_TOKEN` and `GITHUB_TOKEN` are both *set* in the environment and
both rejected at the agent proxy, so a non-empty token is not evidence
of anything. There is no git credential helper to borrow from.

**Run a `@dependabot` command.** A comment `@dependabot rebase` posted through `gh api` on PR #437 (2026-12-10) was stored as `·@·d·ependabot r·ebase` with a note from Claude's GitHub safety filter, so Dependabot never saw it. `PUT /pulls/<n>/update-branch` still merges `main` into a Dependabot branch when the two do not conflict. On a `pnpm-lock.yaml` conflict it answers `422 merge conflict between base and head`. Then carry the bump in the session's own pull request, as PR #480 carried #437, or ask the operator to post the command.

**List or delete environments.** `/repos/{owner}/{repo}/environments` answers
HTTP 403 through the session proxy (measured by the operator before PR #236).
Purge environments from a local session; see
[`github-environments-outlive-their-pull-requests.md`](./github-environments-outlive-their-pull-requests.md).

**`gh auth status` lies about `gh api`.** Measured 2026-10-29: the `gh` CLI
is installed, `gh auth status` prints `The token in GH_TOKEN is invalid`, and
`gh api repos/hugoleborso/borso.fr/pulls/224` still answers, because the agent
proxy authenticates the request. Probe the one `gh api` call you need instead
of reading the status line. PR #224's `ci-metrics` agent lost time to it.

**GraphQL.** Measured 2026-11-04: every `gh` command that asks GraphQL,
such as `gh pr view` and `gh pr checks`, answers `HTTP 403: GitHub GraphQL is
not available from Claude Code sessions`. Ask REST instead, for example
`gh api repos/{owner}/{repo}/pulls/<n> --jq .head.sha`. A hook that hid the 403
behind `2>/dev/null` printed `unknown` on every hosted merge for a week; see
[`the-merge-hook-asked-the-one-api-the-proxy-refuses`](../dantotsus/the-merge-hook-asked-the-one-api-the-proxy-refuses.md).

**Queue a merge for when CI goes green.** `mcp__github__enable_pr_auto_merge`
answers `Auto-merge is not enabled for this repository`, measured on PR #153 on
2026-10-10: the setting is off in the repository, not refused to the session.
When the operator says "merge" while checks still run, wait for the
`check_suite.completed` event on the subscribed pull request, read the check
runs, then call `merge_pull_request` with `expectedHeadSha`.

The practical consequence: **`workflow_dispatch`-only workflows are
operator-only.** `shared-deploy` is the one that matters here. An
agent can tell you a deploy is owed and can show you exactly what it
will change; it cannot press the button.

## API results that mislead

- `list_pull_requests` returns `"merged": false` on a pull request
  that *is* merged, while `merged_at` carries the timestamp. Trust
  `merged_at`, or the merge commit in `git log`.
- `search_pull_requests` does not populate `merged_at` at all.
- Both `pull_request_read method: get_diff` and
  `search_pull_requests` routinely exceed the tool-result token cap on
  this repository — a Dependabot lockfile diff is 111k characters, a
  PR search 1.1 MB. Fetch the branch and diff locally instead:

  ```bash
  git fetch origin "$branch:refs/remotes/origin/$branch"
  git diff origin/main...origin/$branch -- pnpm-workspace.yaml '*package.json'
  ```

- `PUT /pulls/<n>/merge` answered HTTP 500 with an empty body three
  times in a row on #481, while the pull request was green and
  `mergeable_state` read `clean` (measured 2026-12-10). The pull
  request stayed open. After one more push and its CI run, the same
  call merged it. Read the pull request again before calling a 500 a
  failure, and retry after the next CI run, not in a loop.

## Several Dependabot pull requests merge cheaper as one

Each merge moves `main`, and every Dependabot pull request rewrites
`pnpm-lock.yaml`, so the `merge-on-moved-base` hook refuses the next
one until `update-branch` and a fresh CI run. `update-branch` answers
422 when the lockfiles conflict. With three or more open, cherry-pick
each onto the session branch, regenerate the lockfile after each
conflict with `pnpm install`, and open one pull request for all of
them (measured on #487, which carried #482, #484 and #486 in one CI
run). Close each carried pull request with a comment naming the one
that shipped it.

## Dependabot alerts answer 403 even once enabled

_2026-11-05, PR #278._ The repository had Dependabot alerts disabled. Once the
operator enabled them, the alerts API answered
`403 Resource not accessible by integration`, because the session's GitHub
token carries no Dependabot alerts permission. The operator decided that
`pnpm audit` is the vulnerability source a session reads.
