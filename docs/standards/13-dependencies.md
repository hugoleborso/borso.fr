# 13. Dependencies

## Rule

A version is written once, in `pnpm-workspace.yaml`. A workspace that needs a
dependency another workspace already has writes `catalog:` and no version at
all.

```jsonc
// apps/pragma/package.json — do
"dependencies": { "zod": "catalog:zod3", "hono": "catalog:" }

// apps/pragma/package.json — don't
"dependencies": { "zod": "^3.24.0", "hono": "^4.6.0" }
```

## Reason

Every other gate here reads source. Nothing reads a version field, so two
workspaces drifting onto different majors of the same library passes lint, all
four test suites, mutation and coverage. It surfaces much
later, as a type error in whichever file happens to sit across the seam, and
the file it surfaces in is not the file that caused it.

The drift is also the one an agent introduces by default: asked to add a
dependency, it adds the latest, and the workspace next door was pinned six
months ago.

A catalog is worth more than a check that compares the ranges. Comparing ranges
finds a disagreement after it has happened; moving the version out of the
workspace means the second workspace has nothing left to disagree with. That is
the top of this repository's eradication ladder — structural impossibility
rather than detection — and here it costs one line per dependency.

## A new library passes a threshold

Code of our own for a problem a library already solves is the choice that needs
a reason. A library is welcome once it passes every row. The spec page shows
them for each candidate, and the ADR keeps them for the one chosen.

| Row | Passes when | Read with |
| --- | --- | --- |
| Name | It is the exact name the library's own documentation installs | that documentation |
| Version age | The version added was published at least 7 days ago | `npm view <name> time --json` |
| Maintained | Its last release is less than a year old | the same |
| Source | Its repository is public | `npm view <name> repository.url` |
| Licence | It is free, such as MIT, Apache-2.0, BSD or ISC | `npm view <name> license` |
| Install script | Neither it nor what it brings runs one, unless `pnpm.onlyBuiltDependencies` in the root `package.json` lists it | the ignored build scripts `pnpm install` names |
| Vulnerabilities | No known high or critical one, transitive packages included | `pnpm audit --audit-level=high` |
| Downloads | People use it. No minimum is set, so write the weekly count | `https://api.npmjs.org/downloads/point/last-week/<name>` |

A library that fails a row is shown to the operator during the spec, with the
row it fails. After the go an agent adds only one that passes, and never adds a
name to `pnpm.onlyBuiltDependencies` to make it pass.

## Named catalogs are for real disagreements

Two workspaces sometimes need different majors for a reason. `pragma` and
`last-loop-lepin` are on `zod@3` because that is what `drizzle-zod` accepts,
while the repository scripts are on `zod@4`. That is a decision, not drift, and
a named catalog records it as one:

```yaml
catalogs:
  zod3:
    zod: '^3.24.0'
  zod4:
    zod: '^4.4.3'
```

The workspaces then read `catalog:zod3` and `catalog:zod4`. The difference from
two bare ranges is that the reason has a name and a reader can see there are
exactly two answers, rather than discovering a third one next month.

## A version stays in the workspace when only one workspace has it

A dependency nothing else uses is not shared, so nothing can disagree with it,
and hoisting it would put a version in a shared file to serve one reader. The
check only asks for a catalog once a second workspace declares the same name.

## A version is never written into a manifest by regex

Bumping versions means rewriting `"<name>": "<string>"` pairs, and a `scripts`
entry has exactly that shape too. A regex keyed on the package name cannot tell
the two apart, so rewriting the `knip` dependency also rewrites the `knip`
script:

```jsonc
// package.json — what a name-keyed regex does to the scripts block
"scripts": { "knip": "6.33.0" }        // was "knip": "knip"
"devDependencies": { "knip": "6.33.0" } // the entry that was meant
```

Nothing downstream reads a script value, so this passes lint, typecheck, every
suite and the pre-push gate — `pnpm exec knip` resolves the binary and never
opens `scripts`. Edit manifests with a JSON-aware tool, or with `pnpm up`.

## What this does not cover

The catalog governs the ranges this repository writes. It says nothing about
the transitive tree, which `pnpm-lock.yaml` pins and which is reviewed by
reading that lockfile's diff.

## Enforced by

- `script:scripts/dependencies/check-dependency-catalog.ts` fails when two
  workspaces name a version for the same dependency, when a `catalog:` marker
  points at a catalog with no entry for it, when a catalog holds an entry
  no workspace reads, and when a catalog holds two packages that only work at
  the same version, such as `vitest` and `@vitest/coverage-v8`, at different
  versions. Dependabot's grouping did not prevent that split: #115 bumped one
  and not the other.
- `reviewer` checks that a library the diff adds has an ADR that shows each row of
  the threshold, and that hand-written code for a solved problem has an ADR that
  names the libraries read and the need each one fails.
- `script:scripts/gates/package-scripts-are-commands.gate.ts` fails a `scripts`
  entry whose whole value is a bare semver, which is the shape a name-keyed
  regex leaves behind and never something a runner is called.
