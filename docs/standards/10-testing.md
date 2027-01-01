# 10. Testing

## Rule

Vitest runs every test in this repository. Every `.core.ts` and `.utils.ts`
file reaches full coverage and survives mutation testing with no surviving
mutants. Mutation runs in CI on each pull request, scoped to what it changed.
Coverage runs at push time over the changed files, and in CI over all of them. A `.hook.ts` file a pull request changes also survives
mutation testing, through its sibling `.hook.test.ts(x)`.

## Reason

Coverage tells you a line ran, and it does not tell you an assertion would have
caught a change to that line. A test that calls a function and asserts nothing
reaches full coverage, so full coverage alone is not a quality signal.

Mutation testing supplies the missing signal. Stryker changes the code, e.g.,
it turns `>` into `>=` or removes a branch, and then it runs the tests. A
mutant that survives is a change to your code that no test noticed, which names
a specific missing assertion rather than a general worry.

A test that fails has noticed the mutant only if it passes without it. A test
also fails when it leans on the test before it, or on a file an earlier run left.
So `stryker-zero-test-guard.js` plays the same tests once more with no mutant on,
the first time they kill one. When they fail there too, the mutants they kill have
no verdict and the run is refused.

Requiring the two checks only on pure files keeps the cost bounded, because
pure files run in milliseconds with no database and no browser.

## The test projects

A full-stack application defines its Vitest projects in its own
`vitest.config.ts`. There is no `vitest.workspace.ts` anywhere in the
repository, and the absence is load-bearing: Vitest 3 scanned a config's own
directory for one and let it override the `include` written in the config,
which is how a mutation gate once ran over zero mutants. See
[the dantotsu](../dantotsus/a-mutation-config-a-workspace-file-overruled.md).

The `core` project runs the pure tests plus the CDK snapshot tests, it needs no
services, and it runs on every commit.

An application whose component tests are heavy splits that suite in two
projects, and its `test:core` script runs both. `core` holds the tests of the
gated files, and `core-ungated` every other test that needs no service. CI and
the push collect coverage over `core` alone, because collecting it slows a test
and a gated file reaches its threshold through its own tests. A gated file that
only a component test covers therefore fails on the push: write the missing case
in its sibling test.

The `back-e2e` project runs the API against a real Postgres started by
[`scripts/local-postgres.sh`](../../scripts/local-postgres.sh), which needs no
Docker, so the gate runs anywhere.

The `core` project runs in Node. A test that needs a page opens with
`// @vitest-environment jsdom`, as every component test does, and one that
forgets it fails with `document is not defined`. Building jsdom costs each file
about half a second, more than most pure files take to run.

A front-end-only application (`borso-fr`) defines no projects
at all — one `include` covers its whole suite, because it has no service to
start and no second environment to separate.

## What to test at each level

Test a `.core.ts` or `.utils.ts` file directly and exhaustively, with one test
per branch and one per boundary value. Pass `now` explicitly rather than
setting the system time.

Test a service through its public method, with a real repository against the
test database, and assert on what the database holds afterwards.

Test a controller through the Hono application with `app.request()`, and assert
on the status code and the response body, and not on internal calls.

Test a component through what a user sees, using Testing Library queries by
role and by label, and never by class name or test identifier when a role
exists. Reach an element the way a person does. Open the menu, sheet or dialog
before querying what is inside it, and never pass `hidden: true` to a role
query. A test that reached a closed menu's items that way broke when pragma's
menu moved to React Aria, and its negative twin kept passing with the guard it
was written for deleted
([dantotsu](../dantotsus/a-test-that-could-see-inside-a-closed-menu.md)).

## At most three end-to-end journeys per application

An end-to-end journey drives the site in a real browser, against its API and a
database, through several screens. An application keeps at most three, for the
journeys whose failure would make it useless, such as signing in and saving the
one thing it exists to save. They are the slowest tests and the first to break
for a reason unrelated to the change, and CI has five minutes to answer
([standard 14](./14-tool-runtime-budgets.md)).

Component and integration tests hold everything else. The `back-e2e` project is
integration, whatever its name says, because it opens no browser. So is a test
under `apps/<app>/browser/` that measures one screen, which jsdom cannot do.

A browser test of a layout never measures one part against another by name. The
helper that draws the state ends on a check of every pair of parts, as
`listContacts` does in Archipel, so a contact nobody thought of fails too. A
new state of a screen joins the list of states that check draws
([dantotsu](../dantotsus/the-rush-offer-drawn-over-the-answers.md)). Opening a
page costs more than drawing the next state on it, so one test draws many.

## Test naming

A test name states the behaviour and the condition, as a sentence someone could
read in a failure report.

