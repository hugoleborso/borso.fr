#!/usr/bin/env bash
# Pre-push gate: every <script src> in apps/<app>/site/**/*.html must be
# type="module" so Vite bundles it. Non-module references are passed through
# as-is and 404 in production preview / prod builds.
#
# Eradication for docs/dantotsus/vite-non-module-script-tags-arent-bundled.md.

set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$REPO_ROOT"

# A tag is read whole, because one written over several lines has its src on
# another line than its name.
matches=$(git ls-files 'apps/*/site/*.html' | tr '\n' '\0' | xargs -0 --no-run-if-empty perl -0777 -ne '
  while (/<script\b[^>]*\bsrc=[^>]*>/gi) {
    my ($tag, $start) = ($&, $-[0]);
    next if $tag =~ /type="module"/;
    $tag =~ s/\s+/ /g;
    print "$ARGV:", 1 + (substr($_, 0, $start) =~ tr/\n//), ":$tag\n";
  }')

if [ -n "$matches" ]; then
  printf '\033[31m[non-module-scripts] FAIL\033[0m one or more <script src> tags lack type="module".\n'
  printf 'Vite will not bundle these; production will 404 on the asset.\n\n'
  printf '%s\n' "$matches"
  printf '\nFix: add type="module" to the tag.\n'
  exit 1
fi
