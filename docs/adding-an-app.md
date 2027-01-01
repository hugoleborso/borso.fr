# Adding an app

The standalone-openability invariant means each `apps/<slug>/` is self-contained. Adding one is mostly file creation, plus three repo-root touches so workflows and commits know about it.

## Pick a slug

The slug is what shows up in:

- the folder name (`apps/<slug>/`)
- the package name (`@borso-app/<slug>`)
- preview URLs (`https://<slug>-pr-<n>.preview.borso.fr`)
- the prod URL (subdomain of `borso.fr`, or apex)
- per-app DSQL cluster SSM path (`/borso/<slug>/dsql-cluster-{arn,endpoint}`)
- IAM resource patterns (`*-prod-*` and `*-pr-*`)
- the commitlint scope, which `commitlint.config.js` reads from the folders of `apps/`
- the prod S3 bucket (`<slug>-prod`)

It must be lowercase kebab-case starting with a letter, max 32 chars (validated by `validateAppSlug` in `@borso/infra`).

S3 bucket names are global across every AWS account, so `<slug>-prod` may already belong to someone else, and the first prod deploy then fails with `The requested bucket name is not available`. Asking S3 does not settle it: `talos-prod` answered `NoSuchBucket` and its creation still failed. So every new app passes `bucketNameSuffix: 'account'` to `StaticSite` (or `frontend.bucketNameSuffix` to `PreviewableApp`), and its bucket is `<slug>-prod-<account id>`. `scripts/gates/app-registration.gate.ts` fails an app that does not, except the five that already own their short name. Never add the option to an app already in prod: a new bucket name replaces the bucket.

## Per-app files

Inside `apps/<slug>/`:

- **`package.json`** — name `@borso-app/<slug>`, `private: true`, `type: "module"`, `dependencies: { "@borso/infra": "workspace:*" }`, scripts for `dev` / `build` / `lint` / `test` / `test:core` / `synth` / `deploy` / `destroy`. `test:core` is the suite that needs no database, and pre-push and CI run it with `--coverage`.
- **`tsconfig.json`** — copy from an existing app; self-contained, no `extends`.
- **`tsconfig.api.json` and `tsconfig.site.json`** — copy from an existing app. The first checks the API with the functions of Node and writes its types, which the second reads. The second checks the site with the functions of the oldest browser served, and `browser-programs.gate.ts` refuses a `lib`, a `target` or Node types in it. Of the API it knows `@api/app` alone, the type of the router, and `vite.config.ts` has no alias to `api/src`. A service worker has the same in `tsconfig.sw.json`.
- **`lint` script** — `../../scripts/lint-workspace.sh`. It runs the root `.oxlintrc.json` over the app, so the app keeps no lint configuration of its own.
- **`cdk.json`** — `{"app": "tsx bin/app.ts"}`.
- **`bin/app.ts`** — CDK entrypoint. Reads `STAGE` and `PR_NUMBER` env, instantiates the right construct.
- **`site/`, `src/`, `api/`, `db/`, etc.** — whatever the app needs.

## Repo-root updates

When you add a new app, these files outside it must learn its slug. The first
two are gated by `scripts/gates/app-registration.gate.ts`, so forgetting either
fails the commit rather than the deploy:

1. **`.github/path-filters.yml`** — add `<slug>: 'apps/<slug>/**'`. Drives which apps the preview/deploy workflows see as changed.
2. **`SINGLE_PAGE_APPS`** in `infra/cdk/src/internal/cf-host-routing-function.code.js`: add `<slug>` when its stack composes `PreviewableApp`, then refresh the shared snapshot. Lets a preview answer a deep link, after a `shared-deploy`.
3. **`pnpm-workspace.yaml`** — *no change needed for the workspace glob.* A dependency a second workspace already declares does have to move into the catalog there, and `scripts/dependencies/check-dependency-catalog.ts` fails the commit otherwise. See [`docs/standards/13-dependencies.md`](./standards/13-dependencies.md).
4. **`knip.json`** — add a `workspaces` entry naming the app's entry points, or `pnpm exec knip` reports its whole tree as unused.
5. **`apps/<slug>/VOCABULARY.md`** — the application's nouns, if it has a domain of its own, with each term's rules in an `INVARIANTS.md` in the folder it lives in, and a link added to [`docs/VOCABULARY.md`](./VOCABULARY.md). `scripts/gates/vocabulary-paths.gate.ts` gates the folder each term names and the test each rule names. See [`docs/standards/01-naming.md`](./standards/01-naming.md).

The workflows themselves auto-discover the app list from the workspace via `pnpm ls --filter "./apps/*" --json`, so you don't update the `apps=[…]` literal. (See `flows.md` for what the workflows actually do.)

## Acceptance for the new app

Before merging the PR that adds the app:

- [ ] `cd apps/<slug> && pnpm install && pnpm dev` works on a fresh checkout.
- [ ] Opening just `apps/<slug>/` in VS Code resolves all imports (the IDE shouldn't need to see siblings).
- [ ] No imports from sibling apps. (`apps/<slug>` may import from `@borso/infra`; nothing else from `apps/`.)
- [ ] `pnpm --filter @borso-app/<slug> build` succeeds.
- [ ] `pnpm --filter @borso-app/<slug> synth` produces a CFN template referencing the right cert + alias + domain.
- [ ] Preview workflow deploys the PR; the sticky comment URL renders the app.
- [ ] Closing the PR tears down `<slug>-pr-<n>` cleanly (no orphan stack, no orphan S3 prefix).

## When the app needs a database

DB-using apps need a slightly more involved `bin/app.ts` — see [`adding-a-fullstack-app.md`](./adding-a-fullstack-app.md) for the full recipe. The shape: declare a long-lived `<slug>-cluster` stack that owns the DSQL cluster + SSM publication, plus a per-stage stack that consumes `clusterStack.cluster` via cross-stack reference. CDK's `cdk deploy --all` walks them in dep order automatically — first preview deploy of a brand-new app just works regardless of stage. Per-stage schemas (`prod`, `pr_<n>`, `integ_<n>`) live inside the shared per-app cluster; `DROP CASCADE` on stack delete reclaims preview schemas. Prod's schema is never destroyed in normal ops.

Local dev for a database-backed app runs on `scripts/local-postgres.sh`, a Docker-less Postgres per app. Its `dev:db` script applies the migrations through `test/dev-database.setup.ts`, which `scripts/gates/app-registration.gate.ts` checks. See "The local database" in [`adding-a-fullstack-app.md`](./adding-a-fullstack-app.md).
