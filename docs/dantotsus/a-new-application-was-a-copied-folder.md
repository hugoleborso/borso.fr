---
date: 2026-12-30
introduced-at: conception
detected-at: review
severity: high
related-pr: '#290'
fix-commits: [self]
eradication-kind: check
eradication-paths: [packages/shared/observability/wide-event.adapter.ts, packages/shared/persistence/database/database-reader.client.ts, scripts/quality/check-repeated-modules.ts, scripts/gates/app-registration.gate.ts]
time-to-detect: 48 days
tags: [architecture, observability, sentry, persistence, gates, process, archipel]
zone: docs/adding-a-fullstack-app.md
recurs: [the-error-message-that-quoted-the-request]
---

# Applications: 44 groups of identical files live in several applications instead of 0

## User impact

A correction reached the application where the defect showed, and not the
others.

| | Seen | Expected |
| --- | --- | --- |
| Talos, on 21 December, after the same leak was closed in Last Loop | 1,336 characters of a request in its logs (measured) | none |
| Reads refused after a deploy, closed in Last Loop on 22 December (Sentry BORSOFR-16) | seven other applications still opened too many connections (read) | 0 |
| Archipel and Banana Rush, given a header with two tokens, `Bearer one two` | accepted (test) | refused, as elsewhere |
| Archipel's site, 14 days in production | 0 errors and 0 page loads in Sentry, for 900 requests of its API (measured) | one page load per visit |

## Causal chain

- A correction stayed in one application, or a part of the model never reached another.
  - The code existed once per application. The logging had eight copies, and 44 groups of files were identical.
    - An application was made by copying a folder. `docs/adding-a-fullstack-app.md` ordered « **Copy `apps/pragma/`.** ».
      - The first six copies of the logging were ordered. ADR-2026-11-11T1318 says « each with its own copy, because apps do not import each other », and no other place existed.
      - `packages/shared/` opened on 29 November. The guide was edited the same day, and still said to copy. Archipel and Mois des darons were made after it.
        - The package admits code « when a session wants something that lives in another app ». Whoever copies a folder wants nothing from anyone.
  - Archipel took the folder of Skull King, and rewrote `main.tsx` without the line that starts the error reporting.

## Root cause of occurrence

*Thought opening a shared package replaces the copy, actually the copy goes on
as long as a new application is a set of files to take, and not a call that
receives a name.* (Method)

What is copied drifts, and what is forgotten is missed in silence. Both come
from the same act.

## Detection failure causes

- **The admission gate:** it checks what is in the package, and never what should be.
- **The blueprints:** eight identical files counted as eight files that follow the model.
- **The kaizen of 23 December:** it closed the leak where it showed, and wrote the other files out of scope.
- **Monitoring:** a site that sends nothing looks like a site with no error.

## Options

| Option | Seen at | Result |
| --- | --- | --- |
| One module that receives the name of the application | the shape of [evlog](https://github.com/evloghq/evlog), which takes `service: 'my-app'` | chosen. 44 groups became 0 |
| Replace our logging with evlog 2.41.0 | [evlog](https://github.com/evloghq/evlog) | its Hono adapter records the full path, so identifiers enter the logs (read) |
| Refuse an identical file, and leave those that exist | ours, the first version of this day | the 44 groups stay, and each correction is still carried by hand |
| Leave it | ours | 9 commits had carried one logging change into several applications by hand |

## Countermeasure

The database client, the logging, the error reporting, the player's token, the
secrets and the service worker exist once. The correct version was kept each
time two copies differed, with its test. Archipel's site starts its error
reporting first. The built site was opened with a local collector, and a page
load and a planted error arrived under its name.

## Eradication

Each application keeps short files that call the shared module with its name
and its own values. The guide says to call, and no document orders a copy. The
check on identical files now reads every file, so its list of tolerated copies
is gone.

**Reference:** the commit adding this file.

```diff
-  return postgres({
-    max: FEWER_CONNECTIONS_THAN_ATTEMPTS,
-    host: config.endpoint,
+export const { getDatabase } = buildDatabaseReader(schema);
```

| Way | Run | Result |
| --- | --- | --- |
| A new application copied from the folder of another | `scripts/quality/check-repeated-modules.ts`, planted. It named 1,783 of 1,985 files | refused |
| refuses a file the API of an application and its site both hold | `scripts/quality/repeated-module.core.test.ts` | refused |
| an API that kept the name of the app it was copied from | `scripts/gates/planted-defects.test.ts` | refused |
| a site that imports the reporting for something else and never starts it | `scripts/gates/planted-defects.test.ts` | refused |
| a site that imports its reporting last | `scripts/gates/planted-defects.test.ts` | refused |
| A copy with one line changed | `scripts/quality/check-repeated-modules.ts`, a comment added above the copied logging | passes |
| A scrubbing rule added to the error reporting of one application alone | `scripts/quality/check-repeated-modules.ts`, Pragma's edited. The rules still differ from one application to the next | passes |
| A copied table that imports from its application | `scripts/quality/repeated-module.core.ts`, read. The same words name another file there | passes |
| The call that starts Sentry moved into a function nobody calls | `scripts/gates/app-registration.gate.ts`, planted in Archipel | passes |