```ts
// Don't
it('works', …);
it('test punch', …);

// Do
it('rejects a punch recorded before the minimum lap duration has elapsed', …);
it('returns an empty ranking when the edition has no punches', …);
```

A `describe` block names the unit under test, and the `it` names complete the
sentence.

## No mocks for pure code, and few mocks anywhere

A pure function needs no mock by definition, and needing one means the function
is not pure.

For impure code, prefer a real dependency, e.g., the test Postgres, over a
mock, because a mock asserts that you called something and not that the
something worked. Mock only what you cannot run, which in practice is the AWS
SDK clients and the network calls to third-party services.

## Coverage gate

`vitest run --coverage` fails when any file matching `**/*.core.ts`,
`**/*.utils.ts`, `**/*.adapter.ts` or `**/*.schema.ts` falls below full
statement, branch, function, and line coverage. Every `vitest.config.ts` takes
its coverage block from `coverageGate()` in `scripts/vitest-coverage-gate.ts`,
whose `GATED_FILE_SUFFIXES` is also the list `borso/test-file-has-sibling-source`
reads. Pre-push and CI pass `--coverage` to every Vitest run that holds a gated
file; no package script carries it. `test:core --coverage` is right for every
application, because one that splits its tests calls `scripts/app-core-tests.sh`,
which gives the flag to `core` alone.

The first two are pure. The third is not, and it is on the list anyway: an
adapter is the one file in a bounded context that leaves the process
([ADR-2026-08-15T0234](../adr/2026-08-15T0234-outbound-calls-live-in-adapter-files.md)), which makes
it both the highest-risk file in the slice and, by its own blueprint, the
easiest impure file to drive — the fetcher, the clock and the cache are
arguments. An adapter that cannot be covered without a mock of its own vendor
is an adapter missing a seam.

Two branches hide there by construction and are worth naming, because both were
uncovered on every adapter in this repository until the gate was widened. A
module-level client cache means the region is read exactly once, so its default
is unreachable from a module that has already signed something; reach it with
`vi.resetModules()` and a dynamic import. A rate-limit wait needs
`vi.useFakeTimers()` and `advanceTimersByTimeAsync`, since the floor is real
time.

Everything else that touches the DOM, the network, React state, or any other
side effect is out of scope for the gate, and it does not carry any of the
four suffixes. A file that mixes pure helpers with impure code gets split
rather than exempted.

### Which suffix earns a gate

A suffix joins the list when its files hold behaviour that can be wrong without
the type checker noticing, **and** that can be driven without a live
dependency. Both halves matter: the first is why the test is worth writing, the
second is why it can be written at all.

| suffix          | behaviour that can be wrong | drivable without a dependency | gated |
| --------------- | --------------------------- | ----------------------------- | ----- |
| `.core.ts`      | yes, it is the rules        | yes, by construction          | yes   |
| `.utils.ts`     | yes                         | yes, by construction          | yes   |
| `.adapter.ts`   | yes: cache, rate floor, URL shape, error mapping | yes, the fetcher and clock are arguments | yes |
| `.controller.ts`| thin by rule, and every one already has a sibling test | no, it is an HTTP surface | no, covered end to end |
| `.service.ts`   | yes, orchestration          | no, it needs the database     | no, covered end to end |
| `.repository.ts`| yes, queries                | no, and a mocked query proves nothing | no, covered end to end |
| `.schema.ts`    | yes, a missing constraint is behaviour | yes, zod parses in process | coverage only, `api/src` |
| `.hook.ts`      | yes: timers, retries, state rules | yes, `renderHook` and fake timers | mutation on change only; the copy timer of PR #525 shipped in a hook Stryker scored 0.00 ([the dantotsu](../dantotsus/the-hooks-the-mutation-gate-never-reads.md)) |
| `.queries.ts`   | yes, optimistic updates     | its pure half already moves to `.core.ts` / `.utils.ts` | no |
| `.variants.ts`, `.types.ts`, `.d.ts`, `.config.ts` | declarative, the type checker is the test | n/a | no |

`.schema.ts` was the case that tested the criterion: it qualifies, and it was
not gated, which made the rule name its own exception. It is gated now — see
[ADR-2026-08-15T0958](../adr/2026-08-15T0958-input-schemas-carry-the-coverage-gate.md) — and the
sixteen sibling tests that closed it cost less than feared, because a Zod schema
executes at import and reaches full statement coverage as soon as a test imports
it. The work is writing assertions that name a rule rather than restate a shape.

Two things a schema test has to reach on purpose:

- **A refinement can be shadowed by an earlier one.** An array that breaks two
  rules reports only the first, so the case for the second rule has to satisfy
  every rule before it.
