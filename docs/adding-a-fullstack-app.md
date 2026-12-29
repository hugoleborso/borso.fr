# Adding a full-stack previewable app

**Take the shape of `apps/pragma/`, and import what it has in common with
yours.** It is the reference, it is deployed, and every claim below was read out
of it rather than remembered. A file identical to one of another application is
refused at the commit, so for each file you would copy:

1. If `packages/shared/` exports it, import it. `packages/shared/package.json`
   lists what it exports.
2. If it says nothing of the application, move it to `packages/shared/`, then
   import it from both. What does belong to one application, such as its name,
   becomes an argument.
3. Otherwise write yours, from its blueprint (`scripts/blueprint.sh show <layer>`).

`node --import ./scripts/typescript-resolve.mjs scripts/quality/check-repeated-modules.ts --list`
prints the files applications still hold in several copies.

What this page holds is the part reading an application cannot give you, which is the list of places
outside the application that have to learn its name.

## The shape

```
apps/<slug>/
├── site/            Vite + React. Source under site/src/, index.html at site/.
├── api/             Hono on Lambda. One folder per bounded context under api/src/.
├── cdk/             The stack, composing the constructs from @borso/infra.
├── domain/          Optional. Only rules BOTH site/ and api/ read. See ADR-2026-08-13T0026.
├── test/            Back-end end-to-end, against a real Postgres.
├── VOCABULARY.md    The application's nouns; their rules sit in INVARIANTS.md beside the code. See docs/standards/01-naming.md.
├── vitest.config.ts Two projects, `core` and `back-e2e`. See below.
└── package.json
```

`api/src/` is vertical slices, never horizontal folders. Each bounded context is
one folder holding `<domain>.controller.ts`, `.service.ts`, `.repository.ts`,
`.schema.ts`, and optionally `.core.ts` and `.types.ts`. See
[`docs/standards/04-backend-architecture.md`](./standards/04-backend-architecture.md).

## The two vitest projects

A full-stack application has two kinds of test and they cannot share a runner
configuration. `core` is pure and parallel. `back-e2e` reads one Postgres, and
most applications run it on a single worker over one database. Pragma gives each
worker a database of its own, through `test/setup-worker-databases.ts` and
`test/worker-database.setup.ts`, two short files that pass the application's name to
`@borso/shared/persistence/database/local-schema`. Write yours the same way.

Start from `apps/pragma/vitest.config.ts`. Three things in it are load-bearing
and each cost a debugging session to learn:

- The projects carry an explicit `sequence.groupOrder`, because vitest refuses
  to schedule two projects that disagree on `maxWorkers` inside one group and
  aborts the run before a test executes.
- `back-e2e` excludes `*.core.test.ts`, `*.utils.test.ts`, `*.adapter.test.ts`
  and `*.schema.test.ts`. Without those four lines the pure tests run a second
  time behind Postgres. `last-loop-lepin` was missing two of them and ran 15
  files twice.
- Coverage sits above the projects, not inside one, because a run has a single
  coverage configuration shared by all of them. It is `coverageGate()` from
  `scripts/vitest-coverage-gate.ts`, and `scripts/gates/app-registration.gate.ts`
  refuses a config that writes its own block.

## The local database

`scripts/local-postgres.sh` boots a Docker-less, sandbox-private cluster per
application, so `pnpm test` works where Docker is not reachable. It takes the
application slug and nothing else:

```jsonc
"dev:db":        "../../scripts/local-postgres.sh start <slug>",
"db:local:stop": "../../scripts/local-postgres.sh stop <slug>",
"test":          "DATABASE_URL=$(../../scripts/local-postgres.sh start <slug>) vitest run --project back-e2e"
```

See [`docs/knowledge/local-postgres-without-docker.md`](./knowledge/local-postgres-without-docker.md).

## Two stacks, and why `destroy` is scoped

A database-backed application synthesizes **two** stacks: `<slug>-cluster`,
long-lived and owning the DSQL cluster across every stage, and `<slug>-pr-<n>`
or `<slug>-prod`, disposable and owning everything else. CDK walks them in
dependency order, so a first preview deploy needs no manual ordering.

`DsqlClusterStack` turns on CloudFormation termination protection, so no
command can delete the cluster stack. Scope the `destroy` script to the
per-stage stack anyway, because `cdk destroy --all` would fail on the cluster
and turn every pull request teardown red:

```
cdk destroy "<slug>-pr-${PR_NUMBER}" --force
```

Retiring an application is the one time the cluster stack goes. Turn the
protection off by hand first, with
`aws cloudformation update-termination-protection --no-enable-termination-protection --stack-name <slug>-cluster`.

See [`docs/dantotsus/cdk-destroy-all-wipes-the-shared-cluster-stack.md`](./dantotsus/cdk-destroy-all-wipes-the-shared-cluster-stack.md).

## What has to learn the application's name

The third column says what is gated.

| Where | What | Gated by |
| --- | --- | --- |
| `.github/path-filters.yml` | `<slug>: 'apps/<slug>/**'` | `scripts/gates/app-registration.gate.ts` |
| `infra/cdk/src/internal/cf-host-routing-function.code.js` | `<slug>` in `SINGLE_PAGE_APPS`, then the shared snapshot | `scripts/gates/app-registration.gate.ts` |
| `README.md` | the app's title in the hero's alt text, and its phone in the image | `scripts/gates/app-registration.gate.ts`, for the text only |
| `.github/workflows/deploy.yml` and `preview.yml` | the `<APP>_SENTRY_DSN` line | nothing |
| `api/src/helpers/observability/wide-event.setup.ts` and `site/src/observability/` | the name the logging and the error reporting receive | `scripts/gates/app-registration.gate.ts` |
| `knip.json` | a `workspaces` entry naming the entry points | `pnpm exec knip` |
| `apps/<slug>/VOCABULARY.md` | the application's nouns, linked from `docs/VOCABULARY.md` | `scripts/gates/vocabulary-paths.gate.ts` |
| `apps/<slug>/**/INVARIANTS.md` | the rules a term holds and the tests that hold them, in the folder the term lives in | `scripts/gates/vocabulary-paths.gate.ts` |
| `scripts/gates/pure-modules-have-callers.gate.ts` | an allowlist line, only for a pure module whose one caller really is its test | that script |
| `docs/features/<slug>/` | where the feature conversations go | nothing |

The deploy workflows discover applications from the workspace with
`pnpm ls -r --filter "./apps/*" --json`, so no matrix needs editing.

## What you do not have to do

- Wire IAM for the Lambda to reach DSQL. `PreviewableApp` does it.
- Manage the cluster lifecycle. Prod owns it and it is deletion-protected;
  preview and integ create and drop only their own schema.
- Bundle `postgres` into a Lambda layer. esbuild inlines it.

## Before merging

- `cd apps/<slug> && pnpm install && pnpm dev` works on a fresh checkout.
- Nothing imports a sibling application. Shared code comes from `@borso/shared`
  and `@borso/infra`, and no added file repeats another application's
  (`scripts/quality/check-repeated-modules.ts`).
- `pnpm --filter @borso-app/<slug> run synth` produces both stacks.
- The preview URL renders, and closing the pull request tears down the
  per-stage stack while the cluster stack survives.

## See also

- [`adding-an-app.md`](./adding-an-app.md) — the front-end-only subset.
- [`architecture.md`](./architecture.md) — what each construct produces, and
  why DSQL rather than RDS.
- [`flows.md`](./flows.md) — the preview and prod deploy flows.
