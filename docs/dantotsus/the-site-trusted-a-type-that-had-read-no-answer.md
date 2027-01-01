---
date: 2026-12-31
introduced-at: implementation
detected-at: production
severity: medium
related-pr: '#26'
fix-commits: [self]
eradication-kind: check
eradication-paths: [packages/shared/http/browser/api-client.adapter.ts, packages/shared/http/browser/answer-shape.core.ts, packages/shared/build/answer-shapes.config.ts, packages/shared/build/declared-answer.core.ts, packages/shared/http/browser/reload-offer.adapter.ts, lint-rules/no-direct-api-fetch-in-site.js]
time-to-detect: days
tags: [pragma, talos, typescript, offline, cache]
zone: apps/pragma/site/src/lib/queries/songs.queries.ts
weak-point: prose-stands-in-for-a-check
recurs: [a-version-string-nobody-remembers-to-bump, the-row-the-phone-kept-from-before-a-field-existed]
---

# Pragma: the catalogue is a crash screen instead of the list of songs

## User impact

One Pragma member lost the whole application on opening the songs, on 2
November 2026 at 18:17 UTC, on `/catalog`, in French (Sentry BORSOFR-5). Sentry
has erased the event. It was read in the transcript of the 4 November session.

| | Seen | Expected |
| --- | --- | --- |
| Tap « Morceaux » after 47 days away | « Quelque chose a cassé » | The songs |

## Causal chain

- `AppErrorBoundary` draws `CrashScreen` in place of the application.
  - because `buildCoverArtUrl` calls `.trim()` on `deezerAlbumId`, which is
    `undefined`. Its type allows a text or `null`.
    - because `useSongsList` returns the songs of 15 September under the type of
      2 November. They carry `releaseId`. This is the line of defect, in
      `songs.queries.ts`:

      ```ts
      return response.json();
      ```

      - because the worker of 15 September answers first, with its own copy
        (`return cached ?? networkPromise`, `sw.js` at `b5d035858`),
      - because PR #101 had renamed `releaseId` to `deezerAlbumId`, and
      - because `e64eeff56` had removed `songListSchema.parse(songsBody)`, the
        only line that looked at the answer. Its author believed the Hono type
        gives the shape of what arrives.

**Trigger.** Read the songs on the site of `b5d035858`, let the session expire,
open the site of `d3ebba2a3` at the same address, sign in, tap « Morceaux ».
Both sites were built and served over one local API, whose answers carried
`releaseId` for the first one.

## Root cause of occurrence

*Thought `hc<AppRouter>` gives the shape of every answer the site reads,
actually it gives the shape the API of the same commit declares, and nothing
compares the two when the answer arrives.* (Machine)

`e64eeff56`, 25 May 2026: "the chained controllers now produce a typed JSON
response that flows into the CatalogPage caller without a second-pass Zod schema
on the FE side." The worker that keeps answers was already there, since
`fec7d61ea` of 20 May.

With the check put back in the client of `d3ebba2a3` and nothing else changed,
the same gestures draw the six songs of the seed.

## Detection failure causes

- **Compiler:** `response.json()` takes its type by assertion. The site and the API of one commit agree.
- **Tests:** their songs come from builders of the same commit.
- **Visual validation of PR #101:** a new browser holds no copy.
- **PR #261, 4 November:** its session had the stack and not the origin of the missing field. It made `buildCoverArtUrl` accept `undefined`.
- **Dantotsu of 23 November:** `a-version-string-nobody-remembers-to-bump` met this cause and dropped the kept reads at each build. `00b9447ca` undid that on 24 December so that a new version erases nothing.

## Options

| Option | Seen at | Result |
| --- | --- | --- |
| Accept `undefined` where it crashed | PR #261 | The next field crashed on 26 December, `sourceTracks` |
| Keep no answer in the worker | PR #247 | Repairs this crash. A page left open through a deploy still crashes, and Talos would lose offline reading |
| Refuse every answer of another build | Next.js `deploymentId`, SvelteKit `version` | Read, not built. Drops every kept read at each deploy |
| Zod on each read | Pragma until `e64eeff56` | Read, not built. 400 schemas to write twice |
| typia | [its documentation](https://typia.io/docs/) | Read, not built. Needs `ttsc` in place of `tsc`, and one call per type |
| The build writes the shapes, the client compares | ours | 398 renamed fields refused out of 398, and 902 new values out of 902 |

[ADR-2026-12-31T2107](../adr/2026-12-31T2107-the-site-checks-every-answer-against-the-shape-its-build-read.md) scores them.

## Countermeasure

Pragma's client compares the songs with the shape its build read. The guard of
PR #261 is gone from `buildCoverArtUrl`, with its `| undefined` and its test.
The copy itself left the worker on 3 November, in PR #247.

## Eradication

Every site builds its client with `createApiClient`. A read in another shape is
asked once more past the HTTP cache, then refused with
`AnswerOfAnotherVersionError` and reported. The import of `hc` is refused by
oxlint, as a named, passed-on or dynamic import. A production site built without
its shapes does not start.

A closed list such as `status: 'lead' | 'booked'` is written into the site value
by value. The page left open refuses a value it never knew, keeps what it shows
and offers the reload. Asking again would compare with the same old shapes.

Pragma signs its kept reads with the answers their routes gave. The next version
keeps a read when those answers did not change, and reads it again otherwise.

**Reference:** the commit adding this file.

```diff
-export const api = hc<AppRouter>(API_BASE === '' ? '/' : API_BASE, {
+export const api = createApiClient<AppRouter>(API_BASE === '' ? '/' : API_BASE, {
```

| Way | Run | Result |
| --- | --- | --- |
| a phone kept it from an earlier version | `packages/shared/http/browser/api-client.adapter.test.ts` | refused |
| a page left open through a deploy | `packages/shared/http/browser/api-client.adapter.test.ts` | refused |
| an address of several segments | `packages/shared/http/browser/answer-shape.core.test.ts` | refused |
| a value added to its list later | `packages/shared/build/answer-shapes.config.test.ts` | refused |
| blaming the connection in a page of an older version | `apps/pragma/site/src/components/organisms/FailureNotice.test.tsx` | refused |
| a kept part of an answer lost though its answer did not change | `apps/pragma/site/src/lib/query-client.setup.test.tsx` | refused |
| what an earlier version kept in a shape this one does not read | `apps/pragma/site/src/lib/queries/persisted-query.core.test.ts` | refused |
| each required field its list gained or changed the kind of | `apps/pragma/site/src/lib/band/kept-row-fields.test.ts` | refused |
| a client built with `hc` in any site, passed on or imported dynamically | `lint-rules/no-direct-api-fetch-in-site.test.js` | refused |
| a field that keeps its name and its kind and changes its meaning | `isShapedAs` read. It compares kinds and written values | passes |
| a hook that keeps another part of an answer that did not change | `reopenKeptReads` read. It compares answers | passes |

A new unit or a new meaning needs a new field name. A hook that changes what it
keeps needs a new query key. Nothing refuses either.
