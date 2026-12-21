---
summary: '`scripts/local-postgres.sh` boots a sandbox-private Postgres when Docker is unreachable; `pnpm run test:e2e` wires `DATABASE_URL`.'
triggers:
  commands:
    - 'scripts/local-postgres\.sh'
    - '\bdocker\b'
    - '\bdockerd\b'
  output:
    - 'failed to connect to the docker API'
    - 'Cannot connect to the Docker daemon'
---

# Local Postgres without Docker

> Pattern for running the back-e2e gate (or `pnpm dev:api`) on a sandbox
> that doesn't ship a Docker daemon — claude.ai/code, headless CI runners,
> any host where `dockerd` isn't reachable.

## Symptom

A Docker-based Postgres (the testcontainers fallback last-loop-lepin used
to carry) throws `failed to connect to the docker API at
unix:///var/run/docker.sock` on hosts that have the `docker` binary
installed but no daemon running. The back-e2e gate then fails before a
single test executes.

`sudo dockerd` may not be available either; on rootless Ubuntu sandboxes
`dockerd` exists at `/usr/bin/dockerd` but `systemctl` is missing.

## Pattern — `scripts/local-postgres.sh`

The repo ships [`scripts/local-postgres.sh`](../../scripts/local-postgres.sh):
a wrapper around the system `postgresql-16` package's `initdb` + `pg_ctl`
that gives any app a sandbox-private cluster with **no Docker dependency**.

```
scripts/local-postgres.sh start <app-slug>
  # → prints postgresql://lastloop@127.0.0.1:<port>/<app>_test
scripts/local-postgres.sh stop  <app-slug>
scripts/local-postgres.sh wipe  <app-slug>
scripts/local-postgres.sh url   <app-slug>
```

Behaviour:

- Per-app **stable port** derived from a `cksum` of the slug → two apps
  never collide, but the same app picks the same port across runs.
- Cluster lives under `/tmp/borso-pg-<app-slug>/`, owned by the system
  `postgres` user (because `initdb` refuses to run as root).
- Trust auth + plain HTTP; safe because the cluster only listens on
  `127.0.0.1`.
- Idempotent: re-running `start` on an already-running cluster is a no-op
  and prints the same URL.

## Wiring a new app

1. **Vitest globalSetup** — require `DATABASE_URL` and refuse to start
   without it. No app boots a container any more: last-loop-lepin's
   testcontainers fallback ran in neither CI nor `test:e2e`, and was
   removed after PR #274.

   ```ts
   // test/setup-postgres.ts
   export async function setup(): Promise<void> {
     const externalUrl = process.env.DATABASE_URL;
     if (externalUrl === undefined || externalUrl.length === 0) {
       throw new Error('back-e2e: DATABASE_URL must be set. Run `pnpm run test:e2e`.');
     }
     await applyMigrations(externalUrl);
   }
   ```

2. **`pnpm run test:e2e`** — boot the cluster + export `DATABASE_URL` in one go:

   ```jsonc
   // apps/<slug>/package.json
   "scripts": {
     "test:e2e": "DATABASE_URL=$(../../scripts/local-postgres.sh start <slug>) vitest run --project back-e2e",
     "db:local:start": "../../scripts/local-postgres.sh start <slug>",
     "db:local:stop":  "../../scripts/local-postgres.sh stop <slug>",
     "db:local:wipe":  "../../scripts/local-postgres.sh wipe <slug>",
     "db:local:url":   "../../scripts/local-postgres.sh url <slug>"
   }
   ```

   To run one file, call `pnpm --filter <app> exec vitest run --project back-e2e <path>`
   with `DATABASE_URL` from `scripts/local-postgres.sh start <app>`, or
   `pnpm --filter <app> run test:e2e <path>`. The whole suite is CI's.

3. **Drizzle migrations** — the same `.sql` files
   (`api/src/database/migrations/`) get applied by `globalSetup`, so
   `drizzle-kit generate` is the only schema-changing tool you ever run.
   Never `drizzle-kit push` against this cluster: tests verify the SQL
   that prod's `DsqlSchema` construct will execute, so push-vs-migrate
   drift would invalidate the gate.

4. **CI** — the `services: postgres: 16` block in `.github/workflows/ci.yml`
   injects `DATABASE_URL`, so CI takes the same path as a sandbox.

## When NOT to use this pattern

- Production. Use Aurora DSQL via the `DsqlSchema` + `DsqlCluster`
  constructs.
- Anything that needs an extension Postgres doesn't ship in the base apt
  package. The script doesn't install `postgresql-contrib`.

## Pre-requisites

- `postgresql-16` from apt (`/usr/lib/postgresql/16/bin/initdb` must exist), or
  `brew install postgresql@16` on macOS, where the script reads Homebrew's keg. The repo's `scripts/install-repo-deps.sh` doesn't install
  this — it's a sandbox-side concern. Add it to your dockerfile / runner
  bootstrap if you need it everywhere.

## Keep the data directory out of `/tmp/claude-0`

On PR #532, `/tmp/claude-0` went back to mode 700 mid-session, and a Postgres
the session had started as the `postgres` user under it lost its data
directory (observed by the main session). The script's own data directory,
`/tmp/borso-pg-<app>` (`scripts/local-postgres.sh`), sits outside it.
