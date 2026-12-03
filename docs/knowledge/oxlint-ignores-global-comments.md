---
summary: 'oxlint ignores a `/* global name */` comment, so `no-undef` still fires; declare the globals or the env in an `.oxlintrc.json` override for the file.'
triggers:
  paths:
    - '**/*.code.js'
---

# oxlint ignores `/* global */` comments

ESLint reads `/* global foo */` as a declaration. oxlint does not. A file with
`/* global foo */` then `foo();` still fails with
`eslint(no-undef): 'foo' is not defined` (measured with oxlint in this
repository on 2026-12-03, on a probe under `infra/cdk/src/internal/`).

Declare what the file runs against in an override of `.oxlintrc.json`, keyed
by its `files` glob. PR #455's retired worker gets `"env": { "serviceworker":
true }` through the `infra/cdk/src/internal/*-service-worker.code.js` override.
A CloudFront function file uses the `**/*.code.js` override.
