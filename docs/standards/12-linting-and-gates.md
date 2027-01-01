# 12. Lint and gates

## Rule

oxlint is the only linter in this repository, oxfmt is the only formatter,
and every rule in the standards has an enforcement here or an explicit note
saying a reviewer checks it instead.

## Reason

A rule with no gate is advice, and advice erodes. The standards in this folder
therefore end with an "enforced by" section, and the present document is where
the enforcement lives.

ESLint replaced Biome because the custom rules the standards need go beyond
what Biome's plugin system can express. Biome plugins are GritQL patterns,
which match syntax and cannot follow a scope chain or read a type, so a rule
like "this function is pure" cannot be written as one. ESLint rules are
JavaScript with access to the scope manager and, through
`@typescript-eslint`, to the type checker.

oxlint then replaced ESLint, and oxfmt replaced Prettier, because ESLint could
not meet the [runtime budgets](./14-tool-runtime-budgets.md): one changed pragma
file took 21 s on the commit. oxlint runs the same custom rules unchanged, as a
JavaScript plugin, and the type-aware rules through tsgolint
([ADR-2026-10-27T2320](../adr/2026-10-27T2320-oxlint-and-oxfmt-replace-eslint-and-prettier.md)).

## Layout

The configuration is one file at the repository root.

```
.oxlintrc.json                the shared configuration
.oxfmtrc.json                 the formatter's settings and ignore list
lint-rules/                 the custom rules, one file each
  index.js                    the plugin object
  <rule-name>.js
  <rule-name>.test.js         a RuleTester suite per rule
  js-plugins/                 upstream ESLint rules oxlint runs as plugins
```

There is no per-application lint configuration. The root file reaches every
workspace, each application's `lint` script runs oxlint from the root against
its own folder, and an application-specific exception is an `overrides` entry
in the root file, such as Talos's list of further French words. One file is the
point: a rule cannot be quietly relaxed in a corner.

Every custom rule ships with a `RuleTester` suite, because a lint rule that
misfires costs more than the rule saves. The suites run on oxlint's
`RuleTester`, from `oxlint/plugins-dev`, which parses with the same parser the
rules meet in the linter. It does not apply disable comments, so the cases
that check a disable comment silences a rule live in
`lint-rules/disable-directives.test.js`, which runs the real oxlint over
planted files. ESLint is still installed for the `eslint-js` alias below and
as the peer of the upstream plugins.

## What the shared configuration turns on

The configuration lists, one by one, the rules ESLint's configuration turned
on: `@eslint/js` recommended, `typescript-eslint` strict and stylistic with
type checking, the React hooks rules, the React refresh rule, cycle and
duplicate-import detection, the unicorn rules named below, the Vitest rules on
test files, and the jsx-a11y rules on the front ends. oxlint runs most of them
natively, under its own plugin names: `typescript/` for `@typescript-eslint/`,
`react/` for `react-hooks/`, `import/` for `import-x/`.

It then adds the `borso` plugin, which holds every custom rule the standards
name, and four aliases for upstream ESLint rules that run as JavaScript plugins
because oxlint has no rule of its own or has one that disagreed with the ESLint
plugin on this repository's code:

| Alias | Rules | Why not native |
|-------|-------|----------------|
| `unicorn-js` | `consistent-boolean-name`, `prefer-early-return`, `no-top-level-assignment-in-function`, `consistent-function-scoping` | the first three do not exist in oxlint; its `consistent-function-scoping` reported 14 functions ESLint's did not |
| `jsx-a11y-js` | `autocomplete-valid`, `no-autofocus` | oxlint's refused `autoComplete="nickname"`, a valid token, and did not report an `autoFocus` inside a dialog |
| `react-hooks-js` | `purity`, `config`, `gating` | oxlint's `purity` reported 9 `new Date()` calls ESLint's did not; the other two do not exist |
| `eslint-js` | `no-octal`, `no-dupe-args` | oxlint relies on strict mode, and a CloudFront Function file is not in strict mode |

`@eslint-community/eslint-comments` keeps its name and runs through
`lint-rules/js-plugins/eslint-comments.js`, which moves a report placed at
column -1, ESLint's convention for a whole line, to column 0: oxlint reads -1
as the end of the previous line.

`unicorn/no-array-push-push` was dropped rather than moved: unicorn 73
deprecated it, and a deprecated unicorn rule reports nothing.

The type-aware rules run when oxlint is given `--type-aware`, which hands them
to tsgolint. It builds each tsconfig's program with the TypeScript 7 compiler.
There is no cache: the whole repository takes under a minute.

## The custom rules

