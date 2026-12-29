# 01. Naming

## Rule

A name spells out what the thing is, with no abbreviations, no single letters,
and no shorthand that a newcomer would have to look up. Length costs nothing,
and ambiguity costs a reader every time they meet the name.

## Reason

Someone writes a name once and reads it hundreds of times. Writing
`dnfCandidates` saves eleven characters, and it costs every later reader a trip
to the glossary to learn that "dnf" means "did not finish". Writing
`runnersEligibleForDidNotFinish` costs nothing at runtime and nothing at read
time.

Abbreviations also break search, because someone grepping for `duration` never
finds `dur`.

## Identifiers are full words

```ts
// Don't
const h = computeHash(m);
const cfg = loadConfig();
const usr = await repo.get(id);

// Do
const migrationDigest = digestMigrations(migrationFiles);
const applicationConfiguration = loadApplicationConfiguration();
const runner = await runnerRepository.findById(runnerId);
```

The only exception is a counter in a `for` header, and even there `index` reads
better than `i`.

An established domain term is not an abbreviation, so `gpx`, `uci`, `bpm`,
`url`, and `id` are fine, because they are the names of the things themselves.

## A function name is a verb phrase naming its result

A function name answers the question "what do I get back", and it does not
describe how the function works inside.

```ts
// Don't, because each name describes a mechanism
hashMigrations(files);
processRunner(runner);
handleSetlist(setlist);

// Do, because each name describes the result
digestMigrations(files);
projectRunnerStanding(runner, punches, now);
reorderSetlistEntries(entries, movedEntryId, targetPosition);
```

The verbs we use, and what each one promises:

| Verb                      | Returns                                  |
| ------------------------- | ---------------------------------------- |
| `find…`                   | The thing, or `null` when it is absent   |
| `get…`                    | The thing, and throws when it is absent  |
| `list…`                   | An array, possibly empty                 |
| `build…` and `compose…`   | A new value assembled from parts         |
| `project…` and `derive…`  | A view computed from source data         |
| `select…`                 | What a rule chooses: one option, or a subset |
| `assert…`                 | Nothing, and throws when the check fails |
| `is…`, `has…`, and `can…` | A boolean                                |

`select…` and `list…` both hand back a collection sometimes, and the difference
is who decides what is in it. `list…` enumerates what is there, so
`listCatalogProblems` returns every problem there is. `select…` applies a rule,
so `selectVisibleSongs` returns the songs that pass the filter and
`selectCloneableDataTables` the tables the migration is allowed to copy. Fifty
odd `select…` functions here return a single value and seven return a subset,
and both readings are the same promise: the caller gets what the rule chose.

The verbs `handle`, `process`, `manage`, and `do` are banned, because a reader
cannot predict what any of them will do.

## A boolean name reads as a claim

Write `isFinished`, `hasPendingUpload`, and `canSelfPunch`, and do not write
`finished`, `flag`, or `status` for a boolean.

A negated name such as `isNotReady` is banned, because the reader has to
un-negate it every time it appears inside a `!`.

## A name says what the value is, not how it was obtained

`parsed`, `result`, `data`, `entries`, `payload`, `output`, `response` and
`items` name the step that produced the value. They tell a reader where the
value came from, which they can see anyway on the line above, and nothing about
what it holds, which is the thing they came to find out.

```ts
// Don't
const parsed = songWriteVariablesSchema.safeParse(variables);
return parsed.success && parsed.data.id === songId;

// Do
const namedSong = songWriteVariablesSchema.safeParse(variables);
return namedSong.success && namedSong.data.id === songId;
```

The cost compounds with distance. A parameter carries its name into every call
site and every test:

```ts
// Don't — a reader three files away has no idea what an entry is
export function didLastSongWriteFail(entries: readonly SongWriteEntry[], songId: string): boolean

// Do
export function didLastSongWriteFail(songWrites: readonly SongWrite[], songId: string): boolean
```

The test that catches this: read the name with the right-hand side covered. If
`const parsed = …` could sit above a Zod parse, a JSON parse, a date parse or a
chord parse and read the same in all four, it names none of them.