- **A composite key or a unique index lives in a Drizzle callback that no import
  evaluates**, so it reports as an uncovered function. `getTableConfig(table)`
  reaches it, and the assertion is worth having: it pins the column order a
  careless migration would change silently.

### An adapter's own obligation

Every `.adapter.ts` ships a sibling `*.adapter.test.ts` that runs under vitest
in the fast suite, reaches full coverage, and survives Stryker with no
surviving mutant — the same bar as a pure file, for the file that is least pure.

It is reachable because the blueprint makes it so: the fetcher, the clock and
the cache are options, so the test drives them with a stub and a fake timer. An
adapter that cannot be tested this way is missing a seam, and adding the seam is
the fix.

The stub does not close the network. It is an argument of the code under test,
and Stryker rewrites that code: `options.fetcher ?? fetch` becomes
`options.fetcher && fetch`, which sends the real request. The process that runs
the test closes it. Every process of Vitest loads `closed-network.setup.js`
first, whatever the command and the configuration, because
`patches/vitest/starts-with-the-network-closed.patch` puts it on the first line of
the installed package. No configuration asks for it, and none can leave it out.

Two rules follow from having done it:

- **Do not assert through the vendor's own default.** A presigner whose default
  lifetime is 900 seconds cannot tell a lifetime that was passed from one that
  was never passed, so the test picks a value the vendor would not choose.
- **A value computed at module load is only observable in a test that
  re-imports the module.** Stryker calls these static mutants; a cached client's
  region default and a module-level constant both live there, and
  `vi.resetModules()` with a dynamic import is what reaches them.

There is no exemption for a small application, because a small pure function is
exactly the kind that is cheap to cover.

## Mutation gate

`pnpm run test:mutation` runs Stryker over the same file set, and it fails when
any mutant survives.

One place runs it, before the merge. The `mutation` job of `ci.yml` runs
[`scripts/mutate-changed.sh`](../../scripts/mutate-changed.sh) on every pull
request, on the statements the branch changed in its pure files, and on a whole
file when it is new or when its test lost a line. A pull request with more pure
files than one runner grades in ten minutes is split over several runners, which
`mutation-shards` sizes from the files' weight.

A file is graded by its own tests, `<file>.test.ts` and the parts split from it,
and by no other. A test of another file that happens to run a line is no proof of
it: that other test can change, and this file is not graded again.

Nothing grades a file after the merge. What a pull request does not see is a
mutant that comes back in a statement it left alone, through a constant, an
imported module or a fixture. The next change to that statement shows it. A new
version of Vitest or Stryker grades one small file for real.

When a mutant survives, the fix is a new assertion, and it is not an exclusion.
Add a Stryker disable comment only for a mutant that is genuinely equivalent,
e.g., a change that cannot alter behaviour, and say why on the line.

## Every screen fits

`pnpm screens <app>` opens every screen and sheet of an application in Chromium,
on the six sizes of [05](./05-frontend-architecture.md), and prints one entry
per defect. It serves the built site and answers its API from the fixtures of
`apps/<app>/test/screens/`, so no server and no database run. Read its output
before you open a screen by hand. `--only <pattern>` keeps the screens whose
name matches, `--shots <folder>` saves a picture of each defect and
`--skip-build` measures the last build again.

The page reaches no address but the command's own server. A site that loads its
fonts from another one would be measured in the fallback font of the machine, so
the command refuses it. Ship them with the site, from `@fontsource`.
`launchChromium` of `scripts/browser/chromium.setup.ts` starts every browser that
measures a page, with the same letter widths and one file per system font name on
every machine. A character that file lacks is still drawn in a font of the machine.

It names a page or an element that scrolls outside the one list, a text or a
control that is cut, covered or past the side of the screen, a list that shows
no whole row, a text wider than its box, a field too small for its text, and a screen that did not open.

It then types in every field at the first phone size, nothing, a space, a letter,
two digits, a usual value and one as long as the field takes, 70,000 characters
where no `maxLength` stops it. A number, a date and a time get their two extremes.
It names the button one of them disables while another frees it, unless its
`aria-describedby` points at a line on the screen.
It presses each submit with a space in a field, and names the one that sends
nothing and says nothing. `--typed` runs this part alone. It never presses a
`type="button"`, because it may delete.

`screen-walk.ts` lists what to open, and `@Blueprint test-screen-walk` is the
one to copy.

- `screens` holds an address, the `steps` that reach the state, what it `shows`
  and its `sheets`. A state only an answer creates, such as a finished game,
  gives its own `answers`.
- `answers` maps `GET /api/songs/:id` or `GET /api/pages/*` to a fixture typed
  by the application's own API types, so an API change breaks the type check and
  not the walk.
