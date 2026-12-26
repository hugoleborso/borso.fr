#!/usr/bin/env bash
# Puts screenshots where a pull request can show them, and never in a commit
# that reaches main.
#
#   scripts/pr/publish-screenshots.sh --url <folder>
#   scripts/pr/publish-screenshots.sh <folder> <file>...
#   scripts/pr/publish-screenshots.sh --pr <number> <pending-folder>
#
# Why it exists. A merge into main is a true merge commit, so every blob a
# feature branch ever committed stays in main's history even once a later
# commit deletes it. Screenshots therefore never enter the branch.
#
# What it gives the caller. Before the pull request exists, a report can cite a
# screenshot on the orphan branch `screenshots/<current branch>`, which shares
# no commit with main and leaves with the branch. Once the pull request has a
# number, a passing run's folder goes to the previews CDN, which expires it,
# and GitHub Actions posts the Screenshots comment that shows the images. When
# that upload is refused, the folder goes to the orphan branch instead. The
# script then prints the one URL the pull request body links, and says what to
# do when a step is refused. A call it cannot read prints its forms. See
# docs/adr/2026-12-08T1126-screenshots-live-on-an-orphan-branch-per-pull-request.md
# and docs/adr/2026-09-21T0819-validation-screenshots-leave-git-for-the-previews-cdn.md.
set -euo pipefail

export AWS_REGION="${AWS_REGION:-eu-west-3}"

header() {
  sed -n '2,/^set -euo pipefail$/{/^set /d;s/^# \{0,1\}//;p;}' "$0"
}

usage() {
  header | sed -n '/^  scripts\//p' >&2
  exit 2
}

if [ "${1:-}" = --help ]; then
  header | sed '/^  scripts\//d' | cat -s
  exit 0
fi

[ "$#" -ge 2 ] || usage

repository=$(git remote get-url origin | sed -E 's#\.git$##; s#^.*[:/]([^/]+/[^/]+)$#\1#')

feature_branch=$(git branch --show-current)
case "$feature_branch" in
  '' | main | screenshots/* | worktree-agent-*)
    echo "[publish-screenshots] run it from the session's feature branch, not '${feature_branch:-a detached HEAD}'" >&2
    exit 2
    ;;
esac
orphan_branch="screenshots/$feature_branch"

# Writes <folder>/index.html, a page showing every image and recording beside
# it. The pull request body links the folder and never a file, because the
# GitHub MCP server breaks a link whose target ends in an image extension.
write_gallery_page() {
  local folder="$1" file name tag
  {
    printf '<!doctype html><meta charset=utf-8><title>%s</title>' "$(basename "$folder")"
    printf '<style>body{margin:0;padding:2rem;background:#111;color:#eee;'
    printf 'font:14px system-ui}figure{margin:0 0 2rem}img,video{max-width:100%%;'
    printf 'border:1px solid #333}figcaption{padding:.5rem 0}</style>'
    while IFS= read -r file; do
      name=${file#"$folder"/}
      case "$name" in
        *.png | *.gif) tag="<img src=\"$name\">" ;;
        *.webm | *.mp4) tag="<video src=\"$name\" controls loop muted></video>" ;;
        *) continue ;;
      esac
      printf '<figure><figcaption>%s</figcaption>%s</figure>' "$name" "$tag"
    done < <(find "$folder" -type f | sort)
  } > "$folder/index.html"
}

# A file keeps the path it has inside its run's folder: screens.ts writes one
# folder per row, and every row's files are named after the sizes. The folder
# is $run_folder when the caller gave one, else the file's pending run.
run_folder=''
published_name() {
  if [ -n "$run_folder" ]; then
    printf '%s' "${1#"$run_folder"/}"
  else
    printf '%s' "$1" | sed -E 's#^(.*/)?\.pending-upload/[^/]+/##; t; s#^.*/##'
  fi
}

index_file=$(mktemp)
trap 'rm -f "$index_file"' EXIT