Two exceptions, both narrow. A short-lived local inside a small pure function,
where the whole story is visible at once, may use the plain word the domain uses
— `merged`, `candidate`, `accumulator`. And a name imposed by a library or a
destructuring — `data` out of TanStack Query, `response` out of `fetch` — stays
as the library named it, because renaming it hides the contract.

## A file name says what the file contains

| Suffix                   | Contents                                  |
| ------------------------ | ----------------------------------------- |
| `<domain>.controller.ts` | HTTP routes, and no logic                 |
| `<domain>.service.ts`    | Orchestration and input and output        |
| `<domain>.repository.ts` | Database access only                      |
| `<domain>.schema.ts`     | Drizzle tables and Zod input schemas      |
| `<domain>.core.ts`       | Pure domain rules, covered fully          |
| `<topic>.utils.ts`       | Pure cross-cutting helpers, covered fully |
| `<domain>.types.ts`      | Types shared inside one slice             |
| `<topic>.middleware.ts`  | One Hono middleware                       |
| `<topic>.environment.ts` | Reads and parses environment variables    |
| `<topic>.queries.ts`     | TanStack Query keys, queries and writes   |
| `<topic>.gate.ts`        | One gate of `scripts/gates/`, read by `run.ts` |
| `<topic>.hook.ts`        | One React hook                            |
| `<topic>.store.ts`       | A module-level store a hook subscribes to |
| `<topic>.adapter.ts`     | A wrapper around one outside service      |
| `<topic>.client.ts`      | A typed client for an API                 |
| `<topic>.setup.ts`       | Wiring run once at start, such as i18n    |
| `<Component>.variants.ts`| Class tables for one component's variants |
| `<topic>.config.ts`      | A tool's configuration file               |
| `<topic>.d.ts`           | Type declarations only                    |
| `<Component>.tsx`        | Exactly one React component               |

[02. Purity and core files](./02-purity-and-core-files.md) explains what makes
a file `.core.ts` rather than `.utils.ts`.

## A literal value in a function body gets a name

```ts
// Don't
if (elapsedSeconds > 43200) { … }

// Do
const MAXIMUM_RACE_DURATION_SECONDS = 12 * 60 * 60;
if (elapsedSeconds > MAXIMUM_RACE_DURATION_SECONDS) { … }
```

The constant can live in the same file, because the declaration itself is what
documents the choice. The values `0`, `1`, `-1`, and the empty string are
exempt when they are used as identity values.

## Everything is written in English

Every identifier, type, comment, commit message, test name, and document in
this repository is written in English, with no exceptions.

The rule covers words that arrive in French during a conversation, and you
translate them at the moment you write them down rather than later.

| Heard in chat   | Written in code     |
| --------------- | ------------------- |
| `prenom`        | `firstName`         |
| `lieu`          | `location`          |
| `porteurTonal`  | `tonalCentreHolder` |
| `matos`         | `equipment`         |
| `fiche coureur` | `runnerProfile`     |

Text that a user reads is the one place where non-English words exist, and it
lives in `site/src/i18n/fr.json` rather than inline in a component. See
[09. Internationalisation](./09-i18n.md).

## Comments

The default is no comment at all. Before you write one, try a better name, an
extracted function, a type, or a test, because one of the four usually says the
same thing better.

A comment survives review when it documents something the reader cannot deduce
from the code, e.g., a vendor bug and its workaround, a runtime constraint such
as CloudFront Functions not being Node, or a CloudFormation intrinsic that
looks wrong until you know why it is there.

A comment fails review when it restates the code, narrates history such as "we
used to do X", explains why we chose a library, or describes what the code does
not do. History belongs in `git log`, and a library choice belongs in an
[architecture decision record](../adr/README.md). When an absence needs
explaining, the code is unclear, so rewrite the code.

JSDoc is welcome on an exported function, where it documents the arguments, the
return value, and any surprising edge case.

## The application's own words

Every rule above is about the *shape* of a name. None of them can tell you that
the band calls it a bar and not a venue, or that the race calls it a loop and
not a lap. That question has no rule, and it is the one that decides whether two
people writing in the same folder agree.

