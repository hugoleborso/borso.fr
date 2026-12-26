#!/usr/bin/env bash
# Fails when a stylesheet, an HTML page or an SVG carries a comment.
#
# `borso/no-comments` is an ESLint rule, and ESLint lints no `.css` and no
# `.html` in this repository, so the standard in docs/standards/00-principles.md
# reaches every source file except these two kinds. This closes that gap with
# the same question: is the comment machine-read, or is it prose a name should
# have carried?
#
# What stays, because a script parses it and fails without it:
#   /* @third-party-dom <id>: <why no element can carry a class> */ ... 
#   /* @end-third-party-dom */
# read by scripts/check-stylesheet-contents.sh, and a conditional comment,
# which is markup rather than prose.
set -euo pipefail

# Paths are read from the repository root, so a run from apps/<app> checks the
# same tree instead of passing on an empty one.
cd "$(dirname "${BASH_SOURCE[0]}")/.."

failed=0

refuse_comments() {
  local comment="$1" kept="$2" path line
  shift 2
  while IFS= read -r path; do
    [ -f "$path" ] || continue
    while IFS= read -r line; do
      echo "  $path:$line carries a comment" >&2
      failed=1
    done < <(COMMENT="$comment" KEPT="$kept" perl -0777 -ne '
      while (/$ENV{COMMENT}/gs) {
        my $start = $-[0];
        print 1 + substr($_, 0, $start) =~ tr/\n//, "\n" unless $1 =~ /$ENV{KEPT}/;
      }
    ' "$path")
  done < <(git ls-files "$@" | grep -v '^docs/features/' || true)
}

refuse_comments '/\*(.*?)\*/' '@(end-)?third-party-dom' '*.css'
refuse_comments '<!--(.*?)-->' '^\[if ' '*.html' '*.svg'

if [ "$failed" -ne 0 ]; then
  echo >&2
  echo "There are no comments in this code. Replace each one with a clearer name," >&2
  echo "a named custom property, or a document under docs/." >&2
  echo "See docs/standards/00-principles.md." >&2
  exit 1
fi

echo "[check-no-comments-in-styles-and-markup] no stylesheet or page carries a comment"
