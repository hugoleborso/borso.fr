#!/usr/bin/env bash
# Install what the repo needs. Idempotent. SessionStart runs it, and so can a
# person on a fresh checkout. jq and pnpm (corepack) must already be there.

set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$REPO_ROOT"

log() { printf '[install-repo-deps] %s\n' "$*"; }
fail() { printf '[install-repo-deps] ERROR: %s\n' "$*" >&2; exit 1; }

# Optional tools fail on their own and are re-stated at the end, on stdout, the
# stream the SessionStart banner shows. See
# docs/dantotsus/one-failed-optional-install-silently-dropped-four-tools.md.
missing_optional=()
note_missing() {
  missing_optional+=("$1")
  printf '[install-repo-deps] WARN: %s\n' "$2"
}

[ "${BASH_VERSINFO[0]}" -ge 4 ] || fail "bash ${BASH_VERSION} is too old for the scripts here. Run: brew install bash"

# 1. jq — required by every hook in .claude/settings.json
if ! command -v jq >/dev/null 2>&1; then
  fail "jq is missing. Install it: apt-get install jq / brew install jq / etc."
fi

# 2. ~/.local/bin holds the tools installed below; put it on PATH for this run.
export PATH="$HOME/.local/bin:$PATH"

# 3. pnpm deps
if ! command -v pnpm >/dev/null 2>&1; then
  fail "pnpm is missing. Enable corepack (corepack enable) or install pnpm 10 manually."
fi
main_checkout="$(git worktree list --porcelain | sed -n '1s/^worktree //p')"
git -C "$main_checkout" fetch -q origin main || true
if [ "$(git -C "$main_checkout" branch --show-current)" = main ] && git -C "$main_checkout" diff --quiet HEAD; then
  git -C "$main_checkout" merge -q --ff-only origin/main || true
fi
git -C "$main_checkout" merge-base --is-ancestor origin/main HEAD ||
  log "WARN: Claude Code loads skills and hooks from $main_checkout, which is behind origin/main and was not updated."
log "running pnpm install"
pnpm install --frozen-lockfile

# 3b. Full history, so a dantotsu's fix commits resolve.
if [ "$(git rev-parse --is-shallow-repository 2>/dev/null)" = true ]; then
  log "this clone is shallow; fetching the full history so old commits resolve"
  git fetch --quiet --unshallow origin ||
    note_missing 'full git history' "git fetch --unshallow failed, so commits older than the clone's cut-off do not resolve. Run it by hand before reading any dantotsu's fix-commits."
fi

# 4. AWS CLI v2, only for a key shaped AKIA…/ASIA…: hosted sessions carry the
# placeholder `proxy-injected`, which no call can authenticate with.
looks_like_aws_access_key() {
  case "${1:-}" in
    AKIA* | ASIA*) [ "${#1}" -ge 16 ] ;;
    *) return 1 ;;
  esac
}
install_aws_cli() {
  local arch awscli_url tmp
  arch=$(uname -m)
  case "$arch" in
    x86_64) awscli_url="https://awscli.amazonaws.com/awscli-exe-linux-x86_64.zip" ;;
    aarch64) awscli_url="https://awscli.amazonaws.com/awscli-exe-linux-aarch64.zip" ;;
    *) return 1 ;;
  esac
  tmp=$(mktemp -d)
  curl -fsSL "$awscli_url" -o "$tmp/awscliv2.zip" &&
    unzip -q "$tmp/awscliv2.zip" -d "$tmp" &&
    "$tmp/aws/install" --bin-dir "$HOME/.local/bin" --install-dir "$HOME/.local/aws-cli" --update
  local status=$?
  rm -rf "$tmp"
  return $status
}

if looks_like_aws_access_key "${AWS_ACCESS_KEY_ID:-}"; then
  if command -v aws >/dev/null 2>&1; then
    log "aws: $(aws --version), as $(aws sts get-caller-identity --cli-connect-timeout 5 --cli-read-timeout 10 --query Arn --output text 2>&1 | tail -1)"
  else
    log "AWS_ACCESS_KEY_ID looks like a real key but aws CLI is missing; installing AWS CLI v2"
    if install_aws_cli; then
      log "aws: $(aws --version)"
    else
      note_missing aws "AWS CLI v2 did not install on $(uname -m). Every 'aws ...' read in a session will fail until it does."
    fi
  fi
elif [ -n "${AWS_ACCESS_KEY_ID:-}" ]; then
  log "AWS unavailable: AWS_ACCESS_KEY_ID is set to '${AWS_ACCESS_KEY_ID}', which is not an access key id (expected AKIA…/ASIA…). Do not diagnose the AWS account from this — no aws command in this session can authenticate, and nothing is wrong with the account's keys."
fi

# 5. actionlint, the workflow linter pre-push runs.
install_actionlint() {
  local arch os actionlint_arch actionlint_os tmp status
  arch=$(uname -m)
  os=$(uname -s | tr '[:upper:]' '[:lower:]')
  case "$arch" in
    x86_64) actionlint_arch="amd64" ;;
    aarch64|arm64) actionlint_arch="arm64" ;;
    *) return 1 ;;
  esac
  case "$os" in
    linux|darwin) actionlint_os="$os" ;;
    *) return 1 ;;
  esac
  tmp=$(mktemp -d)
  curl -fsSL \
    "https://github.com/rhysd/actionlint/releases/download/v1.7.7/actionlint_1.7.7_${actionlint_os}_${actionlint_arch}.tar.gz" |
    tar -xz -C "$tmp" actionlint &&
    install -m 0755 "$tmp/actionlint" "$HOME/.local/bin/actionlint"
  status=$?
  rm -rf "$tmp"
  return $status
}

