---
date: 2026-12-24
introduced-at: implementation
detected-at: production
severity: high
related-pr: '#247'
fix-commits: [self]
eradication-level: 4
eradication-paths: [apps/pragma/site/src/routes/band-without-network.test.tsx, apps/pragma/site/src/lib/queries/persisted-query.core.ts, apps/pragma/site/public/sw.js]
time-to-detect: weeks
tags: [react, tanstack-query, service-worker, pragma]
zone: apps/pragma/site/src/lib/queries/persisted-query.core.ts
recurs: [the-offline-cache-that-answered-first-online]
---

# The setlist that was missing on stage

## User impact

The operator, about the concert of 2026-12-17: « j'ai quand même eu l'impression qu'il manquait des trucs, genre la setlist elle était pas dans le cache ». What each phone showed that evening is unknown, because a missing copy reports nothing.

Reproduced on two production builds, at 375 px, with the network failing while the browser says it is online (measured, Playwright):

| Moment | Seen | Expected |
| --- | --- | --- |
| First opening of a version deployed that day | « pragma n'a pas pu joindre les données du groupe », no setlist | The setlist |
| Second opening after one failed read, on the version live that evening | An empty page under the menu | The setlist |
| Stage view never opened at home | No note between two songs | The note |

## Causal chain

- The setlist, or a transition, is not on the phone at the venue
  - A new version threw the whole copy away
    - The saved copy carries the commit it was saved by, and `buster: __BUILD_VERSION__` in `query-client.setup.ts` discards a copy saved by another one
      - pragma was deployed five times on the day of the concert, the last at 19:25 for a concert at 20:30 (measured)
  - A read that failed took its copy off the phone
    - TanStack Query keeps the data and sets `status: 'error'`
      - The next save wrote only the reads whose status is `success` ← the faulty line

        ```ts
        return query.state.status === SUCCESS_STATUS && isQueryKeyPersisted(query.queryKey);
        ```

        - Hall networks fail while the phone says it is online. With `navigator.onLine` at `false`, the reads pause and keep `success`, so airplane mode hides the defect while the app stays open. Opened in airplane mode with a copy 30 minutes old, the app loses the setlist at the second opening (measured)
  - The transition notes were never loaded ahead
    - The preload held a list of its own, songs, session, setlists and entries, copied from the manifest of the first spec
      - The stage view was built later and reads the notes, the members and the instruments
  - The preloaded setlist could be an old one
    - The preload read with `staleTime: 'static'`, which never reads again what it holds
  - The app could open blank
    - The worker replaced its entry page before the bundle that page names was on the phone

## Root cause of occurrence

*Thought `status` says whether a query holds data, actually it says how its last read ended, and `data` stays through a failure.*

The library's own `Query.setState` for an error keeps the data and says so (`query-core/src/query.ts`): "flag existing data as invalidated if we get a background error". The default filter of `dehydrate` tests `status === 'success'`, and the first version kept that test.

## Detection failure causes

- **Unit tests:** they saved and restored a cache whose reads had all succeeded. No test reopened the app after a failed read, nor with another build.
- **Local validation:** offline was tried with the browser set offline, which pauses reads instead of failing them.
- **Review:** the preload was compared with the list the spec named, not with what the screens read.
- **Monitoring:** a phone with nothing to show sends nothing.

## Countermeasure

- `isQueryPersisted` keeps every read that holds data.
- `reopenKeptReads` opens a copy kept by an earlier version and marks it to be read again.
- `useOfflineReading` keeps a TanStack Query observer on every read the session, the gear, the setlist and the stage view make, for as long as the app is open. The library then reads them again at each opening, at each change the live connection reports and after a cut, as it does for a read on screen. A loader written by hand for this first missed a change made between two openings, then lost its retry when two loads overlapped (measured by probe in `technical-validation-2026-12-24-0049.md`).
- The worker replaces its entry page only once the bundles are kept, and opens on what it holds after three seconds.

Verified with the same two runs on the new builds: the stage view and the setlist show in each case (measured).

## Eradication

**Type:** detection (level 4)

**Reference:** the commit adding this file.

`band-without-network.test.tsx` signs in, closes the app, cuts the network, then opens every screen behind the sign-in and compares each of its views with what it shows with the network. A new screen is walked as soon as its route exists, and one that reads something the phone does not hold fails.

```diff
-  return query.state.status === SUCCESS_STATUS && isQueryKeyPersisted(query.queryKey);
+  return query.state.data !== undefined && isQueryKeyPersisted(query.queryKey);
```

**Proof it can fail:** on its first run it refused the preload written by hand for this fix, which had missed one list:

```
FAIL  /setlists/setlist-1 asks for nothing the phone does not hold
AssertionError: expected [ '["setlists","list"]' ] to deeply equal []
```

**Similar instances:** `grep -rln "PersistQueryClientProvider" apps/*/site/src` finds pragma alone.
