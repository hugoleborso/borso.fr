#!/usr/bin/env bash
# An ADR lists its criteria before its options, and the operator named at
# least one of them.
#
# ADR-2026-11-03T1438 was first written with criteria the author chose, in a
# rubric placed after the options. The operator read it and named the two
# that mattered, whether the choice changes the app and how much of it the
# library covers, and neither was there. Criteria written after the options
# justify a choice rather than test it.
#
# This refuses an ADR, from 2026-11-03T1438 on, that has no `## Criteria`
# section before `## Decision`, no `Raised by` column, or no row raised by
# the operator. Older records keep their shape.
#
# See the Criteria section of docs/adr/template.md.
set -euo pipefail

cd "$(dirname "$0")/.."

readonly FIRST_CHECKED_ID=2026-11-03T1438
readonly MINUTE_ID='^([0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{4})-'
failures=0

for record in docs/adr/[0-9]*.md; do
  [[ "$(basename "$record")" =~ $MINUTE_ID ]] || continue
  id="${BASH_REMATCH[1]}"
  [[ "$id" < "$FIRST_CHECKED_ID" ]] && continue
  criteria_line="$(grep -n '^## Criteria$' "$record" | head -1 | cut -d: -f1 || true)"
  decision_line="$(grep -n '^## Decision$' "$record" | head -1 | cut -d: -f1 || true)"
  if [[ -z "$criteria_line" || -z "$decision_line" || "$criteria_line" -gt "$decision_line" ]]; then
    echo "[check-adr-criteria] $record: no ## Criteria section before ## Decision" >&2
    failures=$((failures + 1))
    continue
  fi
  if grep -qE '<!--|\{\{[a-z0-9]' "$record"; then
    echo "[check-adr-criteria] $record: a template comment or a {{placeholder}} is left unfilled" >&2
    failures=$((failures + 1))
  fi
  section="$(sed -n "${criteria_line},${decision_line}p" "$record")"
  if ! grep -q '| Raised by |' <<<"$section"; then
    echo "[check-adr-criteria] $record: the criteria table has no Raised by column" >&2
    failures=$((failures + 1))
  elif ! grep -qE '^\|[^|]+\| operator \|' <<<"$section"; then
    echo "[check-adr-criteria] $record: no criterion was raised by the operator; ask for theirs" >&2
    failures=$((failures + 1))
  fi
done

if [[ "$failures" -gt 0 ]]; then
  echo "[check-adr-criteria] Criteria come before the options, and the operator names at least one." >&2
  echo "[check-adr-criteria] See the Criteria section of docs/adr/template.md." >&2
  exit 1
fi
echo "[check-adr-criteria] every ADR from ${FIRST_CHECKED_ID} lists its criteria first, with the operator's"
