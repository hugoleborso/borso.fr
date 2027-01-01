# ADR-2026-11-29T1315: One generic shared package, admitted by two importing apps

- **Status:** accepted
- **Date:** 2026-11-29
- **Deciders:** hugoleborso
- **Tags:** meta, architecture, persistence

## Context

`CLAUDE.md` said "No cross-app imports", so an app could not reuse code
another app had written. Three fixes made in parallel on base `835914b09`
each copied one module into several apps. The Aurora DSQL conflict retry went
into six API clients. The browser storage adapter and the entry-by-entry
stored value parser went into six sites. The immediate conflict retry
`retryOnConflictAbort` was copied from `skull-king` into `banana-rush`. Each
copy carried the same test. A later fix to one copy would have reached one
app. `docs/dantotsus/the-read-every-deploy-could-break.md` records exactly
that: the fix changed pragma's client and the blueprint, and five other apps
kept the unretried client. The operator decided the architecture on
2026-11-29.

## Criteria

| Criterion | Raised by | Weight | Why it matters | How it is measured |
|---|---|---|---|---|
| Does it change the app for its users | operator | high | A move must not change what a page or an API does | Every app's core suite passes unchanged, and an app redeploys only when its synthesized bundle differs |
| Code shared is code at least two places use | operator | high | A package that collects single-use code becomes a second app nobody owns | A check fails when a module `packages/shared` exports is imported by fewer than two apps |
| A fix lands once | author | high | The defect class above came from copies | `grep -rn "export function retryingConflictAbortsOf\|export const deviceStorage" apps packages` finds one of each, under `packages/shared` |
| A site never bundles server code | author | medium | A site that imports a database helper ships it to every phone | One package export per module, so an import names exactly one file |

## Decision

**One generic package, `@borso/shared` in `packages/shared/`, organised by
subfolder, with an admission gate of two importing apps.** It holds things
that are shared, whatever their layer. `persistence/` is the first subfolder.
Each module is one subpath of the package's `exports`, consumed from its
TypeScript source with no build step, the way `@borso/infra` is.
`scripts/quality/check-shared-package-admission.ts` fails on the commit and in
CI when a module the package exports is imported by fewer than two apps
outside their tests. When a session wants something that lives in another
app, it moves it into the package, and the second import admits it.

## Consequences

- `+` The conflict retry, the storage adapter and the stored value parser
  exist once, with one test each at 100% coverage and mutation.
- `+` `scripts/gates/app-registration.gate.ts` refuses a database client whose
  `drizzle(` call skips `retryingConflictAbortsOf`, so no app ships an
  unretried client again.
- `-` A change under `packages/shared/**` makes every importing app a deploy
  and test candidate. The deploy and preview workflows still deploy only the
  apps whose synthesized output changed.
- `-` An app is no longer openable with nothing but its own folder: it needs
  `packages/shared` beside it, as it already needed `infra/cdk`.
- `-` The gate counts modules, not names. A module two apps import can carry
  one function only one of them calls, such as `tabStorage`, which only talos
  calls. knip still refuses an export nothing calls.
- `~` A new commit scope, `shared`, and a `shared` key in
  `.github/path-filters.yml` that names no app.

## Alternatives considered

### Option A — one generic shared package with subfolders and an admission gate (chosen)

- **Raised by:** operator
- **Summary:** `packages/shared/<subfolder>/<module>` holds code at least two
  apps import, exported one module per subpath, admitted and kept by a gate
  that counts importing apps.
- **Strengths:**
  - A fix lands once and reaches every importer.
  - The gate keeps the package to code that runs in two apps.
- **Costs:**
  - Registration in the workspace, the coverage, mutation, lint and knip
    configs, the path filters and three workflows.
- **Rationale:** it is the only option that removes the copies, and the gate
  turns the operator's admission rule into a refusal.

### Option B — per-app copies held identical by a sameness check (rejected)

- **Raised by:** author
- **Summary:** keep one copy per app, as the three fixes wrote them, and add a
  check that fails when two copies of the same file differ.
- **Strengths:** each app stays openable on its own.
- **Costs:** six copies of each module and of each test, each paying coverage
  and mutation again.
- **Rejection rationale:** it loses on "a fix lands once". A fix still has to
  be written six times; the check only refuses the commit that forgot one.
  No weighting flips it.

### Option C — extend `@borso/infra` (rejected)

- **Raised by:** author
- **Summary:** put the shared modules in `infra/cdk`, which every app already
  depends on.
- **Strengths:** no new workspace.
- **Costs:** a change to the CDK constructs and a change to a browser helper
  would share one package and one fan-out key, so a storage fix would make
  every app a candidate through `infra`.
- **Rejection rationale:** the operator ruled it out in his decision: this
  code is not infrastructure. It also loses on "a site never bundles server
  code" unless the package grew subpath exports it does not have.

## Scores

|  | Option A | Option B | Option C |
|---|---|---|---|
| Does it change the app for its users | ✓ every core suite passes, bundles change only where code moved | ✓ nothing moves | ✓ nothing a user sees |
| Code shared is code at least two places use | ✓ the gate refuses a single-use module | ✗ nothing is shared | ✗ no admission rule |
| A fix lands once | ✓ one module | ✗ six copies | ✓ one module |
| A site never bundles server code | ✓ one subpath per module | ✓ each copy sits in its layer | ✗ one `.` export |

## Implementation pointers

- Spec: none, the operator decided the architecture in the session.
- Plan: none.
- Commit: stamped by `/after-task-kaizen` on merge.
- Files: `packages/shared/package.json`,
  `packages/shared/persistence/database/conflict-abort.core.ts`,
  `packages/shared/persistence/browser/browser-storage.adapter.ts`,
  `packages/shared/persistence/browser/stored-value.core.ts`,
  `scripts/quality/check-shared-package-admission.ts`,
  `scripts/deploy/apps-importing-shared.sh`.
- Related ADRs: none superseded.

## Revisions

### Revision 2026-12-29 — a copied folder now meets the rule

What changed: the rule fired « when a session wants something that lives in another app ». ADR-2026-12-29T1811 adds a check that refuses an added file identical to another application's.
Why: someone who starts an application by copying a folder wants nothing from another one, so Archipel and Mois des darons, created after this record, copied the logging.
Implication for the original decision: still valid

### Revision 2026-12-31: no application calls `drizzle(` any more

What changed: the check on a `drizzle(` call that skips `retryingConflictAbortsOf` is gone. `scripts/gates/one-client-of-dsql.gate.ts` refuses any file that opens a client beside `buildDatabaseReader`.
Why: every application had moved to `buildDatabaseReader`, so the check read a call none of them holds.
Implication for the original decision: still valid
