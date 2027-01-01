---
date: 2026-12-31
introduced-at: conception
detected-at: production
severity: medium
related-pr: '#182'
fix-commits: [self]
eradication-kind: patch
eradication-paths: [patches/vitest/starts-with-the-network-closed.patch, closed-network.setup.js, stryker.shared.js, scripts/browser/chromium.setup.ts]
time-to-detect: days
tags: [stryker, vitest, mutation, testing, ci, sentry, talos]
zone: stryker.shared.js
recurs: none (the earlier Stryker entries are about mutants no test judged, never about where a test connects)
---

# Talos: our mutation tests called production with false tokens, 87 refusals in 7 days instead of 0

## User impact

The operator read `invalid-agent-token` 65 times in Sentry (BORSOFR-A, 12 to
30 November) with nobody named as the caller. BORSOFR-F holds the same title,
and Sentry has erased its events, so its link to this defect is inferred.

| | Seen | Expected |
| --- | --- | --- |
| Talos's log, 25 to 31 December | 87 refusals, in 29 bursts of 3 (measured on 31 December at 16:37 UTC) | 0 |
| Where a burst comes from | 28 of 29 fall inside a mutation job of GitHub (measured). The one of 29 December at 22:48:50 would be Stryker started by hand (hypothesis) | nowhere |

No data was read or written, because the token is false.

## Causal chain

- Talos answers 401 to `GET /api/agent/export/page`, 3 times per run of Stryker,
  because the header holds « Bearer jeton » or « Bearer undefined ».
  - because `fetchPage` receives the real `fetch` of Node, and the production
    address the test writes.
    - because Stryker rewrites the two lines that kept the network away. `??`
      becomes `&&`, and the `throw` before the call goes.

      ```ts
      if (token === undefined) {
        throw new ExportArchiveError(`${configuration.AGENT_TOKEN_PARAMETER} could not be read`);
      }
      const fetcher = dependencies.fetcher ?? fetch;
      ```

    - and because `defineStrykerConfig` starts each test process with the whole
      network of the machine. This is the line of defect:

      ```js
      export function defineStrykerConfig({ mutate, vitest }) {
        return {
      ```

      - because the rule for adapters holds the stub to be the network cut:
        « the test drives them with a stub and a fake timer rather than a
        socket ». Adapters therefore went to Stryker under the settings of a
        pure function.

**Trigger.** Run Stryker on lines 91 to 94 of
`apps/talos/api/src/backups/export-archive.adapter.ts`, with every outside socket
counted and stopped. It counts 3 connections to `talos.borso.fr`.

## Root cause of occurrence

*Thought giving the adapter its stub, or stopping it with a `throw` before the
call, keeps the network away from its tests, mutants included. Actually both are
lines of the code under test. Stryker rewrites them, and the rewritten code calls
the real `fetch`, which the test process lets out.* (Method)

