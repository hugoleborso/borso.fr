#!/usr/bin/env bash
# Every directory under apps/ is declared where the workflows and the commit
# gate look for it.
#
# A missing path-filters key is silent in the way that matters: the app never
# gets a preview deploy and no workflow reports an error.
#
# A directory read and two greps, so it costs nothing and belongs on the commit.

set -euo pipefail

# Paths are read from the repository root, so a run from apps/<app> checks the
# same tree instead of passing on an empty one.
cd "$(dirname "${BASH_SOURCE[0]}")/.."

PATH_FILTERS=.github/path-filters.yml
EDGE_FUNCTION=infra/cdk/src/internal/cf-host-routing-function.code.js

missing=0

for app_directory in apps/*/; do
  [ -d "$app_directory" ] || continue
  slug=$(basename "$app_directory")

  if ! grep -qE "^${slug}: 'apps/${slug}/\*\*'\$" "$PATH_FILTERS"; then
    echo "[check-app-registration] $slug has no filter in $PATH_FILTERS." >&2
    echo "    Append: ${slug}: 'apps/${slug}/**'" >&2
    echo "    Without it the app never gets a preview deploy, and nothing reports that." >&2
    missing=$((missing + 1))
  fi

  # The coverage gate, its per-run folder and its suffix list live in one
  # preset. An app that writes its own block drifts from the sibling-test rule
  # and shares one scratch folder between runs. See
  # docs/dantotsus/two-coverage-runs-shared-one-scratch-folder.md.
  if [ -f "${app_directory}vitest.config.ts" ] &&
    ! grep -q 'coverage: coverageGate(' "${app_directory}vitest.config.ts"; then
    echo "[check-app-registration] $slug/vitest.config.ts does not take its coverage from coverageGate." >&2
    echo "    Import it from scripts/vitest-coverage-gate.ts and set coverage: coverageGate()." >&2
    missing=$((missing + 1))
  fi

  # An app that owns migrations must apply them when `pnpm dev` starts. Booting
  # the cluster alone serves an API against an empty schema, where every route
  # answers 500 "relation does not exist"; pragma shipped that way, and
  # banana-rush copied it. See
  # docs/dantotsus/pnpm-dev-served-an-empty-database.md.
  if [ -d "${app_directory}api/src/database/migrations" ]; then
    # One grep on the manifest's `dev:db` line, which oxfmt keeps on a line of
    # its own: a node process per application cost 200 ms of CPU a commit.
    if ! grep -qE '^[[:space:]]*"dev:db":[[:space:]]*"[^"]*(test/dev-database\.setup\.ts|dev-db\.sh)' \
      "${app_directory}package.json"; then
      echo "[check-app-registration] $slug owns migrations but its dev:db does not apply them." >&2
      echo "    Point dev:db at test/dev-database.setup.ts, which runs test/setup-postgres.ts first." >&2
      echo "    Without it, pnpm dev serves an API against an empty schema." >&2
      missing=$((missing + 1))
    fi
  fi

  # Every database client retries the statements and transactions Aurora DSQL
  # aborts on a write conflict or a schema change. A client that hands postgres.js
  # to Drizzle directly answers 500 to every request a deploy migration crosses.
  # See docs/dantotsus/the-read-every-deploy-could-break.md.
  client="${app_directory}api/src/database/client.ts"
  if [ -f "$client" ] && grep -q 'drizzle(' "$client" &&
    grep 'drizzle(' "$client" | grep -vq 'drizzle(.*retryingConflictAbortsOf('; then
    echo "[check-app-registration] $slug's database client hands its connection to Drizzle without retryingConflictAbortsOf." >&2
    echo "    Write drizzle(retryingConflictAbortsOf(client, waitFor), { schema }), importing it from @borso/shared/persistence/database/conflict-abort." >&2
    missing=$((missing + 1))
  fi

  # The README hero's alt text names every app by its page title (PR #400).
  # An app with no site/index.html has no title, and the check skips it.
  title=$(grep -o '<title>[^<]*' "${app_directory}site/index.html" 2>/dev/null | head -1 | sed 's/<title>//') || true
  if [ -n "$title" ] && ! grep -o 'src="docs/assets/readme/hero.jpg" alt="[^"]*"' README.md | grep -qiF "$title"; then
    echo "[check-app-registration] $slug ($title) is not in the README hero image." >&2
    echo "    Add its phone to docs/assets/readme/hero.jpg and its title to the image's alt text." >&2
    missing=$((missing + 1))
  fi

  # A preview answers a deep link only for the apps the edge function lists. See
  # docs/dantotsus/the-app-lists-only-ci-compared.md.
  if grep -q 'new PreviewableApp' "${app_directory}cdk/lib/stack.ts" 2>/dev/null &&
    ! grep -q '"previews": false' "${app_directory}package.json" &&
    ! grep -qE "^  '${slug}',\$" "$EDGE_FUNCTION"; then
    echo "[check-app-registration] $slug is not in SINGLE_PAGE_APPS in $EDGE_FUNCTION." >&2
    echo "    Add it, then refresh the snapshot: pnpm --filter @borso/shared-infra exec vitest run -u" >&2
    missing=$((missing + 1))
  fi

  # S3 bucket names are global, and a NoSuchBucket answer does not prove a name
  # is free, so a new app cannot check that <slug>-prod is available before its
  # first deploy. The apps listed here already own their short bucket name,
  # and renaming it would replace the bucket. See
  # docs/dantotsus/a-bucket-name-someone-else-already-owned.md.
  case "$slug" in
    borso-fr | borsouvertures | last-loop-lepin | pragma | banana-rush) ;;
    *)
      if grep -rlqE '\b(StaticSite|PreviewableApp)\b' "${app_directory}"bin "${app_directory}"cdk 2>/dev/null &&
        ! grep -rqE "bucketNameSuffix: 'account'" "${app_directory}"bin "${app_directory}"cdk 2>/dev/null; then
        echo "[check-app-registration] $slug deploys a prod bucket named $slug-prod, a name S3 may already have given to another account." >&2
        echo "    Pass bucketNameSuffix: 'account' to StaticSite, or frontend.bucketNameSuffix to PreviewableApp." >&2
        missing=$((missing + 1))
      fi
      ;;
  esac
done

# The other direction: a slug declared for an application that no longer exists
# sends a reader looking for a directory that is not there.
while IFS= read -r declared; do
  [ -z "$declared" ] && continue
  # The fan-out keys name no application by design: `infra` is the constructs
  # every app builds on, `deps` the manifests that decide what every app
  # resolves. Both mean "all of them" to the workflows that read this file.
  # `shared` is packages/shared, and means the apps that depend on it.
  case "$declared" in infra | deps | shared) continue ;; esac
  if [ ! -d "apps/$declared" ]; then
    echo "[check-app-registration] $PATH_FILTERS declares '$declared' and apps/$declared does not exist." >&2
    missing=$((missing + 1))
  fi
done < <(grep -oE "^[a-z0-9-]+(?=:)" -P "$PATH_FILTERS" 2>/dev/null || grep -oE "^[a-z0-9-]+:" "$PATH_FILTERS" | tr -d ':')

if [ "$missing" -gt 0 ]; then
  echo "[check-app-registration] $missing registration problem(s)." >&2
  exit 1
fi

echo "[check-app-registration] every app is declared in the workflows and the commit gate"
