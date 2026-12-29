# 02. Purity and core files

## Rule

Every business decision in this codebase sits inside a pure function, and every
pure function sits in a file named `<something>.core.ts` or
`<something>.utils.ts`.

The two halves are one idea, which is that you decide in pure code and act in
impure code.

## Reason

A pure function has no setup cost, so you call it with values and assert on
values, without a mock, a fixture database, a fake timer, or a rendered
component. Exhaustive testing therefore becomes cheap, and cheap tests are the
tests people actually write.

The second effect is larger. When every decision has to move into a pure
function, the impure code left behind reads inputs, calls one decision
function, and applies the result, so a reviewer can check it by eye.

Mutation testing only produces a useful signal on pure code, because a
surviving mutant inside a function that talks to Postgres could survive for a
dozen unrelated reasons, whereas a surviving mutant inside
`projectRunnerStanding` names the branch that has no test.

## What counts as pure

A pure function returns the same output for the same input, forever. It reads
nothing outside its arguments, which rules out `Date.now()`, `Math.random()`,
`process.env`, module level mutable state, `window`, and `document`. It writes
nothing outside its return value, which rules out mutating an argument,
logging, and any input or output.

Time and randomness become arguments:

```ts
// Don't
export function isRaceOver(edition: Edition): boolean {
  return Date.now() > edition.endsAt.getTime();
}

// Do
export function isRaceOver(edition: Edition, now: Date): boolean {
  return now.getTime() > edition.endsAt.getTime();
}
```

Passing `now` explicitly removes the need for `vi.setSystemTime()`, and it
turns "what happens one millisecond before the cutoff" into a one line test.

## Every decision moves

People push back on the rule below more than any other, so here it is with real
code.

```tsx
// Don't, because the decision is buried in JSX
{
  runner.status === 'finished' && runner.lapCount >= edition.requiredLaps ? (
    <FinisherBadge />
  ) : runner.status === 'dnf' ? (
    <DidNotFinishBadge />
  ) : null;
}
```

```ts
// runner-badge.core.ts
export type RunnerBadgeKind = 'finisher' | 'did-not-finish' | 'none';

export function selectRunnerBadgeKind(runner: Runner, edition: Edition): RunnerBadgeKind {
  if (runner.status === 'finished' && runner.lapCount >= edition.requiredLaps) {
    return 'finisher';
  }
  if (runner.status === 'dnf') {
    return 'did-not-finish';
  }
  return 'none';
}
```

```tsx
// RunnerBadge.tsx, which now holds a lookup and no condition
const BADGE_BY_KIND = {
  finisher: FinisherBadge,
  'did-not-finish': DidNotFinishBadge,
  none: Fragment,
} as const;

const Badge = BADGE_BY_KIND[selectRunnerBadgeKind(runner, edition)];
return <Badge />;
```

The JSX now has no logic for a reviewer to check, and the logic now has a name,
a return type, and three tests.

### What the rule counts as a condition

The rule counts `if`, `else if`, the ternary operator, `switch`, and `&&` or
`||` when either one chooses between behaviours rather than combining values.

It also counts an expression that decides without branching: two facts combined,
or two amounts ordered. A name does not move the decision, because the name
sits in a component no test reaches cheaply.

```tsx
// Don't, because one volunteer's tap locks the button of every runner
const isPending = registerPunch.isPending || recordPassage.isPending;

// Do: read everything, let one pure function return the finished view, draw it
const view = projectPunchPanel(tiles, pendingRunnerSlugs, now);
```

A fact is a value named as a claim (`isOpen`, `query.isPending`), a call that
answers yes or no, or a comparison.

### What the rule exempts

- A test of `null`, `undefined` or a type, because TypeScript narrows on it
  where the value is used. It never counts as one of two facts.
- One fact on its own, such as `row.memberId === me.id` or `isOpen && <Panel />`,
  and an amount compared with zero.
- A guard clause on one fact, such as
  `if (result === null) throw new NotFoundError()`, or the early return of a
  controller that maps an absent resource to a 404.
- A choice between two plain values on one fact, and a `switch` that only looks
  a value up.
- A condition inside a class name attribute, which only draws, and the bound of
  a loop.
