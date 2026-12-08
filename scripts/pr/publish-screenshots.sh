#!/usr/bin/env bash
# Publishes screenshots to the orphan branch `screenshots/<current branch>`, so
# they never enter a commit that reaches main.
#
#   scripts/pr/publish-screenshots.sh --url <folder>
#   scripts/pr/publish-screenshots.sh <folder> <file>...
#
# `--url` prints the URL a file in <folder> will have, without publishing
# anything, so a report can cite it before the upload. The second form copies
# each file into <folder>/ on the orphan branch, pushes, and prints each URL.
#
# A merge into main is a true merge commit, so every blob a feature branch ever
# committed stays in main's history even once a later commit deletes it. The
# orphan branch shares no commit with main and is never merged, so its blobs
# leave with it when the branch is deleted. See
# docs/adr/2026-12-08T1126-screenshots-live-on-an-orphan-branch-per-pull-request.md.
set -euo pipefail

usage() {
  sed -n '4,5s/^#   //p' "$0" >&2
  exit 2
}

[ "$#" -ge 2 ] || usage

feature_branch=$(git branch --show-current)
case "$feature_branch" in
  '' | main | screenshots/*)
    echo "[publish-screenshots] run it from a feature branch, not '${feature_branch:-a detached HEAD}'" >&2
    exit 2
    ;;
esac
orphan_branch="screenshots/$feature_branch"

repository=$(git remote get-url origin | sed -E 's#\.git$##; s#^.*[:/]([^/]+/[^/]+)$#\1#')

folder_url() {
  printf 'https://raw.githubusercontent.com/%s/refs/heads/%s/%s' \
    "$repository" "$orphan_branch" "${1%/}"
}

if [ "$1" = --url ]; then
  [ "$#" -eq 2 ] || usage
  folder_url "$2"
  printf '/\n'
  exit 0
fi

folder="${1%/}"
shift
for file in "$@"; do
  [ -f "$file" ] || {
    echo "[publish-screenshots] not a file: $file" >&2
    exit 2
  }
done

index_file=$(mktemp)
trap 'rm -f "$index_file"' EXIT

# Builds the commit with a private index, so neither the worktree nor the
# branch's own index moves, then pushes it. Another push between the fetch and
# ours is retried on the new tip: each writer adds files under its own folder,
# so the retry never conflicts.
MAX_ATTEMPTS=4
attempt=1
while :; do
  parent=''
  if git ls-remote --exit-code --heads origin "$orphan_branch" >/dev/null 2>&1; then
    git fetch --quiet origin "refs/heads/$orphan_branch"
    parent=$(git rev-parse FETCH_HEAD)
  fi

  rm -f "$index_file"
  if [ -n "$parent" ]; then
    GIT_INDEX_FILE="$index_file" git read-tree "$parent"
  else
    GIT_INDEX_FILE="$index_file" git read-tree --empty
  fi
  for file in "$@"; do
    blob=$(git hash-object -w -- "$file")
    GIT_INDEX_FILE="$index_file" git update-index --add \
      --cacheinfo "100644,$blob,$folder/$(basename "$file")"
  done
  tree=$(GIT_INDEX_FILE="$index_file" git write-tree)
  commit=$(git commit-tree "$tree" ${parent:+-p "$parent"} \
    -m "docs: screenshots of $feature_branch in $folder")

  if git push --quiet origin "$commit:refs/heads/$orphan_branch"; then
    break
  fi
  if [ "$attempt" -ge "$MAX_ATTEMPTS" ]; then
    echo "[publish-screenshots] push to $orphan_branch failed $MAX_ATTEMPTS times" >&2
    exit 1
  fi
  sleep $((2 ** attempt))
  attempt=$((attempt + 1))
done

for file in "$@"; do
  printf '%s/%s\n' "$(folder_url "$folder")" "$(basename "$file")"
done
