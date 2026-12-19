#!/usr/bin/env bash
# Start an Architecture Decision Record from the template, stamped with the
# UTC minute it is written.
#
#   scripts/adr.sh new <slug>
#
# It prints the path of the record it wrote, then what the gates will ask of
# it. The template carries the rules no gate holds, as comments beside the
# section each one governs.
#
# The id is the UTC minute, so two branches open at once take different ids
# without reading each other's folder. A sequential number was the highest in
# the folder plus one, and parallel branches took the same one again and
# again. See docs/dantotsus/an-adr-number-goes-to-whoever-writes-it-first.md.
#
# This replaced the `adr` skill, which only Claude Code could load. A script
# is reached by any harness and by a person.
set -euo pipefail

cd "$(dirname "$0")/.."

readonly ADR_DIRECTORY=docs/adr
readonly TEMPLATE="$ADR_DIRECTORY/template.md"
readonly SLUG_PATTERN='^[a-z0-9]+(-[a-z0-9]+)*$'

usage() {
  echo "usage: scripts/adr.sh new <slug>" >&2
  echo "  <slug> is kebab-case and names the decision, not the feature." >&2
  exit 2
}

if [ "${1:-}" = --help ]; then
  sed -n '2,/^set -euo pipefail$/{/^set /d;s/^# \{0,1\}//;p;}' "$0" | sed '/^  scripts\//d' | cat -s
  exit 0
fi

if [ "${1:-}" != 'new' ] || [ "$#" -ne 2 ]; then usage; fi
slug="$2"

if ! [[ "$slug" =~ $SLUG_PATTERN ]]; then
  echo "[adr] '$slug' is not kebab-case: lowercase letters, digits and single hyphens." >&2
  exit 2
fi

same_slug=()
for existing in "$ADR_DIRECTORY"/[0-9]*-"$slug".md; do
  [ -f "$existing" ] && same_slug+=("$existing")
done
if [ "${#same_slug[@]}" -gt 0 ]; then
  echo "[adr] a record already carries the slug '$slug':" >&2
  printf '  %s\n' "${same_slug[@]}" >&2
  echo "[adr] Nothing was written. Add a Revision block to that record if its decision stands." >&2
  echo "[adr] To replace it, pick a slug naming the new decision. The template says how to supersede." >&2
  exit 1
fi

id="$(date -u +%Y-%m-%dT%H%M)"
record="$ADR_DIRECTORY/$id-$slug.md"
sed -e "s/{{id}}/$id/g" -e "s/{{date}}/${id%T*}/g" "$TEMPLATE" >"$record"

echo "$record"
cat <<DEMANDS
[adr] Fill every {{placeholder}} and delete the comments. The gates on a commit that touches $ADR_DIRECTORY/ ask for:
  - the heading id equal to the filename id (scripts/check-adr-numbers-resolve.sh)
  - '## Criteria' before '## Decision', with a 'Raised by' column and one row raised by the operator (scripts/check-adr-criteria.sh)
  - one record per UTC minute. If another branch took $id, rename the file and its heading to the next minute (scripts/check-numbered-sequences.sh)
  - English text (scripts/check-docs-are-english.sh)
DEMANDS