| Rule                                                   | Standard                                                   |
| ------------------------------------------------------ | ---------------------------------------------------------- |
| `borso/conditions-live-in-pure-functions`              | [02](./02-purity-and-core-files.md)                        |
| `borso/pure-functions-live-in-core-files`              | [02](./02-purity-and-core-files.md)                        |
| `borso/no-impure-calls-in-core-files`                  | [02](./02-purity-and-core-files.md)                        |
| `borso/no-comments`                                    | [00](./00-principles.md)                                   |
| `borso/no-type-assertion-except-unknown`               | [03](./03-typing.md)                                       |
| `borso/no-controller-imports-outside-service`          | [04](./04-backend-architecture.md)                         |
| `borso/no-array-methods-in-controllers`                | [04](./04-backend-architecture.md)                         |
| `borso/no-own-failure-on-caller-values`                | [04](./04-backend-architecture.md)                         |
| `borso/request-schema-in-schema-file`                  | [04](./04-backend-architecture.md)                         |
| `borso/api-slice-adds-wide-event-fields`               | [04](./04-backend-architecture.md)                         |
| `borso/entrypoint-runs-in-wide-event`                  | [04](./04-backend-architecture.md)                         |
| `borso/outside-call-is-measured     `                  | [04](./04-backend-architecture.md)                         |
| `borso/no-database-client-outside-repository`          | [04](./04-backend-architecture.md), [11](./11-database.md) |
| `borso/atomic-design-composition`                      | [05](./05-frontend-architecture.md)                        |
| `borso/atomic-design-import-direction`                 | [05](./05-frontend-architecture.md)                        |
| `borso/no-query-hooks-outside-organisms`               | [05](./05-frontend-architecture.md)                        |
| `borso/no-direct-api-fetch-in-site`                    | [06](./06-data-fetching.md)                                |
| `borso/no-direct-query-cache-write`                    | [06](./06-data-fetching.md)                                |
| `borso/no-api-anchor-in-site`                          | [06](./06-data-fetching.md)                                |
| `borso/no-vendor-sdk-outside-adapter`                  | [06](./06-data-fetching.md)                                |
| `borso/no-browser-storage-outside-adapter`             | a dantotsu, [06](./06-data-fetching.md)                    |
| `borso/no-adapter-import-in-pure-module`               | [02](./02-purity-and-core-files.md)                        |
| `borso/no-api-import-in-site`                          | a dantotsu, [02](./02-purity-and-core-files.md)            |
| `borso/no-api-declaration-repeated-in-site`            | a dantotsu, [02](./02-purity-and-core-files.md)            |
| `borso/no-outbound-call-outside-adapter`               | [06](./06-data-fetching.md), ADR-2026-08-15T0234                      |
| `borso/test-file-has-sibling-source`                   | [10](./10-testing.md)                                      |
| `borso/no-cross-slice-repository-imports`              | [04](./04-backend-architecture.md)                         |
| `borso/no-raw-sql-outside-migrations`                  | [11](./11-database.md)                                     |
| `borso/no-client-supplied-address-header`              | a dantotsu, [04](./04-backend-architecture.md)             |
| `borso/no-server-state-in-use-state`                   | [06](./06-data-fetching.md)                                |
| `borso/no-refetch-of-optimistically-written-query`      | [06](./06-data-fetching.md)                                |
| `borso/no-request-fan-out-in-site`                     | a dantotsu, [06](./06-data-fetching.md)                    |
| `borso/no-flat-components-folder`                      | [05](./05-frontend-architecture.md)                        |
| `borso/no-dynamic-translation-keys`                    | [09](./09-i18n.md)                                         |
| `borso/no-string-concatenated-class-names`             | [08](./08-styling.md)                                      |
| `borso/no-use-effect`                                  | [07](./07-state-and-effects.md)                            |
| `borso/no-inline-subscribe-in-use-sync-external-store` | [07](./07-state-and-effects.md)                            |
| `borso/no-state-set-from-timer`                        | a dantotsu, [07](./07-state-and-effects.md)                |
| `borso/no-inline-ref-callback`                         | a dantotsu, [07](./07-state-and-effects.md)                |
| `borso/no-component-css-imports`                       | [08](./08-styling.md)                                      |
| `borso/no-literal-jsx-text`                            | [09](./09-i18n.md)                                         |
| `borso/no-abbreviated-identifier`                      | [01](./01-naming.md)                                       |
| `borso/function-names-are-verb-phrases`                | [01](./01-naming.md)                                       |
| `borso/verb-promises-match-return-type`                | [01](./01-naming.md)                                       |
| `borso/no-french-identifiers`                          | [01](./01-naming.md)                                       |
| `borso/no-step-named-value`                            | [01](./01-naming.md)                                       |
| `borso/no-discarded-await-before-navigation`           | a dantotsu, [06](./06-data-fetching.md)                    |
| `borso/no-bare-row-lookup`                             | [06](./06-data-fetching.md)                                |
| `borso/no-default-on-unread-data`                      | [06](./06-data-fetching.md)                                |
| `borso/no-circle-in-non-uniform-svg`                   | a dantotsu, kept from the Biome plugins                    |
| `borso/no-flex-one-in-auto-height-dialog`              | a dantotsu, [08](./08-styling.md)                          |
| `borso/no-scroll-container-on-main`                    | a dantotsu, [08](./08-styling.md)                          |
| `borso/no-one-sided-stripe`                            | [08](./08-styling.md)                                      |
| `borso/fixed-is-pinned`            | a dantotsu, [08](./08-styling.md)                          |
| `borso/no-visual-viewport-in-layout`                   | a dantotsu, [08](./08-styling.md)                          |
| `borso/submit-names-what-it-refuses`                   | a dantotsu, [06](./06-data-fetching.md)                    |
| `borso/no-vertical-scroll-container`                   | [05](./05-frontend-architecture.md), [08](./08-styling.md) |