With `options.fetcher` given, `options.fetcher ?? fetch` is the stub and
`options.fetcher && fetch` is the real `fetch`. Stryker lists that change among
its [supported mutators](https://stryker-mutator.io/docs/mutation-testing-elements/supported-mutators/).
On 15 August, `f27096f86` gave every adapter to Stryker, and `614d75e42` wrote
the sentence in `docs/standards/10-testing.md` 33 minutes later.

## Detection failure causes

- **Stryker:** the 401 of production fails the test, so the mutant counts as
  killed. The score shows 100.
- **Ordinary tests:** the healthy code calls nothing outside. The call exists
  under mutation alone.
- **`borso/no-outbound-call-outside-adapter`:** it checks the file that holds
  `fetch`, and this one is in its adapter.
- **Sentry:** the event holds the route and no caller. On 1 December, #450 took
  the refusals for normal answers and stopped reporting them.

## Options

| Option | Seen at | Result |
| --- | --- | --- |
| `const { fetcher = fetch } = dependencies` | JavaScript | 2 connections of 3 stay, those of the removed `throw` |
| `testRunnerNodeArgs` | Stryker 9.6.1, installed | 3 of 3 stay. Vitest hands its workers `--cpu-prof`, `--heap-prof` and `--diagnostic-dir` alone |
| `MockAgent.disableNetConnect()` | undici, installed with jsdom | `fetch` is refused and `node:https`, which the AWS SDK uses, still answers 200 |
| Replace `fetch` in `setupFiles` | ours | 0 call to Talos, and the connection to `ssm.eu-west-3.amazonaws.com` still leaves |
| `node --permission` | Node 24.24 | It closes nothing. A process started with it connected to `127.0.0.1` |
| Refuse every other host in `Socket.prototype.connect` | the rule of `nock.disableNetConnect()` | 0 connection, `fetch` and `node:https` included. Kept |
| One builder for each configuration, held by a lint rule and a gate on the test scripts | ours, the first version of this repair | Three ways went past both, with 5 connections each: `vitest run -c contract.config.ts`, `vitest --run --config contract.config.ts`, and `export { default } from './vite.config'`. A list of the ways to start a test is never complete |
| Load the module in the installed Vitest, with `pnpm patch` | [pnpm](https://pnpm.io/cli/patch) | 0 connection each way Vitest starts, with no configuration to write. Kept |
| `--host-resolver-rules` for the page of a browser test | `scripts/screens/walk-screens.ts` | WebKit has no such flag. With `https_proxy` set and `127.0.0.1` excluded, Chromium still sent `CONNECT nothing.invalid:443` |
| `proxy` of Playwright, towards the closed port `127.0.0.1:1` | [Playwright](https://playwright.dev/docs/network) | 0 connection outside in Chromium and in WebKit, and `localhost` answers 200. Kept |

## Countermeasure

`stryker.shared.js` loads `closed-network.setup.js`, which closes its process and,
through `NODE_OPTIONS`, each test process it starts. On the same 6 mutants,
connections go from 3 to 0 and all 6 stay killed. The adapter does not change.

BORSOFR-A and BORSOFR-F stay open at the merge. Sentry has received none of
these refusals since #450, so their silence proves nothing. The log of
`talos-prod-api` holds every refusal, whoever calls. Both are closed when it
counts 0 `invalid-agent-token` over 7 days, on the eighth day after the merge.
At 1 or more, the hour and the route of what is left lead to its caller, and both
stay open.

```bash
aws logs filter-log-events --log-group-name /aws/lambda/talos-prod-api --start-time $(($(date +%s)-604800))000 --filter-pattern '"invalid-agent-token"' --query 'events[].eventId' --output text | wc -w
```

## Eradication

Vitest has no open network left to start with. The first line of its
`dist/path.js`, which its main process and its four pools all load, now loads
`closed-network.setup.js`. pnpm writes that line at each install, for every
version and every workspace. No command, no configuration and no tool that starts
Vitest from code can leave it out, so nothing reads them. A stub forgotten or
rewritten fails on the spot and names the host.

Every browser starts through `scripts/browser/chromium.setup.ts`, which closes
Chromium and WebKit.

A Vitest release that rewrites the first two lines of `dist/path.js` makes pnpm
skip the patch with a warning. `scripts/closed-network.test.ts` then fails in CI,
so the version waits until the patch is written again.

`launchChromiumOnline` keeps the network for `task-speed.setup.ts` of Pragma,
which measures a preview. It refuses to start inside Vitest.

**Reference:** the commit adding this file.

```diff
--- a/node_modules/vitest/dist/path.js
+import '../../../../../../closed-network.setup.js';
 import { resolve } from 'node:path';
```

A sweep of the adapters found the same calls in Talos (`routine-fire.adapter.ts`,
2 connections), Pragma (6 adapters, 8 connections) and Last Loop Lépin (2). Each
is at 0 once the network is closed.

| Way | Run | Result |
| --- | --- | --- |
| the three mutants of `export-archive.adapter.ts` | `pnpm --filter @borso-app/talos exec stryker run --mutate <lines 91 to 94>` | refused |
| refuses fetch to another machine and names it | `scripts/closed-network.test.ts` | refused |
| refuses the vendor SDKs, which go through node:https | `scripts/closed-network.test.ts` | refused |
| a `fetch` planted in a browser test of Pragma and of Archipel | `pnpm run test:browser <file>` | refused |
| opens a site of this machine, whose page reaches no other address | `scripts/browser/chromium.browser.test.ts` | refused |
| refuses to start online inside a test | `scripts/browser/chromium.browser.test.ts` | refused |
| a `globalSetup` of Archipel that calls outside | `pnpm run test:browser <file>` | refused |
| a plain object read with `-c` in Talos, 5 calls planted | `vitest run -c contract.config`, 0 connection | refused |
| the same object in Last Loop Lépin, same 5 calls | `vitest --run --config contract.config`, 0 connection | refused |
| a file of Last Loop Lépin that re-exports its site configuration, same 5 calls | `vitest run --config vitest.contract.config --root .`, 0 connection | refused |
| `-c`, on an object exported by default | `scripts/closed-network.test.ts` | refused |
| `--run --config`, in that order | `scripts/closed-network.test.ts` | refused |
| a configuration re-exported | `scripts/closed-network.test.ts` | refused |
| the configuration of the site | `scripts/closed-network.test.ts` | refused |
| no configuration | `scripts/closed-network.test.ts` | refused |
| projects written inline | `scripts/closed-network.test.ts` | refused |
| worker threads | `scripts/closed-network.test.ts` | refused |
| processes with their own context | `scripts/closed-network.test.ts` | refused |
| threads with their own context | `scripts/closed-network.test.ts` | refused |
| refuses each call to another machine when a script starts Vitest, as Stryker does | `scripts/closed-network.test.ts` | refused |
| refuses a call to another machine from a globalSetup | `scripts/closed-network.test.ts` | refused |
| a Stryker configuration of Talos written by hand, on the same 6 mutants | `stryker run <its file>`, 3 connections with the module emptied and 0 with it | refused |
| loads closed-network.setup.js before anything else, whatever its version | `scripts/closed-network.test.ts` | refused |
| `webkit` imported from Playwright in Archipel | `pnpm exec oxlint` | refused |
| a test that starts `curl`, which is neither Node nor a browser. No test of an application does | `git grep node:child_process` | passes |
