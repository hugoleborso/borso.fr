#!/usr/bin/env bash
# Scan every drizzle-kit-emitted migration SQL file for DDL forms that
# Aurora DSQL rejects and that AWS's own linter, `@aws/dsql-lint`, passes.
# `scripts/check-migration-sql-dsql-lint.ts` runs that linter first; this
# script holds only what it misses.
#
# History. This script began as the only gate. The exhaustive list of
# supported ALTER TABLE actions is at
#   https://docs.aws.amazon.com/aurora-dsql/latest/userguide/alter-table-syntax-support.html
# and translates to: post-creation, the ONLY column-level action that
# accepts a column option is plain `ADD COLUMN <name> <type>` — no
# NOT NULL, no DEFAULT, no CHECK, no UNIQUE, no PK, no REFERENCES.
# Subsequent ALTER COLUMN to add NOT NULL / DEFAULT / TYPE is equally
# rejected; same for ADD CONSTRAINT (anything other than UNIQUE via an
# existing index) and DROP COLUMN.
#
# The local Postgres under `pnpm dev` accepts every one of these
# silently, which is the canonical trap: the back-e2e suite passes,
# preview deploys fail with "ALTER TABLE ADD COLUMN with constraint
# not supported" or similar. First-hand evidence in PR #23 — three
# successive failed deploys before the migration was rewritten.
#
# WHY A LOCAL SCRIPT AT ALL: library-search table in
# docs/dantotsus/dsql-alter-table-only-add-column.md §Library search.
# Its exit condition was "when AWS ships an official DSQL DDL linter,
# delete this script". AWS shipped `@aws/dsql-lint`, and it now gates
# every migration (docs/adr/2026-12-19T1235-aws-dsql-lint-gates-migrations.md).
# Its 0.2.22 still passes `jsonb`, DROP COLUMN, ALTER COLUMN DROP NOT NULL,
# ALTER COLUMN SET/DROP DEFAULT, partial indexes, inline REFERENCES and two
# DDL statements in one breakpoint chunk, all measured on
# scripts/dsql-migration-corpus/. ADD COLUMN NOT NULL/DEFAULT, ALTER COLUMN
# TYPE and ADD CONSTRAINT moved to AWS's linter and left this script. After
# each `@aws/dsql-lint` upgrade, run the corpus suites and delete every
# check below that AWS's linter now catches; when none is left, delete
# this script.
#
# See docs/dantotsus/dsql-alter-table-only-add-column.md and
# docs/knowledge/dsql-postgres-compat-gaps.md §10.

set -euo pipefail

# Paths are read from the repository root, so a run from apps/<app> checks the
# same tree instead of passing on an empty one. A path given as an argument is
# read from the caller's directory, which pre-commit runs at the root.
caller_dir=$PWD
cd "$(dirname "${BASH_SOURCE[0]}")/.."

violations=()
glob_pattern='apps/*/api/src/database/migrations/*.sql'