if ! command -v actionlint >/dev/null 2>&1; then
  log "actionlint not found; installing the prebuilt binary into ~/.local/bin"
  install_actionlint || true
fi
if command -v actionlint >/dev/null 2>&1; then
  log "actionlint: $(actionlint -version | head -n 1)"
else
  note_missing actionlint "actionlint did not install. pre-push refuses any push that changes .github/workflows/, so this has to be fixed before shipping a workflow change."
fi

# 6. agent-browser, held to the version package.json pins. See
# docs/dantotsus/the-browser-on-path-was-not-the-pinned-one.md.
expose_global_agent_browser() {
  command -v agent-browser >/dev/null 2>&1 && return 0
  local installed
  installed="$(npm prefix -g 2>/dev/null)/bin/agent-browser"
  [ -x "$installed" ] || return 0
  mkdir -p "$HOME/.local/bin"
  ln -sf "$installed" "$HOME/.local/bin/agent-browser"
  hash -r
}
pinned_agent_browser=$(node -p "require('./package.json').devDependencies['agent-browser'] ?? ''" 2>/dev/null || true)
global_agent_browser=$(agent-browser --version 2>/dev/null | sed -n 's/^agent-browser //p' || true)
if command -v npm >/dev/null 2>&1; then
  if [ -z "$global_agent_browser" ]; then
    log "agent-browser not found; installing ${pinned_agent_browser:-latest} globally via npm"
    npm install -g "agent-browser@${pinned_agent_browser:-latest}" >/dev/null || true
    expose_global_agent_browser
    agent-browser install >/dev/null 2>&1 || log "agent-browser install (Chromium provision) failed; /visual-validation will surface this"
  elif [ -n "$pinned_agent_browser" ] && [ "$global_agent_browser" != "$pinned_agent_browser" ]; then
    log "agent-browser $global_agent_browser on PATH, $pinned_agent_browser pinned; installing the pin globally"
    npm install -g "agent-browser@$pinned_agent_browser" >/dev/null ||
      note_missing agent-browser "agent-browser $pinned_agent_browser did not install, so $global_agent_browser drives the browser and the knowledge entries may not describe it."
    expose_global_agent_browser
  fi
elif [ -z "$global_agent_browser" ]; then
  log "npm not available; skipping agent-browser install"
fi
if command -v agent-browser >/dev/null 2>&1; then
  log "agent-browser: $(agent-browser --version 2>/dev/null || echo 'installed')"
else
  note_missing agent-browser "agent-browser did not install; /visual-validation cannot drive a browser and will report a FAIL row rather than a verdict."
fi

# 6b. The hosted image ships a global Prettier; this repository formats with
# oxfmt, which takes the same --write and --check. See
# docs/dantotsus/the-hook-that-sent-agents-back-to-format-by-hand.md.
[ "${CLAUDE_CODE_REMOTE:-}" != true ] || ln -sf "$REPO_ROOT/node_modules/oxfmt/bin/oxfmt" "$HOME/.local/bin/prettier"

# 7. CDK staging folders fill the disk. See
# docs/knowledge/cdk-out-tmp-fills-the-sandbox-disk.md.
find /tmp -maxdepth 1 -name 'cdk.out*' -type d -exec rm -rf {} + 2>/dev/null || true

# 8. Flag a branch already merged. See
# docs/dantotsus/designated-branch-was-a-merged-pr-head.md.
"$REPO_ROOT/scripts/check-branch-context.sh" || true

# 8b. A red main, see docs/dantotsus/a-red-main-reported-to-a-page-nobody-opens.md.
red='.workflow_runs as $all | [$all[] | select(.status == "completed")] as $done | $done[0] | select(.conclusion == "failure") | .html_url + ", red since \"" + ($done[(($done | map(.conclusion == "failure") | index(false)) // ($done | length)) - 1].head_commit.message | split("\n")[0]) + "\"" + (if $all[0].status == "completed" then "" else ", and the run of a later commit has not finished" end)'
for workflow in full-suite deploy; do
  runs="repos/{owner}/{repo}/actions/workflows/$workflow.yml/runs?branch=main&per_page=10"
  red_run=$(gh api "$runs" --jq "$red" 2>/dev/null || true)
  [ -n "$red_run" ] || continue
  open_pulls=$(gh api 'repos/{owner}/{repo}/pulls?state=open&per_page=30' --jq 'map("#\(.number) \(.title)") | join("; ")' 2>/dev/null || true)
  log "WARN: main is red, $workflow failed at $red_run. Fix it in its own pull request first, unless an open one already does: ${open_pulls:-none could be listed}."
done

# 9. The blueprint index and the knowledge-trigger lookup, both generated.
log 'generating the blueprint index and the knowledge-trigger lookup'
"$REPO_ROOT/scripts/reports.sh" index >/dev/null 2>&1 || true

if [ ${#missing_optional[@]} -gt 0 ]; then
  printf '[install-repo-deps] WARN: optional tools missing: %s\n' "${missing_optional[*]}"
  printf '[install-repo-deps] WARN: re-run ./scripts/install-repo-deps.sh once the network settles.\n'
fi

log "done"