Six of the rules above came across from the Biome grit plugins, which are
`no-type-assertion-except-unknown`, `no-controller-imports-outside-service`,
`no-direct-api-fetch-in-site`, `no-api-anchor-in-site`,
`no-inline-subscribe-in-use-sync-external-store`, and
`no-circle-in-non-uniform-svg`. Two of the six read the file name now, where
the grit versions had to infer the file's role from its import paths, so they
misfire less.

## Why the configuration is shaped the way it is

The shape of the configuration is the result of measurements, not taste. The
numbers below are why a block is scoped, off, or written as an explicit list,
and each is the kind of thing a reader would otherwise re-derive by turning a
rule on and drowning.

### Unicorn is an explicit list, never the recommended set

Unicorn ships around a hundred rules in its recommended set, and most are style
choices with no standard behind them. Enabling the set wholesale produced
**2334 findings** here, the large majority of them renames that fight this
repository's own conventions — `Props` to `Properties`, `utils` to `utilities`.

So the enabled rules are listed one by one. Each either enforces a rule from
`docs/standards/`, or it catches a defect class rather than a preference.
**Adding a rule to that block means writing down which of the two it is.**

### Rules that are off, and what turning them on would have cost

- **`@typescript-eslint/require-array-sort-compare`** defaults to
  `ignoreStringArrays: true`. Every finding the rule produced here was a
  `string[]` where lexicographic order is the intended one, and adding
  `localeCompare` to satisfy it **would have changed migration file ordering**,
  because that collation gives `-` and `_` variable weight. The setting keeps
  the defect that matters: a bare `.sort()` on `number[]`.
- **`no-magic-numbers` is off in tests.** A test names its value in the `it`
  title and in the expectation beside it, so hoisting `42` to a constant moves
  the number away from the assertion that gives it meaning. There are around
  **fifteen hundred** such values across the repository.
- **`@typescript-eslint/require-await` is off in tests.** `await act(async () =>
  …)` takes React's asynchronous path only when the callback returns a promise,
  a `fetch` stub has to return one, and a Lambda handler fixture is async by its
  signature.
- **`no-param-reassign`** carries
  `ignorePropertyModificationsForRegex: ['Element$', 'Node$']`. A DOM node handed
  to a `querySelectorAll(...).forEach` callback has no caller to surprise, and
  writing `element.style.transform` is the whole of a canvas animation.

### Two file sets that need their own block

- **`**/*.code.js`** is CloudFront Function source. `no-unused-vars` runs there
  with `varsIgnorePattern: '^handler$'`, because `handler` looks unused —
  nothing in this repository calls it. The CloudFront Functions runtime does, by
  that exact name, and there is no import to make the reference visible. The
  same files stay on **ES5 syntax on purpose**, for the same runtime.
- **CDK entry points under `bin/`** are compiled by `tsconfig.cdk.json`, which
  the type-aware rules do not find, since they only ever look for the nearest
  `tsconfig.json`. They are linted without type information rather than not at
  all. banana-rush's service worker is the opposite case: its tsconfig.json
  excludes it, so it names its library itself with
  `/// <reference lib="webworker" />`.
- **Fifteen files in import cycles.** `import/no-cycle` resolves `.ts`
  imports, which ESLint's `import-x/no-cycle` never did, and it found 26 cycles
  through 15 files that had never been reported. Those files are listed in the
  last override with the rule off, so a new cycle anywhere else fails. The list
  only shrinks.

### A rule meant for one application

Some rules belong to one application's own decisions, not to the repository.
Pragma's design system ([ADR-2026-10-27T1115](../adr/2026-10-27T1115-pragma-design-system-is-notebook-with-grafts.md))
forbids arbitrary Tailwind values and raw `<button>` and `<dialog>` elements;
the other applications made no such decision and hold dozens of each. Those
rules are enabled for `apps/pragma/site` only.

A citation of such a rule names its reach in brackets after the target:
`` `oxlint:borso/no-raw-interactive-element (pragma/site)` ``, several scopes
separated by commas. A reader then knows the rule is off elsewhere on purpose,
and that a site the bracket names must keep it on.

