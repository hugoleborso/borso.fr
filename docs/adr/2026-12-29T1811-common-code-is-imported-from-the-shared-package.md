# ADR-2026-12-29T1811: code common to two applications is imported from the shared package, and a commit refuses its copy

- **Status:** accepted
- **Date:** 2026-12-29
- **Deciders:** hugoleborso
- **Tags:** meta, architecture, observability

## Context

Two records order each application to hold its own copy of the logging and of
the tracing, « because apps do not import each other »:
ADR-2026-11-11T1318 for the wide event, ADR-2026-11-11T1903 for the tracing.
`packages/shared/` did not exist then. ADR-2026-11-29T1315 created it, and
admits a module « when a session wants something that lives in another app ».
Someone who copies a folder to start an application never wants something from
another one, so that rule never fired. Archipel and Mois des darons were both
created after the package, and both copied the logging. Eight copies stood on
2026-12-29, and the correction of the values a failed query wrote was typed in
one before it reached the others. The operator ordered the causes removed.

## Criteria

| Criterion | Raised by | Weight | Why it matters | How it is measured |
|---|---|---|---|---|
| Does it change the app for its users | author | high | Logging is not something a visitor sees | The back-end suites of the eight APIs write the same events before and after |
| One correction reaches every API | operator | high | One API stayed wrong while another was right | The number of files a correction edits |
| A new application cannot copy it again | operator | high | Two of the eight copies were made with the package in place | A ninth application copied from Pragma is refused at the commit |
| Nothing kept by hand | author | medium | A list of the copies goes stale | The check reads the copies from the files |

## Decision

**The logging, the request tracing, the route name and the allowed origin live
once in `packages/shared/`, and `scripts/quality/check-repeated-modules.ts`
refuses an added application file identical to another application's.** A module
receives what belongs to the application as an argument, here its name and the
functions that write to its Sentry. This reverses the per-application copies of
ADR-2026-11-11T1318 and ADR-2026-11-11T1903. The event, its fields, the sample
rate and the privacy settings those two decided stay. It completes
ADR-2026-11-29T1315: a file two applications need enters the package when the
second one would hold it, whether or not its author thought of sharing. The
sameness check that record rejected kept the copies and compared them. This one
refuses the copy.

## Consequences

- `+` A correction to the wide event edits one file, and the eight APIs run it.
- `+` The check compares the content ids git already holds, so it needs no list
  and reads only the files it is about to refuse.
- `+` `scripts/quality/check-repeated-modules.ts --list` prints the copies that
  exist, read from the index. It refuses none of them, so they leave when
  someone needs to correct them.
- `-` A change to the logging makes the eight applications deploy together.
- `-` A copy with one word changed is not identical, and passes.
- `-` Someone starting an application has to move what it shares with another
  before the first commit, where a folder copy used to be enough.
- `~` A file of types, a table that imports from its own application, and a
  tool's configuration at the root of an application may stay identical. Each
  tool reads its own there.

## Alternatives considered

### Option A — one module in the shared package, and a check on added files (chosen)

- **Raised by:** operator
- **Summary:** As in *Decision*.
- **Strengths:**
  - One correction, one file.
  - The refusal comes when the copy is made, from the files themselves.
- **Costs:**
  - One redeploy of eight applications.
- **Rationale:** it is the only option that meets the three high criteria.

### Option B — replace ours with evlog (rejected)

- **Raised by:** author
- **Summary:** [evlog](https://github.com/evloghq/evlog) 2.41.0 is one package,
  and each application passes `service: 'my-app'`.
- **Strengths:** maintained by others, MIT, no dependency.
- **Costs:** its Hono adapter records `c.req.path`, so ids enter the event where
  ours records the route.
- **Rejection rationale:** it changes what the events hold, and it leaves the
  second high criterion to the same check as option A.

### Option C — do nothing (rejected)

- **Raised by:** author
- **Summary:** each application keeps its copy, and an author who corrects one
  remembers the others.
- **Strengths:** no redeploy now.
- **Costs:** nine commits already edited the same logging file in two
  applications or more since 2026-11-11.
- **Rejection rationale:** it loses on both criteria the operator raised.

## Scores

|  | Option A | Option B | Option C |
|---|---|---|---|
| Does it change the app for its users | ✓ no screen changes | ✓ no screen changes | ✓ nothing moves |
| One correction reaches every API | ✓ one file | ✓ one package | ✗ eight files |
| A new application cannot copy it again | ✓ refused at the commit | ✗ needs the check too | ✗ nothing refuses it |
| Nothing kept by hand | ✓ read from the index | ✓ no list | ✗ the author's memory |

## Implementation pointers

- Spec: `docs/features/meta/one-logging-for-every-application/spec/spec.md`
- Plan: none, a Tier 1 walks its spec.
- Commit: the commit adding this file.
- Files: `packages/shared/observability/wide-event.adapter.ts`,
  `packages/shared/http/allowed-origin.core.ts`,
  `packages/shared/oauth/redirect-uri.core.ts`,
  `packages/shared/crypto/token-hash.utils.ts`,
  `scripts/quality/check-repeated-modules.ts`,
  `scripts/quality/repeated-module.core.ts`.
- Related ADRs: ADR-2026-11-11T1318 and ADR-2026-11-11T1903, whose copies this
  reverses. ADR-2026-11-29T1315, which this completes.