# Builds the commit with a private index, so neither the worktree nor the
# branch's own index moves, then pushes it. Another push between the fetch and
# ours is retried on the new tip: each writer adds files under its own folder,
# so the retry never conflicts.
publish_to_branch() {
  local target="$1" delay parent file blob tree commit twice
  shift
  twice=$(for file in "$@"; do published_name "$file"; echo; done | sort | uniq -d)
  [ -z "$twice" ] || {
    echo "[publish-screenshots] two files would publish as $twice. Give each its path inside one run's folder." >&2
    exit 2
  }
  for delay in 2 4 8 0; do
    parent=''
    if git ls-remote --exit-code --heads origin "$orphan_branch" >/dev/null 2>&1; then
      git fetch --quiet origin "refs/heads/$orphan_branch"
      parent=$(git rev-parse FETCH_HEAD)
    fi

    rm -f "$index_file"
    GIT_INDEX_FILE="$index_file" git read-tree "${parent:---empty}"
    for file in "$@"; do
      blob=$(git hash-object -w -- "$file")
      GIT_INDEX_FILE="$index_file" git update-index --add \
        --cacheinfo "100644,$blob,$target/$(published_name "$file")"
    done
    tree=$(GIT_INDEX_FILE="$index_file" git write-tree)
    commit=$(git commit-tree "$tree" ${parent:+-p "$parent"} \
      -m "docs: screenshots of $feature_branch in $target")

    git -c push.negotiate=false push --quiet origin "$commit:refs/heads/$orphan_branch" && return
    sleep "$delay"
  done
  echo "[publish-screenshots] every push to $orphan_branch failed" >&2
  exit 1
}

publish_to_cdn() {
  local number="$1" folder="${2%/}" stamp bucket url
  case "$number" in '' | *[!0-9]*) usage ;; esac
  [ -d "$folder" ] || {
    echo "[publish-screenshots] not a folder: $folder" >&2
    exit 2
  }
  stamp=$(basename "$folder")
  url="https://screenshots-pr-$number.preview.borso.fr/$stamp/"
  write_gallery_page "$folder"
  if ! bucket=$(aws ssm get-parameter --name /borso/shared/previews-bucket-name \
    --query Parameter.Value --output text) ||
    ! aws s3 cp "$folder" "s3://$bucket/screenshots/pr-$number/$stamp/" \
      --recursive --only-show-errors; then
    rm "$folder/index.html"
    mapfile -t pending < <(find "$folder" -type f | sort)
    run_folder="$folder"
    publish_to_branch "pr-$number/$stamp" "${pending[@]}"
    echo "[publish-screenshots] the CDN upload was refused, for the reason above, so the files are on $orphan_branch. Link the URL below under Validation, say the upload was denied, and delete $folder once the body reads back." >&2
    printf 'https://github.com/%s/tree/%s/%s\n' "$repository" "$orphan_branch" "pr-$number/$stamp"
    exit 0
  fi
  # The role screenshots.yml assumes trusts main only, so the dispatch names main.
  if gh api "repos/$repository/actions/workflows/screenshots.yml/dispatches" \
    -X POST -f ref=main -f "inputs[pr]=$number" >/dev/null; then
    echo "[publish-screenshots] uploaded, and screenshots.yml will post the Screenshots comment. Name that comment under Validation and link the URL below. Delete $folder once the body reads back." >&2
  else
    echo "[publish-screenshots] uploaded, but the dispatch of screenshots.yml was refused. Say so in one line under Validation: the URL below is the only way in until the next push refreshes the comment." >&2
  fi
  printf '%s\n' "$url"
}

if [ "$1" = --pr ]; then
  [ "$#" -eq 3 ] || usage
  publish_to_cdn "$2" "$3"
  exit 0
fi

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
publish_to_branch "$folder" "$@"

for file in "$@"; do
  printf '%s/%s\n' "$(folder_url "$folder")" "$(published_name "$file")"
done