### What the custom rules learned by being wrong first

Three rules report far less than their first version did, and the gap is the
point:

- **`borso/conditions-live-in-pure-functions`** used to report every syntactic
  branch, which produced roughly **nine hundred** findings, almost none of which
  named a decision.
- **`borso/pure-functions-live-in-core-files`** read the function's own body for
  a handful of markers, and so called roughly **a third** of what it reported
  pure when it was not.
- **`borso/no-query-hooks-outside-organisms`** matches `use…` bindings imported
  from `lib/queries/`, not a list of hook names: reading only the four known
  names **missed every violation this repository actually had**.

Two smaller determinations worth not re-deriving: `borso/no-components-outside-buckets`
treats the `Page` suffix as the discriminator for a route's own page because
**sixteen of the eighteen** router-rendered files carry it across all three
applications with a `routes/` folder (the two that do not are reported); and the
claim prefixes `borso/decisions` enforces are unicorn's
`consistent-boolean-name` set plus one addition, `show`.

`node:path` and `node:url` are deliberately absent from the impure module list:
they compute strings from strings.

## Exceptions live next to the line, never in a list

An exception to a rule is a claim about one line of code. It is written on that
line, in a comment, with the reason:

```ts
// eslint-disable-next-line borso/no-use-effect -- synchronises React with the ogl WebGL renderer, which owns its own canvas, resize listener and animation frame lifecycle
useEffect(() => { … });
```

oxlint reads `eslint-disable` comments as its own. Three settings make the
shape hold, and all three are in `.oxlintrc.json`:

| Setting | What it rejects |
|---------|-----------------|
| `@eslint-community/eslint-comments/require-description` | a disable with no `-- <reason>` |
| `options.reportUnusedDisableDirectives` | a disable that no longer suppresses anything |
| `unicorn/no-abusive-eslint-disable` | a blanket `/* eslint-disable */` for a file, or a disable naming no rule |

The second one is the important one. When the underlying violation is fixed, the
comment becomes an error, so the excuse cannot outlive the problem. Nothing has
to be swept. The third is oxlint's own rule: `no-unlimited-disable`, run as a
JavaScript plugin, is silenced by the very blanket disable it reports, because
oxlint applies the directive to the plugin's report too. The second runs
wherever every rule runs: on the commit, on push and in CI. The commit first
splits its rules into two halves run side by side, and each half reads a
directive for the other half's rules as unused. Where both halves do,
`scripts/lint-staged-files.sh` asks the plain oxlint.

A directive names the rule the way oxlint reports it. The ESLint names of rules
oxlint implements, such as `@typescript-eslint/no-floating-promises`, still
work, but a rule run through an alias needs the alias:
`jsx-a11y-js/no-autofocus`.

### What a reason has to be

A claim a reviewer can check, about this line. Write what is true about the
code.

```ts
// Good.
// eslint-disable-next-line typescript/no-deprecated -- drizzle's callback form of pgTable cannot express a composite primary key, which DSQL requires here

// Bad. None of these is checkable.
// eslint-disable-next-line some/rule -- pre-existing
// eslint-disable-next-line some/rule -- will fix later
// eslint-disable-next-line some/rule -- this is fine
```

If the honest reason is that the fix is out of scope, say so and say what the
fix is: `-- splitting this controller needs the media domain extracted first,
which is a separate change`.

### Reach for a disable third, not first

1. **Fix the code.** This is the outcome for most findings.
2. **Scope the rule in `.oxlintrc.json`** if its stated reason does not hold
   for a whole class of file, with a comment saying why. `no-dynamic-delete`
   fires only on `delete process.env[NAME]` in tests, and `process.env` is not
   ours to redesign, so it is off for test files rather than disabled at
   fourteen call sites.
3. **Then a disable comment.** One line, one reason.

A disable that repeats itself across many files is a scoping decision wearing a
disguise. Move it to the config.

### What this replaced

Until this branch, the repository carried `eslint-suppressions.json`, a
path-keyed file holding every violation that existed when a rule was turned on.
It let a rule ship at `error` on the day it was written, which was the point,
and 1,631 entries went in on day one.

It was removed because it carried no reasons. An entry could be deliberate or it
could be debt and the file could not tell you which, so nobody read it and it
went stale in silence. The counts also flattered the code: two thirds of the
final inventory turned out to be a rule misfiring rather than a defect, and the
file made that indistinguishable from real debt.

The blueprint for the replacement shape is annotated at
`apps/borso-fr/site/components/organisms/Galaxy.tsx`.

## The gates, in the order they run

The pre-commit hook runs oxfmt and oxlint on the staged files, type-checks the
tooling with TypeScript 7, runs the blueprint index, convention drift and
dantotsu front-matter checks, and each of the checks below, each when the
commit touches something it reads.
[14. Tool runtime budgets](./14-tool-runtime-budgets.md) gives the budgets, the
scope each check declares, and where each check's whole-tree run lives.