- The `enabled` of a query that waits for its identifiers, such as
  `isEnabled && editionSlug !== ''`, because the query cannot be sent without them.
- Any condition inside a `.core.ts` or `.utils.ts` file, which is where the rule
  wants it.
- React's own `Suspense` and error boundary fallbacks.

Combined facts and ordered amounts are refused in the applications whose glob
carries `without-named-decisions` in `.oxlintrc.json`. An application joins by
adding its glob to that `files` list, once its findings are at zero. The option
goes once every application is on it, with the exemption of named combinations
in `lint-rules/decisions.js`.

## Choosing between core and utils

Both suffixes carry the same purity requirement and the same coverage gate, and
they differ only in intent.

A `.core.ts` file holds the business rules of one bounded context, it lives
inside that context's folder, and its vocabulary is the vocabulary of the
domain.

```
api/src/ranking/ranking.core.ts
api/src/punch/punch.core.ts
site/src/routes/setlists/setlist-filter.core.ts
```

A `.utils.ts` file holds a cross-cutting helper with no domain meaning, e.g., a
formatter, a parser, a palette builder, or a URL composer.

```
site/src/lib/formatters.utils.ts
site/src/components/atoms/class-name.utils.ts
api/src/helpers/calendar/paris-clock.utils.ts
```

When you cannot decide, ask whether a product manager would recognise the
function's name, and choose `.core.ts` when the answer is yes.

## A core file lives beside the code it serves

A `.core.ts` file sits next to the controller, service, and repository of its
slice, and it does not move into a horizontal folder inside `api/src/`.

```
# Do
api/src/songs/tonality.core.ts

# Don't
api/src/domain/tonality.core.ts
```

A horizontal folder forces you to open four directories to understand one
feature. Inside `api/src/`, `domain/`, `controllers/`, `services/`,
`repositories/` and `routes/` are all that shape, and all banned. Every rule
there has an owning bounded context, so the folder is the context's name. A
cross-cutting helper that belongs to no one context goes under
`api/src/helpers/<topic>/`. See
[04. Back end architecture](./04-backend-architecture.md).

There is one `domain/` folder that is not a horizontal folder, and the
difference is where it sits. `apps/<app>/domain/` lives beside `api/` and
`site/` rather than inside either, and holds only the rules **both sides read**,
reachable through `@domain/*`. It exists because a rule the song form and the
songs route both apply has no owning side, and duplicating it is how the two
copies drift.
[ADR-2026-08-13T0026](../adr/2026-08-13T0026-pragma-domain-folder-for-cross-boundary-rules.md) records
the decision and the conditions: a real caller on each side, or the rule belongs
to whichever side actually uses it.

```
# Do, when and only when both sides read it
apps/pragma/domain/tonality.core.ts

# Don't
apps/pragma/api/src/domain/tonality.core.ts
```

## A site takes the router type from its API and nothing else

When a screen needs a rule the API applies, there are two quick answers, and
both are wrong. The first imports the rule from `@api/*`, which puts a module of
the back end in the browser bundle and ties the screen to how a slice is laid
out. The second writes the rule again in the site, which compiles, passes its
own tests, and then drifts. The person filling the form learns about the drift
from a refused request: pragma's bar form let a phone number run to 256
characters while the API stopped at 32.

The rule both sides apply moves to `apps/<app>/domain/`, and both import it
from `@domain/*`. That covers the input limits a form and a Zod schema share,
the vocabulary of a status, and a decision such as "may this lobby start". The
one import from `@api/*` a site keeps is the router type, which the compiler
erases:

```ts
// Do
import type { AppRouter } from '@api/app';
import { JOIN_CODE_LENGTH, normalizeJoinCode } from '@domain/join-code.core';

// Don't
import { normalizeJoinCode } from '@api/games/join-code.utils';
const JOIN_CODE_LENGTH = 4;
```

A form keeps its own Zod schema, because its fields are the strings a person
types rather than the values the API receives. It takes every limit inside
that schema from `domain/`.

## An adapter imports pure functions and holds none

The two suffixes meet often, and the dependency between them runs one way.

