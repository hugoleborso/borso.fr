---
date: 2026-12-29
introduced-at: conception
detected-at: review
severity: high
related-pr: '#290'
fix-commits: [self]
eradication-kind: check
eradication-paths: [scripts/quality/check-repeated-modules.ts, scripts/quality/repeated-module.core.ts, packages/shared/observability/wide-event.adapter.ts]
time-to-detect: 48 days
tags: [observability, architecture, gates, process]
zone: apps/archipel/api/src/helpers/observability/wide-event.setup.ts
recurs: [the-error-message-that-quoted-the-request]
---

# Eight APIs: the wide event is written 8 times instead of once

## User impact

The operator reads the logs of eight APIs, and a correction made in one leaves
the seven others wrong until someone carries it by hand.

| | Seen | Expected |
| --- | --- | --- |
| Copies of `wide-event.core.ts` on 2026-12-29 | 8, seven of them one line apart (measured with `diff`) | 1 |
| Commits that edited the same logging file in two applications or more since 2026-11-11 | 9 (measured) | 0 |
| Talos, 2026-12-21, after the same leak was corrected in Last Loop Lépin alone | 1,336 characters of a request in the logs (measured) | none |

## Causal chain

- Talos wrote the values of a request after Last Loop Lépin was corrected. ACTUAL one API corrected, EXPECTED all
  - The code existed once per API. ACTUAL 8, EXPECTED 1
    - A new application starts as a copied folder, and the logging sat in the folder
      - `docs/adding-a-fullstack-app.md` ordered « **Copy `apps/pragma/`.** », and two records ordered each application to hold its own copy
        - `packages/shared/` arrived on 2026-11-29, and admits code « when a session wants something that lives in another app »
          - ❌ Whoever copies a folder never wants anything from another application, so that rule never fired. Archipel and Mois des darons were created after it, and copied

The line of defect, in ADR-2026-11-11T1318, edited on 2026-12-23 and kept:

```text
each with its own copy, because apps do not import each other
```

- Trigger: a ninth application copied from `apps/pragma/`.

## Root cause of occurrence

*Thought each application needs its own logging files because applications never
import each other, actually only its name and the functions that write to its
Sentry belong to it, and the way an application is made copied the rest with
them.* (Method)

It accounts for the 8 copies. Six were made before the package existed, when a
copy was the only written route (read from their commits). The same Archipel
plan needed a random generator from borso-fr, outside the copied folder. There
its author met the question, and moved it to `packages/shared/random/`.

## Detection failure causes

- **The admission gate:** it checks the modules already in the package, and cannot see one that should be there.
- **The blueprints:** they count seven identical followers as seven conforming files.
- **The kaizen of 2026-12-23:** it moved three functions and wrote the files that call them out of scope.

## Options

| Option | Seen at | Result |
| --- | --- | --- |
| Leave it | ours | 9 commits carried by hand, one leak in production |
| Replace ours with evlog 2.41.0 | [evlog](https://github.com/evloghq/evlog), one package that receives `service: 'my-app'` | its Hono adapter records `c.req.path`, so ids enter the event where ours records the route (read) |
| One module that receives the name | ours, the shape evlog has | chosen |
| Refuse an added file identical to another application's | ours | chosen with it, because the module alone does not stop the next folder copy |

## Countermeasure

The eight applications run one module, and each keeps one file with its name and
its Sentry functions. `allowed-origin.core.ts`, a security rule in three
identical copies, moved with it. So did `redirect-uri.core.ts`, which decides
where an assistant may be sent with a code, and `token-hash.utils.ts`.

## Eradication

The guide and both records now say to import. An added file with a function, a
class or a table of data is refused at the commit and in CI when it is identical
to one of another application, of the other side of its own, or of
`packages/shared/`. The check compares the content ids of git, and its `--list`
prints the copies that remain, read from the files.

**Reference:** the commit adding this file.

```diff
-const SERVICE_NAME = 'talos-api';
+export const runInWideEvent = buildWideEventRun({
+  serviceName: 'talos-api',
+  recordOnSpan: recordAttributesOnActiveSpan,
+});
```

The gate, on the request tracing copied into Talos again:

```text
[check-repeated-modules] apps/talos/api/src/helpers/observability/request-tracing.middleware.ts is identical to packages/shared/observability/request-tracing.middleware.ts. Delete it and import the one of packages/shared.
```

| Way | Run | Result |
| --- | --- | --- |
| The wide event copied into an API again | `scripts/quality/check-repeated-modules.ts`, planted in Talos | refused |
| A ninth application copied from `apps/pragma/`, its name replaced everywhere | `scripts/quality/check-repeated-modules.ts`, planted, 1,783 of its 1,985 source files named | refused |
| The request tracing copied, as ADR-2026-11-11T1903 ordered | `scripts/quality/check-repeated-modules.ts`, planted in Talos | refused |
| The route name copied | `scripts/quality/check-repeated-modules.ts`, planted in Talos | refused |
| The allowed origin copied, a security rule | `scripts/quality/check-repeated-modules.ts`, planted in Talos | refused |
| `service-worker.setup.ts` copied into one more application | `scripts/quality/check-repeated-modules.ts`, planted in a ninth application | refused |
| an API that kept the name of the app it was copied from | `scripts/gates/planted-defects.test.ts` | refused |
| refuses a copy when the same change deletes a file that looks like it | `scripts/quality/check-repeated-modules.test.ts`, found by the review, because git called the copy a rename | refused |
| refuses a file copied from the API of an application to its site | `scripts/quality/repeated-module.core.test.ts` | refused |
| though it is a table of data | `scripts/quality/repeated-module.core.test.ts`, `export const LIMITS = { a: 1 }` | refused |
| though it is a table that imports from a package | `scripts/quality/repeated-module.core.test.ts`, planted in `scripts/quality/repeated-module.core.ts`. The first version let through any table with an import, and the review found it | refused |
| A copied table that imports from its application, such as `error-codes.core.ts` | `scripts/quality/repeated-module.core.test.ts`. The same words name another file there, as in the entry of each API | passes |
| passes, because it imports its application through an alias, | `scripts/quality/repeated-module.core.test.ts`, a table whose import starts with `@site/`, `@api/` or `@/`, planted in `scripts/quality/repeated-module.core.ts`. The second version refused it, and the review found it | refused |
| A copied `enum`, or a table under `export default` | `scripts/quality/repeated-module.core.ts`, read by the review with both | passes |
| A copy with one line changed | `scripts/quality/check-repeated-modules.ts`, a comment added above the copied wide event | passes |
| A correction typed in one of the copies that exist, such as `modal-dialog.adapter.ts` | `scripts/quality/check-repeated-modules.ts`, one copy edited | passes |
| A scrubbing rule added to one `error-reporting.core.ts` and absent from the others | `scripts/quality/check-repeated-modules.ts`, Pragma's edited | passes |
| `drizzle.config.ts` and `tsconfig.cdk.json`, identical at the root of each application | `scripts/quality/check-repeated-modules.ts`, planted in a ninth application | passes |
