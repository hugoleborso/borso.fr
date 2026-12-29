# One logging for every application

## Goal

Each API writes one wide event per request, and the code that writes it was
copied into eight applications. A correction made in one copy left the others
wrong. On 2026-12-21, Talos wrote 1,336 characters of an assistant batch to its
logs, a defect of the same class as one Last Loop Lépin was corrected for alone.

Who it is for is the operator, who reads those events, and the next maintainer,
who corrects them once. No screen changes.

The smallest change that meets it is one module in
`packages/shared/observability/`, which receives the application's name and the
functions that write to its Sentry.

## Data shape

```ts
interface WideEventReporting {
  readonly serviceName: string;
  readonly recordOnSpan: (fields: WideEventFields) => void;
}
```

## Behaviours

1. A correction to the wide event, its middleware, the request tracing, the
   route name or the allowed origin is made in one file, and every API that
   needs it runs it.
2. Each API names itself in its events, `<application>-api`.
3. The same request gives the same event before and after the move, field for
   field and value for value, on each of the eight APIs.
4. A request answered inside another one names its parent in
   `request.parent_id`, which only the read batches of Pragma do today. Any other event has no such field.
5. An application can count an answer as a failed call, which only
   Mois des darons does.
6. A query that fails on Talos writes its statement and the driver's code. None
   of its values reaches the logs or Sentry.
7. A new application file with a function, a class or a table of values,
   identical to one of another application or of `packages/shared`, is refused at the commit and in
   CI, unless it is a table that imports from its own application, where the
   same words name another file. `--list` prints the copies that exist, read from the files.
8. A browser error and a page load on Archipel's site reach Sentry with the tag
   `app: archipel`, on a stage that has a Sentry address.
9. The one-time token of a password reset link never leaves with them.
10. An application whose site never starts its error reporting is refused at the
    commit and in CI, and so is one whose events carry another name.
11. Last Loop's site starts the same reporting as Archipel's, before anything
    else on the page. What it reports and what it hides do not change. Its page
    loads now carry the application's name too.

## Evidence

- Seven of the eight copies of `wide-event.core.ts` differ by one line, the name.
  Pragma's adds the parent request, and the adapter of Mois des darons adds the
  failed answer. Measured with `diff` on the eight folders.
- Archipel's site has no line of Sentry code and no `@sentry/react`, read from
  its sources and `package.json`. The deploy workflow gives every site the
  same address, so no setting is missing.

## Success

| What people do | Query | Baseline (value, date) | Threshold | Checked how many days after production |
| --- | --- | --- | --- | --- |
| People who open Archipel, seen by Sentry. The production database does not hold it, since a visit writes nothing | Sentry, `count()` of spans `span.op:pageload app:archipel environment:prod`, 14 days | 0, 2026-12-29 (measured with `url.full`, because no site put its name on a span) | Above 0 as soon as the API has request spans in the same window | 7 |

## Out of scope

- `error-reporting.adapter.ts` of each API. Its refusals, the private content
  Talos removes and the flush of Pragma are real differences.
- The site reporting of the applications other than Archipel and
  Mois des darons.
- Sign-in and database code repeated across applications.
- A crash screen on Archipel. It would add something a player sees.
