---
date: 2026-12-23
introduced-at: conception
detected-at: review
severity: high
related-pr: '#290'
fix-commits: [self]
eradication-level: 1
eradication-paths: [packages/shared/observability/thrown-value.core.ts, packages/shared/observability/failed-query.core.ts, packages/shared/observability/database-span.core.ts]
time-to-detect: 6 weeks
tags: [observability, sentry, security, secrets, drizzle, talos, archipel, pragma, last-loop-lepin]
zone: apps/talos/api/src/helpers/observability/wide-event.core.ts
recurs: none (the-trace-that-carried-the-secret-in-its-path leaked a URL path, and this one an error message a library composes)
---

# Talos: 1,336 characters of a request in the logs instead of none

## User impact

A query that fails in the database wrote the values it carried to CloudWatch
and to Sentry. The review of PR #562 found a password reset token that still
worked in the event of Last Loop Lépin, and that pull request fixed Last Loop
Lépin alone.

| | Seen | Expected |
| --- | --- | --- |
| Talos in production, 2026-12-21 00:23 UTC, `/api/agent/changes` | 1,336 characters of the assistant's batch in `error.message`, and again in `error.stack` | The statement and the driver's code |
| Last Loop Lépin in production, 7 days before 2026-12-23 | 2 events with a failed query, their content not read | The statement and the driver's code |
| Archipel after PR #562, whose accounts reset passwords the same way | The parameters still written (read from its code) | None |

Measured with `aws logs filter-log-events` on "Failed query" over the seven
production APIs. Their logs keep 7 days, so earlier ones are unknown. The
other five APIs had none in that window.

## Causal chain

- A value of the request reached the logs.
  - The wide event copied `thrown.message` and `thrown.stack` as they were.
    - Drizzle composes that message from the statement and its parameters.

## Root cause of occurrence

*Thought an error message is words the code chose, actually Drizzle writes the
values of the request into it.*

`drizzle-orm/errors.js`, 0.45.4:

```js
super(`Failed query: ${query}
params: ${params}`);
```

ADR-2026-11-11T1318 says « Names, emails and phone numbers stay out of » the
event, and settles it for `member.id`. Its table lists `error.message` as "The
error that became a 500", with no word on what a library puts there. The same
record gives each application "its own copy, because apps do not import each
other". `packages/shared/` now exists for that.

## Detection failure causes

- **Typing:** a message is a `string`, whatever it quotes.
- **Tests:** each copy was tested on a `TypeError` the test wrote itself, never on an error the driver throws.
- **Review:** the technical validator probed a failing database because this spec said "No token and no e-mail address reaches the event or Sentry". Without such a line the question is not asked (inferred).
- **Monitoring:** nobody reads a 500 of Talos for what it quotes.

## Countermeasure

Every API now describes a failed query by the driver's facts and its statement,
in the wide event, in Sentry's exception and in its database spans.

## Eradication

**Type:** structural impossibility (level 1)

**Reference:** the commit adding this file. The seven copies of
`describeThrownValue` and of `buildFailureFields`, and the six of `redactDatabaseSpan`, are deleted. One of
each is left in `packages/shared/observability/`. The files that call them
stayed copied.

```diff
-export function buildFailureFields(thrown: unknown): WideEventFields {
+import { buildFailureFields } from '@borso/shared/observability/thrown-value';
```

**Proof it can fail:** without the call to `describeFailedQuery`, the shared test
`describes a failed query by its statement, with no parameter in its message or
its stack` fails. Each application's test of its Sentry start asserts
`beforeSend`.

**Similar instances:** `grep -rnE "\b(error|failure|description)\.(message|stack)\b" apps/*/api/src --include=*.ts`
lists where an API reads an error's message. Each one that writes a log goes
through `describeThrownValue`. The others answer a named refusal of their own.
`grep -L beforeSend: apps/*/api/src/helpers/observability/error-reporting.adapter.ts`
prints no file.

| Way | Run | Result |
| --- | --- | --- |
| the statement and the driver code to the logs and to Sentry, and nothing the batch says | `apps/talos/api/src/agent/agent-changes-failure.test.ts`, which fails once `error.message` is written again | refused |
| A correction typed in one copy of the files left copied, in [Applications: 44 groups of identical files live in several applications instead of 0](./a-new-application-was-a-copied-folder.md) | `git show --stat 001fb2786`, which edits the copies by hand the day after | passes |