The commit's oxlint pass runs every rule, the type-aware ones included, in two
steps. tsgolint builds the program of the `tsconfig.json` nearest each file, so
`scripts/lint-staged-files.sh` first lints from a temporary tree in which each
touched workspace's `tsconfig.json` extends the real one and lists only the
staged files and those that change the types of others without being imported: a
declaration file, and a source that declares a global or widens a module. When
that finds something, the plain oxlint, with the whole workspace's program,
looks again and gives the answer, so the commit never refuses what CI accepts.
A staged file the real `tsconfig.json` does not include, such as a CDK stack, is
not listed, and tsgolint lints it in an inferred program, as the whole-tree run
does. The first step does not see a type that only a dependency widens, through
a source no staged file imports. The pre-push hook and CI do.

`.oxlintrc.json` sets `denyWarnings`. `react/only-export-components` ships at
`warn`, and a linter exits 0 on a warning, so without it that rule would print
into a log nobody reads and stop nothing, which makes it advice again.

The pre-commit hook also runs these checks, each guarding a class no linter sees
because the evidence lives in two files at once. A `.gate.ts` lives in
`scripts/gates/`, and `node --import ./scripts/typescript-resolve.mjs
scripts/gates/run.ts <gate>` runs one by its name, or all of them with none:

| Script | Fails when |
|--------|------------|
| `stylesheet-contents.gate.ts` | an application ships a second `.css` file, or reads a `--name` nothing declares |
| `check-migration-sql-dsql-lint.ts` | AWS's `@aws/dsql-lint` finds a migration statement Aurora DSQL rejects, other than the missing `ASYNC` and the `USING` clause the migration runner rewrites |
| `migration-sql-dsql-compat.gate.ts` | a migration uses SQL Aurora DSQL rejects that `@aws/dsql-lint` passes: `jsonb`, `DROP COLUMN`, a changed nullability or default, a partial index, `REFERENCES`, or two DDL statements in one breakpoint chunk |
| `numbered-sequences.gate.ts` | two files in a numbered sequence — a migrations folder, the ADRs — claim the same number, so the order the number was there to carry falls to the rest of the filename |
| `adr-numbers-resolve.gate.ts` | an ADR's heading states a number other than its filename's, or the index is missing a record or links one that is gone |
| `instructions-name-installed-tools.gate.ts` | a skill, agent or standard tells an agent to run a command this repository does not install, or a skill, standard, plan or spec filters on a workspace that does not exist |
| `frontend-env-vars.gate.ts` | a site reads a `VITE_*` variable no workflow sets, so the code behind it never runs |
| `pure-modules-have-callers.gate.ts` | a `*.core.ts` or `*.utils.ts` is reached only from its own test, where coverage and mutation both score it at full marks while it runs nowhere |
| `non-module-scripts.gate.ts` | an application's HTML carries a `<script src>` without `type="module"`, which ships un-bundled and 404s; or a script written inside the page, which neither `tsc` nor oxlint reads |
| `app-registration.gate.ts` | a new application is missing its path filter, so it never deploys and nothing says so; or its site does not import its error reporting first; or it owns migrations that `pnpm dev` never applies, so its API answers 500 on every route; or it deploys a prod bucket under a short name another AWS account may own |
| `browser-programs.gate.ts` | the code of a site or of its service worker is type-checked with functions its oldest browser lacks, or with those of Node; or a site reaches the API by more than the type of its router, so its code enters the build unread |
| `pwa-assets.gate.ts` | a web app manifest names an icon that does not ship |
| `negative-claims-are-dated.gate.ts` | a knowledge entry says a tool does not work and carries no date |
| `docs-state-no-moment.gate.ts` | a living document, a spec or a plan states a moment, such as `for now` or `as today` |
| `knowledge-triggers.gate.ts` | a knowledge entry declares no `summary:` or no trigger a hook can match, or a trigger pattern that does not compile |

`frontend-env-vars.gate.ts` and `pure-modules-have-callers.gate.ts` each
carry an allowlist keyed by variable or by path, and every entry in one states
its reason. That is deliberate: both checks describe situations that can be
legitimate, and writing the reason down is what separates a decision from an
oversight.

The hook also greps the workflows for a `pnpm --filter <pkg> deploy` that
should have been `pnpm --filter <pkg> run deploy`, because seven script names
are pnpm built-ins and pnpm silently prefers its own.

The pre-push hook runs `knip` for dead code, `actionlint` for the workflows,
`tsc --noEmit` for each application the pushed commits change, oxlint with the
type-aware rules over the files they change, and the tests those commits
affect, side by side, with the coverage suites of `infra/` and the tooling when
those changed. The type check is there because Vitest strips types without
checking them: a test handing a component a prop it does not accept passes
every test run and fails only the type checker.