# With paths as arguments, every one of them that exists; pre-commit passes the
# staged migrations, deleted ones included, and a planner may pass a stub
# migration from a scratch folder. With none, every migration, which is how CI
# calls it.
list_migrations() {
  if [ "$#" -eq 0 ]; then
    find apps -maxdepth 6 -path "$glob_pattern" -print0 2>/dev/null
    return
  fi
  for candidate in "$@"; do
    case "$candidate" in
      /*) ;;
      *) candidate="$caller_dir/$candidate" ;;
    esac
    [ -f "$candidate" ] && printf '%s\0' "$candidate"
  done
  return 0
}

# Whether one chunk between two `--> statement-breakpoint` markers holds more
# than one DDL statement. The runner splits only on the marker
# (infra/cdk/src/internal/migration-runner/statement-rewrites.utils.ts), so such
# a chunk reaches DSQL as one transaction, which accepts one DDL statement
# (compat-gaps §3).
# Comments and string literals are dropped first, so a `;` inside either does
# not count as the end of a statement.
has_two_ddl_statements_in_one_chunk() {
  sed -e 's/-->[[:space:]]*statement-breakpoint/;@@BREAKPOINT@@;/g' -e 's|--.*$||' "$1" |
    tr '\n' ' ' |
    sed -e "s/'[^']*'//g" |
    awk -v RS=';' '
      /@@BREAKPOINT@@/ { ddl_in_chunk = 0; next }
      toupper($0) ~ /^[[:space:]]*(CREATE|ALTER|DROP|TRUNCATE|COMMENT)[[:space:]]/ {
        ddl_in_chunk++
        if (ddl_in_chunk > 1) found = 1
      }
      END { exit found ? 0 : 1 }
    '
}

while IFS= read -r -d '' file; do
  # Strip SQL comments BEFORE scanning so a comment that mentions
  # `DROP COLUMN` (documenting the trap) doesn't false-positive. The
  # substitution is line-by-line: drops anything from `--` to end-of-line.
  stripped=$(sed -e 's|--.*$||' "$file")

  # jsonb column type — anywhere (CREATE TABLE column list or ADD COLUMN).
  # DSQL has no jsonb backing; CREATE TABLE fails at deploy with
  # "datatype jsonb not supported" (compat-gaps §1). The canonical
  # adaptation is a `text` column with JSON.stringify at insert +
  # JSON.parse + zod-validate at read. Word-boundary match so `text` /
  # `json` column names containing the substring don't false-positive.
  if echo "$stripped" | grep -qE -i '\bjsonb\b'; then
    violations+=("$file: jsonb is not supported by DSQL — use \`text\` and JSON.stringify at insert / JSON.parse + zod-validate at read (compat-gaps §1; reference: apps/last-loop-lepin/api/src/edition/edition.{schema,repository}.ts)")
  fi

  # ALTER COLUMN ... SET NOT NULL / DROP NOT NULL
  if echo "$stripped" | grep -qE -i 'ALTER[[:space:]]+COLUMN[[:space:]]+[^,;]*(SET|DROP)[[:space:]]+NOT[[:space:]]+NULL'; then
    violations+=("$file: ALTER COLUMN ... SET/DROP NOT NULL is rejected by DSQL — column NULL-ability cannot be changed after CREATE TABLE")
  fi

  # ALTER COLUMN ... SET DEFAULT / DROP DEFAULT
  if echo "$stripped" | grep -qE -i 'ALTER[[:space:]]+COLUMN[[:space:]]+[^,;]*(SET|DROP)[[:space:]]+DEFAULT'; then
    violations+=("$file: ALTER COLUMN ... SET/DROP DEFAULT is rejected by DSQL — column default cannot be changed after CREATE TABLE")
  fi

  # DROP COLUMN
  if echo "$stripped" | grep -qE -i 'DROP[[:space:]]+COLUMN'; then
    violations+=("$file: DROP COLUMN is rejected by DSQL — leave the column in place and stop reading it from the app")
  fi

  # CREATE [UNIQUE] INDEX ... WHERE: DSQL builds no partial index (compat-gaps §6).
  if echo "$stripped" | grep -qE -i 'CREATE[[:space:]]+(UNIQUE[[:space:]]+)?INDEX[[:space:]][^;]*\)[[:space:]]*WHERE[[:space:]]'; then
    violations+=("$file: a partial index (CREATE INDEX ... WHERE) is rejected by DSQL — index the whole column and filter in the query")
  fi

  # REFERENCES <table>(<column>), inline in CREATE TABLE or in ADD CONSTRAINT.
  # DSQL keeps no foreign key here (compat-gaps §2); drizzle schemas carry no
  # `.references()`. The whitespace after the keyword keeps a column named
  # "references" from matching.
  if echo "$stripped" | grep -qE -i '\bREFERENCES[[:space:]]+("?[A-Za-z_][A-Za-z0-9_]*"?\.)?"?[A-Za-z_][A-Za-z0-9_]*"?[[:space:]]*\('; then
    violations+=("$file: REFERENCES declares a foreign key, which DSQL migrations here do not carry — drop it and keep the relation as an app-level invariant")
  fi

  if has_two_ddl_statements_in_one_chunk "$file"; then
    violations+=("$file: two DDL statements sit in one chunk between \`--> statement-breakpoint\` markers — the runner sends a chunk as one transaction and DSQL accepts one DDL statement per transaction; put a breakpoint after each statement")
  fi
done < <(list_migrations "$@")

if (( ${#violations[@]} > 0 )); then
  echo "DSQL-incompatible migration patterns detected:" >&2
  for violation in "${violations[@]}"; do
    echo "  - $violation" >&2
  done
  echo "" >&2
  echo "These are the forms @aws/dsql-lint passes; scripts/check-migration-sql-dsql-lint.ts checks the rest." >&2
  echo "See docs/knowledge/dsql-postgres-compat-gaps.md §10 for the full list." >&2
  exit 1
fi