So each application with a domain of its own carries an `apps/<app>/VOCABULARY.md`:
a glossary, one section per noun the application talks about, saying what it is,
which folder owns it on a `Lives in:` line, the identifiers it is spelled as on
a `- Code:` bullet, and the word it is most often confused with. Read it before
naming a new type, column, function or file, and add to it when a new noun
appears. The words of the repository itself, such as kaizen, dantotsu,
blueprint and preview, are in [`docs/VOCABULARY.md`](../VOCABULARY.md), which
also lists every application's glossary.

The rules a term holds do not go in the glossary. They go in an `INVARIANTS.md`
in the folder the term lives in, under a heading that repeats the term exactly,
and the term carries an `Invariants:` line naming that file. Every agent reads
the glossary before naming anything; only the agent changing a folder needs
that folder's rules. Pragma's single file had grown to 2,028 lines, 302 of them
`Held by` lines, before the split
([the ADR](../adr/2026-11-15T0628-glossary-and-invariants-are-two-files.md)).

It closes the same gap the English-only rule leaves open. The rule says not to
write `porteurTonal`, and it cannot say what to write instead; the vocabulary
can, because the word already exists somewhere in the tree.

What those files hold is business rules. A business rule is a property of the stored data, or a duty of every write such
as telling the open screens what changed, that each write must keep whichever
path makes it, as [`docs/VOCABULARY.md`](../VOCABULARY.md) defines.
The test for a rule is one question: could a new route, assistant tool, script
or second request at the same moment break it without touching the code that
keeps it today? When it could not, the rule is a behaviour of one route, and
its test holds it alone.

A business rule is written for a person who has never read the code. It says what
the application guarantees and, when that is not obvious, why. It is one bullet
of at most 200 characters with no code in backticks, followed by one `Held by`
line, the test that holds it most directly:

```markdown
- A runner whose punch was voided can be punched again for that loop.
Held by: `punch.service.test.ts` › punches a runner again for a loop whose punch was voided
```

A column list, a function name, a file path or a history note does not go in.
The schema, the code and the commit already say it, and a copy of them is what
grew the files until nobody read them. A rule no test holds does not go in
either, and a second test under one rule is a second path to read past.

A test beside the `INVARIANTS.md` is named by its file name alone. Any other is
named by its path from the application folder. The title is the test's title
exactly. A promise with no test is a sentence nothing checks, and
`last-loop-lepin` shipped one: its vocabulary said voiding a punch let the
runner be punched again, the code refused exactly that, and no test had ever
tried it. See
[the dantotsu](../dantotsus/a-voided-punch-still-held-its-loop.md).

The last section of each file, *Words we do not use*, is the part that pays off
fastest. It names the term a reader would reach for and the term this
application actually uses, which is exactly the substitution a new contributor
gets wrong.

Writing one is also a diagnostic. Drafting the first two turned up one rule
implemented twice under two names with two different answers, one schema
restating a shared validator with weaker bounds, and three nouns carrying two
meanings each. None of that is visible from any one file.

## Enforced by

- `oxlint:borso/no-abbreviated-identifier` rejects a dictionary of known
  abbreviations and any identifier under three characters outside a loop header.
- `oxlint:borso/function-names-are-verb-phrases` rejects the `handle`,
  `process`, `manage`, and `do` prefixes.
- `oxlint:borso/verb-promises-match-return-type` reads the declared return type
  and holds three of the verbs above to it: a `list…` returns an array, a
  `find…` does not, and an `is…`, `has…` or `can…` returns a boolean or a type
  predicate. It also reads the body of every `find…` and reports a `throw` that
  leaves the function, because a `find…` answers `null` when the thing is
  absent and a `get…` is the verb that throws: an annotation of `Promise<Take>`
  says nothing about absence, and `findWrittenTakeWithin` threw behind one
  through two fix rounds ([the dantotsu](../dantotsus/the-find-that-threw-behind-a-clean-annotation.md)).
  A `throw` caught by its own `try` is not reported. It needs no type
  information and reaches `scripts/`, the skills and `lint-rules/` as well as
  `apps/` and `infra/`. A function with no annotation is out of the return-type
  half, and so are the five verbs promising a shape no annotation can tell
  apart.