CI mirrors every one of the whole-repository checks above, so skipping a hook
delays the failure rather than removing it, and adds `tsc --noEmit` over every
workspace, the test
suites for each changed application, the coverage gate, and `cdk synth` for
every application. The synth is what covers `cdk/bin/*.ts`: the per-app stack
tests call `build<App>Stack()` directly, so a break in the entry point that
reads `STAGE` and names the stacks passes every other gate and surfaces in the
automatic production deploy after the merge.

## Suppressing a rule

Write `// eslint-disable-next-line <rule> -- <reason>` with a reason after the
two dashes, and the configuration rejects a disable comment that has no reason.
oxlint honours the `eslint-disable` spelling, so it stays.

Never pass `--no-verify` to git. When a hook fails, fix what it found, because
in a repository where an agent writes most of the code, the gates are the
review.

## Enforced by

- `gate:oxlint` runs every rule over the staged files on commit, through
  `scripts/lint-staged-files.sh`, over the files a push changes, and over the
  repository in CI, all with `denyWarnings`.
- `script:scripts/lint-repository.sh` is how CI and `pnpm run lint` reach the
  whole repository: one oxlint process with the type-aware rules. ESLint needed
  one process per workspace, because one `eslint .` holding five applications'
  programs passed Node's 4 GB heap on the runner
  ([dantotsu](../dantotsus/five-apps-did-not-fit-in-one-lint-heap.md)).
- `gate:oxfmt` runs over the staged files on commit and over the repository
  in CI.
- `gate:typecheck` runs `tsc --noEmit` in every workspace, and again over the
  tooling that belongs to none. Run it as `pnpm run typecheck`, never `tsc` by
  hand: `scripts/typecheck-workspace.sh` keeps what an edit did not touch, and
  a push and CI check in full. `scripts/`, `.claude/skills/` and
  `lint-rules/` are not workspaces, so `pnpm -r typecheck` never reached them
  and the root `tsconfig.json` is what does: every generator and every gate this
  repository runs on itself is checked by the same compiler as the applications.
  `tsx` strips types without reading them, so before this a name that no longer
  existed ran until the branch that reached it, and a return-type annotation
  naming a type nobody imported was invisible.
- `gate:eslint-rule-suites` runs the `RuleTester` suite every custom rule ships
  with, because a rule that misfires costs more than the rule saves.
- `script:scripts/pr/check-pr-body.ts` fails a pull-request body outside the
  budget the `/open-pr` skill draws from: a title, a description, a flow, a
  decisions table, one before-merge block, validation evidence and notable
  facts, each bounded, counting letters and digits only. It holds the numbers so
  the skill states none of them, and `scripts/hooks/checks/gh-pr-create.core.ts` hands it the body
  rather than carrying limits of its own. A body is the one artefact a reviewer
  reads end to end and nothing else checks it, so it grew to ten kilobytes and
  carried a test count that had been wrong for three commits.
- `gate:knip` fails on an unused file, export or dependency.
- `gate:actionlint` fails on a malformed workflow, which is where a
  `paths-filter` base misuse and a shell quoting bug both hid.
- `gate:commitlint` fails a message that is not a conventional commit or names
  a scope outside the enumeration.
- `oxlint:@eslint-community/eslint-comments/require-description` rejects a
  disable comment with no reason after the two dashes. The short spelling
  `eslint-comments/require-description` is not the rule's identifier, and this
  document cited it for months.
- `script:scripts/gates/run.ts` runs every file of `scripts/gates/` that ends in
  `.gate.ts`. A gate writes `subjects()`, which lists what must be judged with a
  wide and simple net, and `judge()`, which answers holds, broken,
  unreadable or not judged. The runner counts them. It refuses an empty list
  unless the gate writes why it may be empty in `mayBeEmpty`, a whole tree where
  nothing was judged unless it writes why in `mayJudgeNone`, and a subject the
  judge cannot read or crashes on. A gate has no other way to say it found nothing
  ([dantotsu](../dantotsus/the-case-stopped-showing-and-its-cause-stayed.md)).
  On a commit, `read` and `has` answer from the index.
  `scripts/gates/planted-defects.test.ts` fails for a gate with no planted
  defect, and for a `check-*.sh` beside the runner. Copy the smallest gate of the folder to start one.
- `script:scripts/gates/coupled-lists.gate.ts` fails when two copies of one list
  disagree: the tables a Pragma preview copies, in its stack and in the ADR that
  decided them, and the layer suffixes of `scripts/blueprints/blueprint-utils.ts`,
  which the table of `docs/standards/01-naming.md` must define. Neither half is wrong on its own, which is
  why a reviewer reads past both.