- Each screen opens three times. `usual` serves the fixtures. `extreme`
  stretches the fields of `longestTexts` to the limit the application enforces,
  imported from it, the first item in one unbroken word, because a sheet opens on
  the first, and the next in words. `none` empties every list but those of
  `keptFull`.
- A screen is measured once it no longer loads. The command knows a loading
  screen by `aria-busy` and by each text of the French locale whose key is named
  `loading`, so name the key that way. `isLoading` marks a screen walked for its
  loading.
- `wrongScreens` holds a selector for each failure the site can draw: a read that
  fails, a thing not found, and the crash screen, whose error React keeps from
  the page. Import the text from the French locale, or select by role when one
  selector covers them all. `isFailed` marks a screen walked for one, and
  every screen whose own answers fail a read with a 5xx.
- `isLive` marks a screen that shows what an exchange with the API brings while
  nobody touches it, whatever its form: a socket, an event stream, a held read or
  a repeated one. On a screen without the mark, the command refuses any
  connection, and any request to the API the page sends again in two of four
  waits of its clock, of 4 minutes, 4 minutes, 1 hour and 1 hour. A read repeated
  less than once an hour is not seen. The command refuses a marked screen that
  keeps no exchange, and a walk that marks every screen. A screen marked
  `isFailed` may ask again.
- `isOpenedByMember` opens a public page in the browser of someone signed in, on
  the answers of `member`. The page opens after `opensFirst`, an address of the
  application whose own code keeps the session. The command refuses the screen
  when the query cache of the page does not read him signed in. A page the design
  leaves unmeasured is still opened for it, with `conditions: []`.
- `banner` holds the `steps` that raise every banner and what it `shows`. The
  command fails when it shows on no screen. The walk then measures again offline.
- Nothing to write for the offer of a new version. On the `usual` data of each
  measured screen, the walk raises it last, over the banner, and measures again. The
  command fails when a site that calls `offerReload` shows it on no screen.
- `has3dDecorOnly` opens the site without 3D, which a machine without a graphics
  card draws on its processor. Set it only where no control or text depends on it.
- `leftOut` names a declared route nobody opens, with its reason. A route
  declared as `path={TALK_PATH}` is named `TALK_PATH`.
- `routes` is for a site without `<Route>`. It gives each route of the site's own
  table the name or address of the screen that opens it, and `satisfies` makes a
  new route break the type check.

Four attributes tell the measure what the design decided. `data-text-viewer`
marks a long text opened on purpose, `data-opens-text` the control that opens
the whole of a text shown by its first lines, `data-scrolls-sideways` a time
axis, and `data-floats-over` a layer a spec floats over the board of a game, a
point its data places on a map, a chart or a board, or an answer to a tap that
the reader closes. The last one accepts everything under the layer, controls
included, so a banner that stays never carries it. What the layer itself holds
is still measured.

## Enforced by

- `gate:screens` runs `pnpm screens` in the `screens` job of `ci.yml` for each
  application a pull request changes, and fails on any defect.
- `gate:vitest-coverage` fails when a gated file falls below the per-file
  thresholds of `coverageGate()` in `scripts/vitest-coverage-gate.ts`, which
  every `vitest.config.ts` imports. `scripts/gates/app-registration.gate.ts` refuses
  an app config that writes its own block.
- `gate:stryker` fails when a mutant survives, or when its tests fail without it.
  The `mutation` job of `ci.yml` runs it on what the pull request changed, in every
  workspace that has pure modules.
- `scripts/gates/checks-run-before-the-merge.gate.ts` refuses a workflow whose job
  tests or mutates the code, unless each push of a pull request runs it.
- `scripts/closed-network.test.ts` starts Vitest each way it can be started, in a
  folder that closes nothing itself, and fails when a call to another machine is
  not refused. It also fails when a workspace installs a Vitest the patch did not
  reach, such as a new version whose first lines changed.
- `oxlint:borso/no-hidden-role-query` fails on a `*ByRole` query passed
  `hidden: true` in a front-end file.
- `oxlint:borso/site-test-lists-sources-as-modules` fails on a front-end test
  that lists its sources with `readdirSync`, with a glob that carries a
  `query`, or with a glob inside a function. A changed-only run selects a test
  through its module graph, so such a test first runs in CI. A module-level
  `import.meta.glob([...])` puts the sources in the graph.
- `oxlint:borso/test-file-has-sibling-source` fails when a `.core.ts` or
  `.utils.ts` file has no sibling test file.
- `reviewer` checks that an application has at most three end-to-end journeys.
- `reviewer` checks that a test name states the behaviour and the condition,
  and that a service test asserts on what the database holds rather than on
  which method was called.