- `oxlint:borso/no-french-identifiers` flags a dictionary of French terms that
  have appeared in this repository before.
- `oxlint:borso/no-step-named-value` rejects a `const` or `let` named `parsed`,
  `result`, `results`, `res`, `data`, `entries`, `payload`, `output`, `obj`,
  `arr`, `val`, `tmp`, `temp`, `item` or `items`. A `for (const entry of …)`
  head and a destructuring pattern are out of scope, matching the two
  exceptions above.
- `oxlint:unicorn-js/consistent-boolean-name` requires a boolean to read as a
  claim.
- `oxlint:unicorn/catch-error-name` requires `catch (error)`.
- `oxlint:no-magic-numbers` requires a literal to be named, across `apps/` and
  `infra/`, with `enforceConst` so the name is a `const`. Exempt: `0`, `1` and
  `-1` as identity values; the HTTP status codes `200`, `201`, `204`, `301`,
  `302`, `400`, `401`, `403`, `404`, `409`, `422`, `429`, `500`, `502` and
  `503`, which are names in a published registry already; the time-unit factors
  `1000`, `60`, `24`, `7` and `365`, because `SECONDS_PER_MINUTE = 60` renames
  60 to something no reader learns anything from and requiring it produced 48
  declarations of four facts across 21 files; an array index, a parameter or
  class field default, and an object property, whose key or parameter name is
  the name the rule asks for.

  A literal is worth naming when the name answers a question. `31` asks *why
  thirty-one*; `60` does not. The exemption is what lets
  `const SESSION_TIME_TO_LIVE_MS = SESSION_LIFETIME_DAYS * 24 * 60 * 60 * 1000;`
  be written the way this document has always shown it — the domain number is
  named and the calendar is not. See
  [the dantotsu](../dantotsus/the-rule-that-made-the-repository-name-the-calendar.md). Off in a test file, where a
  fixture literal belongs next to the assertion that gives it meaning.
- `script:scripts/gates/vocabulary-paths.gate.ts` fails a glossary whose term points
  at a folder that is not there, an `INVARIANTS.md` whose `Held by:` line names
  a test file or a test title that is not there, a term whose `Invariants:`
  file lacks its section, a section no term points at, and a glossary that
  carries a `Held by` line or a rule bullet. The paths and titles are the
  facts in either file that rot first, because a slice gets renamed, or a test
  retitled, by a change with no reason to open the vocabulary. It also fails an
  invariants section holding a line that is not a rule or a `Held by` line, a
  rule naming code in backticks, a rule over 200 characters, a rule with no
  `Held by` line under it, a rule with two, a `Held by` line with no rule above
  it, a test beside the file named by its path, and a section with no rule.
- `reviewer` checks that a definition in a `VOCABULARY.md` and a rule in an
  `INVARIANTS.md` are still true, which is prose against code and therefore
  nothing a rule can do.
- `reviewer` checks that each test named under a rule asserts that rule, because
  a title can match while the test checks something else.
- `reviewer` checks the half of the verb table the rule above cannot reach: that
  a `find…` returns `null` rather than a sentinel, except `findRow`, whose
  `'unread'` and `'gone'` are two absences `06-data-fetching.md` tells apart, that
  a `get…` throws,
  and that a `build…`, `project…` or `select…` returns what its verb says. Those
  are claims about behaviour, not about the shape of the annotation.
- `reviewer` checks that a boolean name is not negated, because `isNotReady`
  reads as a double negative inside a `!`.
- `reviewer` checks that a comment documents something the code cannot say,
  and is not a restatement, a history note, or a description of what the code
  does not do.
- `generator:scripts/standards/convention-drift.ts` reports every question the
  tree has answered two ways — a layer whose files disagree about case style, a
  module that exports a hook and does not say so the way its neighbours do, a
  suffix invented once, an application whose files leave their layer unsaid. It
  gates on a baseline that can only go down, so the existing backlog is not a
  blocker and the next divergence is. The layer question is the one with a
  direction: the count is the files saying nothing, never the minority, so it
  cannot fall by the tree getting worse.
- `reviewer` checks that a file name says what the file holds, because the
  suffix table is a convention no rule reads.
