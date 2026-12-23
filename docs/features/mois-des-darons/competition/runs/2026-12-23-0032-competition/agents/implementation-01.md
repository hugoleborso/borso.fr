---
status: done
summary: The empty app, its stack for production and previews, and its registration are in place, with the build, lint, types and 120 tests green.
artifacts:
  - apps/mois-des-darons/
  - docs/operator-backlog/mois-des-darons-first-admin.md
  - knip.json
  - pnpm-lock.yaml
---

## For the site slices, before slice 11 starts

`scripts/hooks/checks/mockup-before-new-screen.core.ts` refuses every Bash, Write and Edit once the branch adds a `site/src/routes/*Page.tsx` and its spec links no mockup. The spec links none. Read in the hook, not triggered here. Slice 1 adds no screen, so `main.tsx` shows only the app name.

## For the next slices

- The refusal codes are in `api/src/helpers/errors/competition-refusal.types.ts`. Add a code there, never a second error type.
- The photo bucket is in `PHOTOS_BUCKET`. The browser may only `PUT` to it, from the site of the same stage.
- The site origin is read from `OAUTH_CONSENT_ORIGIN` by `api/src/helpers/http/site-origin.environment.ts`.
- `api/src/database/schema.ts` exports nothing yet. Slice 3 adds the tables, the first migration and `migrations.applied.test.ts`. `truncateAllTables` needs at least one table.
- `package.json` holds only what slice 1 reads, because `knip` refuses an unused dependency. `tailwindcss`, the fonts and the query and form packages come with the slice that imports them.
- `DatabaseExecutor` was left out of `database/client.ts` for the same reason.

## Choices, for the pull request

- The photo bucket name ends with the account id, as the site bucket does, because S3 names are global.
- `migrations.audit.test.ts` compares the SQL files with the journal, since the first migration is planned in slice 3 and the copied form needs one file.
- The site builds for the browser floor of `@borso/shared`, as pragma does.
- The README said every visible string exists in English and French. It now says each locale the app declares.

## Checks

Core tests 106 of 106 with 100% coverage on the gated files, back-end tests 14 of 14 on Postgres. `cdk synth` passes for prod and a preview. The local site and `/api/health` answered through `scripts/dev-server.sh`, and the page is 375 px wide in a 375 px viewport. Nothing was deployed.