An adapter is expected to lean on pure logic. It reads its configuration,
applies whatever the vendor's contract demands — a cache, a rate floor, a
header, a URL shape — makes the call, and then hands the payload to its sibling
`.core.ts` to become the domain's own type.

```ts
// api/src/songs/deezer.adapter.ts
const body: unknown = await response.json();
const hits = rankExternalHits(mapDeezerTracks(body), trimmed);
```

Both of those are pure functions in `.core.ts` files, tested without a network.
The adapter's own body is the part that could not have been pure.

What an adapter must not do is *hold* that logic. A branch written inside an
adapter is a decision behind a network seam: reaching it costs a stubbed
fetcher, and a surviving mutant there names a line you can only exercise
through I/O. Move it to the sibling core and call it.

The reverse import is forbidden outright. A `.core.ts` or `.utils.ts` that
imports an `.adapter.ts` reaches the network while carrying the suffix that
promises it does not, and neither pure gate would notice: the test stubs the
adapter, so coverage and mutation both still pass at full marks. When a pure
function seems to need an adapter, the caller needs both — the service calls the
adapter, then calls the pure function with what came back.

```
# Do            service ──> adapter ──> core
# Don't         core ──> adapter
```

## Testing obligation

Every `.core.ts` and `.utils.ts` file ships with a sibling test file, and it
has to reach full statement, branch, function, and line coverage, with zero
surviving mutants under Stryker.

**Coverage runs before a push**, over the files the push changed, and again in
CI. **Mutation runs in CI** on the pull request, and once before it opens. See
[10. Testing](./10-testing.md).

## Enforced by

- `oxlint:borso/pure-functions-live-in-core-files` fails when a function with a
  branch and no impure call is declared outside a `.core.ts` or `.utils.ts`
  file.
- `oxlint:borso/conditions-live-in-pure-functions` fails on a condition outside
  a `.core.ts` or `.utils.ts` file that does not match the exemption list above.
  With `without-named-decisions` it also fails on two facts combined and two
  amounts ordered, whatever name holds them.
- `oxlint:borso/no-adapter-import-in-pure-module` rejects an `.adapter.ts`
  import from a `.core.ts` or `.utils.ts`, which is the one way a pure file
  reaches the network while both pure gates still score full marks.
- `oxlint:borso/no-api-import-in-site` rejects any import from a site into its
  API, through `@api/*` or a relative path, except a type-only import from
  `@api/app`.
- `oxlint:borso/no-api-declaration-repeated-in-site` rejects a module level
  constant or function in a site whose name the same application's API or
  `domain/` already declares: an exported constant, any constant in a
  `.schema.ts`, or an exported function in a `.core.ts` or `.utils.ts`. A
  unit conversion such as `SECONDS_PER_MINUTE` is exempt. It compares names,
  so a copy under a new name passes it, and the reviewer bullet below is what
  catches that.
- `oxlint:borso/no-impure-calls-in-core-files` rejects `Date.now`, a zero
  argument `new Date()`, `Math.random`, `fetch`, `process.env`, `localStorage`,
  and the console methods inside a `.core.ts` or `.utils.ts` file.
- `oxlint:unicorn-js/consistent-function-scoping` moves a function that closes over
  nothing out to module scope.
- `gate:vitest-coverage` holds every pure file at full statement, branch,
  function and line coverage.
- `gate:stryker` fails when a mutant survives in a changed pure file, and its
  shared `stryker-zero-test-guard.js` reporter fails a run in which a covered
  mutant executed no test, because that score was never measured.
- `script:scripts/gates/pure-modules-have-callers.gate.ts` fails a pure module whose
  only consumer is its own test, which otherwise scores full marks on both
  gates while running nowhere.
- `reviewer` checks that a limit or a rule written in a site does not restate
  one the API enforces under another name, because the lint rule above only
  compares names. The finding's fix moves the rule to `domain/`, never deletes
  the site's copy: an optimistic cache reads the site's payload as a stored
  record, and PR #363 drew a pill as "Guitare · " after the copy was deleted.
- `reviewer` checks the choice between `.core.ts` and `.utils.ts`, because the
  question is whether the name is one the band or the race would recognise, and
  no rule can ask that.
