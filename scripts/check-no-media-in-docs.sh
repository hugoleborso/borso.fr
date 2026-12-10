#!/usr/bin/env bash
# Refuses an image or a recording added under docs/, outside docs/assets/.
#
#   scripts/check-no-media-in-docs.sh            the staged additions
#   scripts/check-no-media-in-docs.sh <base>     every commit in <base>..HEAD
#
# A merge into main is a true merge commit, so a file any branch commit adds
# stays in main's history for good, even when a later commit deletes it. That
# is why the range form reads each commit and not the branch's final diff.
# Screenshots and mockups go to the branch's orphan screenshots branch with
# scripts/pr/publish-screenshots.sh. docs/assets/ holds the few images a
# committed page shows, such as the README's.
set -euo pipefail

MEDIA='\.(png|jpe?g|gif|webp|avif|webm|mp4|mov)$'

if [ "$#" -ge 1 ]; then
  added=$(git log --format= --name-only --diff-filter=A "$1..HEAD")
else
  added=$(git diff --cached --name-only --diff-filter=A)
fi

offending=$(printf '%s\n' "$added" | grep -E '^docs/' | grep -Ei "$MEDIA" |
  grep -v '^docs/assets/' | sort -u || true)

if [ -z "$offending" ]; then
  echo "[check-no-media-in-docs] no image or recording added under docs/"
  exit 0
fi

{
  echo "[check-no-media-in-docs] an image or a recording is added under docs/:"
  printf '%s\n' "$offending" | sed 's/^/  /'
  echo "[check-no-media-in-docs] It would stay in main's history for good, because merges keep every branch commit."
  echo "[check-no-media-in-docs] Unstage it and publish it to the branch's orphan screenshots branch instead:"
  echo "    scripts/pr/publish-screenshots.sh <folder> <file>..."
  echo "[check-no-media-in-docs] A commit that already holds it must leave the branch before the merge."
} >&2
exit 1