- `script:scripts/gates/dated-records-are-append-only.gate.ts` fails a change that
  edits or deletes a file under `docs/**/validation/`. Those are dated records
  of what a validator saw, and the date is in the file name, so a
  repository-wide rename reaching into one destroys the record rather than
  correcting it — which is how a `sed` across the tree silently rewrote a
  finding from months earlier. Adding a report is the point; changing one is
  not. It reads the index on commit and a branch range in CI, because a runner
  has nothing staged.
- `script:scripts/pr/check-feature-records.ts` fails a pull request that
  changes code under `apps/<app>/api/` or `apps/<app>/site/` when its branch
  does not add or change a `spec/spec.md` and the matching reports under
  `docs/features/<app>/` or `docs/features/meta/`: a technical-validation
  report for any of that code, and a visual-validation report as well for a
  site. It asks for no `plan/plan.md`, because a `/route` Tier 1 change walks
  its spec and writes none. The newest technical report must name, on its
  `Reviewed:` line, a commit that is an ancestor of the head. A file whose comments alone changed
  is not counted, and neither is a site test or a site markdown file. It runs
  in CI, in the `history-and-types` job, and `.husky/pre-push` prints its answer as a
  notice. A pre-push refusal would strand
  unvalidated work in a hosted container that is lost when it stops. The hook
  `scripts/hooks/checks/api-change-needs-validation.core.ts` refuses the
  missing report when Claude Code opens the pull request, and both read
  `scripts/pr/feature-records.core.ts`. The hook also refuses code changed
  since the reviewed commit, which CI lets through, so a fix pushed on an open
  pull request waits for no review. The newest report of each kind in a feature
  folder must not say FAIL. A visual report counts for the apps its `- App:`
  line names. A technical one counts for the branch, because each round takes
  up the blocking findings of the report before it. So the last fixes are checked by a
  validator and never by their author alone.
- `script:scripts/gates/no-racy-pipelines.gate.ts` fails a `set -o pipefail` script
  that pipes a directory walk into `head`, or anything into `grep -q`. The consumer closes the
  pipe first and the producer's write error fails the script, and whether that
  happens is timing — the instance it was written for passed five consecutive
  local runs and failed on the first CI run of the same commit.
- `script:scripts/gates/knowledge-triggers.gate.ts` fails a knowledge entry with no
  `summary:` or no `triggers:` a hook can match, and a trigger pattern that
  compiles in Python and not in jq, which is what the hook matches with.
  `scripts/hooks/checks/knowledge-triggers.core.ts` prints an entry into the agent's context when a
  Write or Edit target, a command about to run, or a call's output matches it.
  Of 123 entries only the few a hook or a gate printed ever stopped a repeat,
  and nine dantotsus record an entry that existed and was not read
  ([ADR-2026-10-10T0122](../adr/2026-10-10T0122-knowledge-is-delivered-by-trigger.md)).
- `script:scripts/gates/frontend-env-vars.gate.ts` fails a site reading a `VITE_*`
  variable no workflow sets, which Vite substitutes as `undefined` at build
  time while nothing else complains.
- `script:scripts/check-migration-sql-dsql-lint.ts` runs AWS's `@aws/dsql-lint`
  on every migration and fails on any finding but `index_async` and
  `index_using`, which the migration runner rewrites when it applies the
  statement. No local Postgres run would catch what it refuses.
- `script:scripts/gates/migration-sql-dsql-compat.gate.ts` fails a migration using
  SQL that Aurora DSQL rejects and `@aws/dsql-lint` passes. It holds only those
  forms
  ([ADR-2026-12-19T1235](../adr/2026-12-19T1235-aws-dsql-lint-gates-migrations.md)).
  `scripts/dsql-migration-corpus/` holds one planted statement per form, each
  declaring both gates' verdicts, and the two suites beside the scripts run
  both gates on it. After an `@aws/dsql-lint` upgrade, the suites name each
  local check AWS's linter has caught up with.
- `script:scripts/gates/numbered-sequences.gate.ts` fails two files in a numbered
  sequence sharing a number, in every folder where the number is the order:
  each application's migrations, and `docs/adr`. Two branches open at once each
  read the tree, see the same highest number and take the next one; git merges
  both because the filenames differ, and the order then falls to whatever
  follows the digits. The commit hook cannot see it, because neither branch
  commits both files — CI on the merge is where it is caught, and where the
  rename is still free. One script covers every such folder because two
  covering one folder each is what this repository shipped before it, a day
  apart, neither able to see the other.
- `script:scripts/gates/adr-numbers-resolve.gate.ts` fails when an ADR number does
  not resolve the same way in the three places it appears: the filename a
  citation resolves to, the heading a reader sees, and the index row. A
  renumber moves the file and forgets the other two — `0020-qrcode-react-…`
  read `ADR-2026-09-14T1904:` for a day after one, and the index had drifted by nine of
  twenty records before anything checked it. Only the number is compared, not
  the punctuation: seven records predate the current heading shape and their
  numbers are right.
