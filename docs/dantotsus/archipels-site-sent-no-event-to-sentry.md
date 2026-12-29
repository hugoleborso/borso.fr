---
date: 2026-12-29
introduced-at: conception
detected-at: review
severity: medium
related-pr: '#556'
fix-commits: [self]
eradication-kind: check
eradication-paths: [scripts/gates/app-registration.gate.ts, apps/archipel/site/src/observability/error-reporting.setup.ts]
time-to-detect: 7 days
tags: [observability, sentry, archipel, gates]
zone: apps/archipel/site/src/main.tsx
recurs: none (a-feature-that-was-never-switched-on-in-any-stage is a setting left out of a stage, and here the code was never written)
---

# Archipel: 0 page loads reached Sentry in 14 days instead of one per visit

## User impact

A player whose screen broke was the only one to know.

| | Seen | Expected |
| --- | --- | --- |
| Page loads of the site in Sentry, 14 days before 2026-12-29 | 0 (measured, grouped by `url.full`) | one per visit |
| Request spans of its API, same window | 900 (measured) | as many |

## Causal chain

- No error or page load of the site reaches Sentry. ACTUAL 0, EXPECTED one per visit
  - The site never starts the SDK. It had no line of Sentry code and no `@sentry/react`
    - The scaffold, `1abaecf84`, wrote a new `main.tsx`. The application it copied, Skull King, starts the SDK from `site/src/observability/`, and that folder was not taken
      - ❌ The plan counts on a stalled game « reported from the browser », and none of its lines names the file that reports

The line of defect is one that is missing from `apps/archipel/site/src/main.tsx`:

```ts
import './observability/error-reporting.setup';
```

- Trigger: open the site in production, then count `span.op:pageload app:archipel` in Sentry.

## Root cause of occurrence

*Thought a site reports its errors once the deploy gives it the Sentry address,
actually the address does nothing until the site starts the SDK, and no place
that registers an application asks for it.* (Method)

The first half is inferred, because the author's reasoning is not written. The
second is read. `deploy.yml` gives every site `VITE_SENTRY_DSN` and stops when it
is empty, so the setting was right and no right was missing.

## Detection failure causes

- **CI:** `scripts/gates/app-registration.gate.ts` lists what a new application must declare, and the reporting was not in it.
- **Review:** two technical validations read the errors of the API in Sentry, and no line of the spec named the browser's.
- **Monitoring:** a site that sends nothing looks like a site with no error.

## Options

| Option | Seen at | Result |
| --- | --- | --- |
| Leave it | ours | 0 events |
| Copy the reporting of Skull King | ours | refused by the new check on repeated files |
| One module that a site imports first, received from `packages/shared/` | [Sentry](https://docs.sentry.io/platforms/javascript/guides/react/), « Import this file **before** any other imports in your application entry point » | chosen. An error and a page load leave with `app: archipel`, and the token of a reset link does not (tested on the real SDK) |
| An alert when a site sends nothing | ours | not built. A game nobody opens sends nothing either |

## Countermeasure

Archipel's site starts the reporting before anything else, with the module of
Mois des darons, now in `packages/shared/observability/browser/`.
The built site was opened in a browser with a local collector. The page load and a
planted error arrived, each with `archipel`. That run showed the page load
without the name first, because the SDK puts no tag on a span, so the module now
sends it as an attribute too.

## Eradication

An application whose site does not import its reporting first, or reports under
another name, is refused at the commit and in CI. The gate opens the script the
page loads first and reads it with a parser, so a comment counts for nothing and
a renamed entry is still read.

**Reference:** the commit adding this file.

```diff
+import './observability/error-reporting.setup';
```

The gate, with that line removed:

```text
[app-registration] archipel's site never starts its error reporting under its own name.
```

| Way | Run | Result |
| --- | --- | --- |
| The import missing from `main.tsx` | `scripts/gates/app-registration.gate.ts`, planted in Archipel | refused |
| The folder missing | `scripts/gates/app-registration.gate.ts`, planted in Archipel | refused |
| The name of another application kept as the tag | `scripts/gates/app-registration.gate.ts`, planted in Archipel | refused |
| a site that imports the reporting for something else and never starts it | `scripts/gates/planted-defects.test.ts`, found by the review in Skull King, the application Archipel came from | refused |
| a site reporting as another app, whose test holds the right name | `scripts/gates/planted-defects.test.ts`, found by the review in Banana Rush | refused |
| a site that imports its reporting last | `scripts/gates/planted-defects.test.ts`, and planted in Archipel | refused |
| a site whose reporting is started by a call, once the rest has loaded | `scripts/gates/planted-defects.test.ts`, the form Last Loop Lépin had | refused |
| a site whose import of the reporting sits in a comment | `scripts/gates/planted-defects.test.ts`, and planted in Archipel | refused |
| a site whose entry was renamed and lost its reporting | `scripts/gates/planted-defects.test.ts` | refused |
| a site whose entry was renamed under a page that names the old one | `scripts/gates/planted-defects.test.ts`, and planted in Archipel | refused |
| a site with its own name in a comment and another in the call | `scripts/gates/planted-defects.test.ts`, and planted in Archipel | refused |
| a site whose reporting file no longer calls the start | `scripts/gates/planted-defects.test.ts` | refused |
| an API whose logging file was renamed | `scripts/gates/planted-defects.test.ts`, the same silence in the rule beside this one | refused |
| The call that starts the SDK moved into a function nobody calls | `scripts/gates/app-registration.gate.ts`, planted in Archipel. It looks for the call, not for who runs it | passes |
| The address set to `undefined` in the code | `scripts/gates/app-registration.gate.ts`, planted in Archipel | passes |
| A preview, which has no Sentry address | `docs/operator-backlog/pragma-preview-sentry-dsn.md`, read | passes |
