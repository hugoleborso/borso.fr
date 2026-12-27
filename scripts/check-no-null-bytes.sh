#!/usr/bin/env bash
# Fails when a tracked text file carries a NUL byte.
#
# A NUL inside a string literal is invisible everywhere a human would look. It
# renders as nothing in an editor, `git diff` shows the line as unchanged
# whitespace, ESLint and Prettier both accept it, and TypeScript compiles it,
# because a NUL is a perfectly legal character inside a string. The failure
# arrives much later and somewhere else: `execFileSync` refuses an argument
# containing one, and a separator built from one silently stops matching.
#
# It happened three times in one session while an agent wrote files through a
# tool transport that turned a space into a NUL. Nothing in the repository
# noticed, and the only thing that found it was `cat -A`.
#
# With paths as arguments it reads those files only, which is how pre-commit
# calls it with the staged files; with none it reads every tracked file, which
# is how CI calls it. One perl reads the whole list: a process per file took
# 24 s of the build job.
set -euo pipefail

# Paths are read from the repository root, so a run from apps/<app> checks the
# same tree instead of passing on an empty one.
cd "$(dirname "${BASH_SOURCE[0]}")/.."

list_subjects() {
  if [ "$#" -gt 0 ]; then
    printf '%s\n' "$@"
  else
    git ls-files
  fi
}

carriers=$(list_subjects "$@" |
  { grep -vE '\.(png|jpg|jpeg|gif|ico|webp|avif|pdf|woff|woff2|ttf|otf|gz|zip|mp3|mp4|webm|wasm)$' || true; } |
  while IFS= read -r path; do [ ! -f "$path" ] || printf '%s\0' "$path"; done |
  xargs -0 perl -ne 'if (/\0/) { print "$ARGV\n"; close ARGV }' /dev/null)

if [ -n "$carriers" ]; then
  sed 's/$/ carries a NUL byte/; s/^/  /' <<<"$carriers" >&2
  echo >&2
  echo "A NUL byte is legal in a string and invisible in every editor and diff." >&2
  echo "Find it with: cat -A <file> | grep '\\^@'" >&2
  exit 1
fi

echo "[check-no-null-bytes] no tracked text file carries a NUL byte"