- `script:scripts/gates/instructions-name-installed-tools.gate.ts` fails a
  `pnpm exec X`, `npx X` or `node_modules/.bin/X` under `.claude/` or
  `docs/standards/` where `X` is not in `node_modules/.bin`, and a
  workspace filter under those two folders or in a feature's `plan/` or
  `spec/` that names no package — matched the way pnpm matches, so a name
  without its scope passes and a placeholder such as `<pkg>` is skipped. A
  plan is read by the validator that runs its gates, and PR #107's named a
  package that never existed in four of them
  ([dantotsu](../dantotsus/the-workspace-name-that-was-never-checked.md)).
  [ADR-2026-08-08T1538](../adr/2026-08-08T1538-eslint-with-type-aware-rules-replaces-biome.md)
  removed Biome and eleven files went on telling an agent to run its linter
  for a month, one of them the technical validator's own verdict row. Prose
  has no build step, and a skill is read by a model that will try what it is
  told, so the cost is an agent's turn plus a guess about what
  `command not found` means for its verdict. Only invocations are read, which
  is why this paragraph names the tool and not the command: a document quoting
  a dead invocation is indistinguishable from one prescribing it, and the gate
  refuses both — as it refused an earlier draft of this very sentence. Naming
  a retired tool in prose is what an ADR and a dantotsu are for. It
  refuses to answer while `node_modules/.bin` is absent, because nothing
  resolves then.
- `script:scripts/docs/check-skill-size.ts` fails a `.claude/skills/<name>/SKILL.md`
  over the limit `scripts/docs/skill-size.core.ts` holds, on commit and in CI.
  A skill is loaded whole, so every line of it is paid at each use, and a rule
  a script, a hook or a gate can hold belongs there. A vendored skill, whose
  folder holds a `PROVENANCE.md`, is not read.
- `script:scripts/gates/non-module-scripts.gate.ts` fails an application's HTML
  carrying a `<script src>` without `type="module"`, which ships un-bundled and
  404s, or a script written inside the page, which neither `tsc` nor oxlint reads.
  A block of JSON is data and passes.
- `script:scripts/gates/no-null-bytes.gate.ts` fails a tracked text file carrying a
  NUL byte. A NUL is legal inside a string, renders as nothing in an editor,
  shows as unchanged whitespace in a diff, and passes the linter, the formatter
  and `tsc`; it surfaces much later as an `execFileSync` refusing an argument or a
  separator that silently stopped matching.
- `script:scripts/gates/app-registration.gate.ts` fails a directory under `apps/`
  that has no `.github/path-filters.yml` filter, and a filter naming an
  application that is not there. Both failures are silent otherwise: the
  application simply never gets a preview deploy, and no workflow reports it.
  The commitlint scope needs no check, because `commitlint.config.js` reads the
  folders of `apps/`. It also fails an application that owns
  `api/src/database/migrations/` while its `dev:db` script neither runs
  `test/dev-database.setup.ts` nor `dev-db.sh`: booting the cluster alone
  serves an API against an empty schema, which pragma did and banana-rush
  copied ([dantotsu](../dantotsus/pnpm-dev-served-an-empty-database.md)).
  And it fails an application, other than the five that already own their
  short bucket name, whose CDK code builds a `StaticSite` or `PreviewableApp`
  without `bucketNameSuffix: 'account'`: S3 names are global, and talos's
  first deploy found `talos-prod` taken
  ([dantotsu](../dantotsus/a-bucket-name-someone-else-already-owned.md)).
- `script:scripts/quality/check-dantotsu-front-matter.ts` fails a dantotsu
  whose front matter a tool cannot read: a `detected-at`, `introduced-at`,
  `severity` or `eradication-kind` outside its fixed list, a fix commit that
  does not resolve to one commit on `main`, a placeholder such as `<TBD>`, a
  kind other than `knowledge` whose `eradication-paths` names no file other than
  markdown, and, from 2026-10-10, a new entry sharing two tags with an earlier
  one and not saying in `recurs:` whether it repeats it. From 2026-12-29 the
  level is computed. A `removed` entry names what is gone and the search that
  finds no other copy. Any other runs its mechanism on each way the defect can
  show, one table row each, and is open while one passes. A refused row whose
  script or test is missing, empty, or without the way fails. An entry that
  repeats another has to add its way to that one's table. An audit of the 168
  entries found 53 with no resolvable fix commit, 26 with a placeholder, and
  23 claiming a level their eradication did not ship; an instruction edit is
  `knowledge`, however it is described. On a commit it resolves only the staged
  entries' commits; CI resolves all of them, from a full clone
  ([ADR-2026-10-10T0141](../adr/2026-10-10T0141-weak-point-management-from-the-dantotsu-record.md)).
- `reviewer` checks that the reason on a disable comment is a claim about that
  line which a reader can check, and not "pre-existing" or "will fix later".
