---
date: 2026-12-31
introduced-at: conception
detected-at: production
severity: medium
related-pr: '#261'
fix-commits: [self]
eradication-kind: structure
eradication-paths: [packages/shared/realtime/browser/connect-while-read.adapter.ts, .oxlintrc.json, apps/pragma/site/src/lib/member-screen.setup.ts, apps/pragma/site/src/main.test.ts, scripts/screens/walk-screens.ts]
time-to-detect: 11 days
tags: [pragma, lambda, concurrency, websocket, tanstack-query, frontend, mobile]
zone: apps/pragma/site/src/main.tsx
recurs: none (forty-requests-at-a-ten-seat-function fills the same ten places, from one page that asked once per item; its read batch holds here, and the class is a page that keeps a connection it never uses)
---

# Pragma: ten tabs of the public page hold the ten places of the API instead of none

## User impact

On 2026-12-07 at 11:13:27, Paris time, a member came back to the page of the
concert. The API refused the batch of 9 reads his screen asked for. The
application asked again 1 s later.

| Moment | Seen | Expected |
| --- | --- | --- |
| 1.8 s after he comes back, replayed at 375 px with one guest added | "Inscrits (0)", the batch has just received a 503 (measured in the replay) | "Inscrits (1)", at the first call |
| 11:13:27 in production | 503 in 71 ms, then 200 about 1.1 s later (measured, Sentry `BORSOFR-Q`) | 200 at the first call |
| 09:20 to 11:10 that day | 158 of 163 calls come from ten public tabs (measured, Sentry traces) | 0 |

No visible loss is proven for this member. No guest signed up during his pause,
and he had left the page 0.71 s before the answer. Two calls were refused from
2026-11-06 to 2026-12-30, both on 2026-12-07 (measured, CloudWatch `Throttles`).

The busiest day of December was the 10th: 1,862 calls, at most 6 places held,
no refusal, about $0.0055 (computed from the CloudWatch durations, the cold
starts X-Ray holds and the public prices of Paris; the sockets and the database
are not counted). The cost was never the problem. The places were.

## Causal chain

- The API refuses the batch of 9 reads of the member.
  - because `pragma-prod-api` already runs ten calls, its maximum, and all ten are `GET /api/realtime/ticket`
    - because the phone held these ten requests while it slept and let them go within 21 ms, 1.1 s before the member's batch
      - because the ten live connections of the tabs fell together at 10:50:20, and each tab asks for a new ticket 1 s later
        - because each of the ten public tabs had opened a connection it does not use: `main.tsx` starts it on every page, and its two conditions are true there

          ```ts
          // main.tsx, on every address
          startLiveInvalidation();
          // live-invalidation.setup.ts
          client.getQueryData<SessionProbeResult>(authKeys.session())?.authenticated === true;
          document.visibilityState === VISIBLE;
          ```

          - because `main.tsx` already started a job of the members, `startTakeQueue()`, on every page
          - because the spec tied the connection to "a tab that is visible and signed in", while `/login`, `/recover` and `/vote` were already public
          - because `/` became the public page of the concert, and the connection stayed in `main.tsx`

**Trigger.** Ten tabs of `/`, loaded in Firefox for Android and never
displayed, with the session of the member. The phone sleeps, cuts their
connections and holds their requests. He wakes it and opens the application.
That Android's Doze mode held them is a hypothesis: lock the phone for 30
minutes with one public tab open, then read the length of its ticket in Sentry.

`ten-tabs.mjs`, in the folder of the kaizen, opens the application and ten
public tabs in one browser, cuts the network, then gives it back.

| | Tickets the application asks | Tickets the ten public tabs ask |
| --- | --- | --- |
| Before, on load, then when the network returns | 1, then 1 | 10, then 10 |
| After | 1, then 1 | 0, then 0 |

## Root cause of occurrence

*Thought `main.tsx` is where the jobs of the members go, and that waiting for
"signed in and visible" there means the band is on the screen. Actually
`main.tsx` runs at every address, all the tabs of a browser share the session,
and Firefox for Android says `visible` in a page it never displayed.* (Machine)

- [`main.tsx` at `d117a320b`](https://github.com/hugoleborso/borso.fr/blob/d117a320b/apps/pragma/site/src/main.tsx#L19) held the example, `startTakeQueue();`. The author of the connection added his line two lines below it.
- [The spec](https://github.com/hugoleborso/borso.fr/blob/bd45063e6/docs/features/pragma/live-invalidation/spec/spec.md#L25) said "A tab that is visible and signed in fetches a ticket and opens the socket."
- [Mozilla bug 1678103](https://bugzilla.mozilla.org/show_bug.cgi?id=1678103), open, and a run on an Android emulator: `visible` with a window of 0 by 0 for 2 min 46 s.

The counter-proof keeps both conditions true and moves the start alone under
`RequireSession`. The ten tabs ask for 0 tickets instead of 10, and the batch
passes.

## Detection failure causes

- **Technical review of 2026-11-04:** its row B07 looks for `useEffect` and passes a socket that "lives in a module started from main.tsx", whatever the page.
- **Visual validation of 2026-11-26:** it opened `/` signed in and read the address, the title and the width. A ticket changes none of them.
- **Local run:** the local API serves every call at once, so the eleventh succeeds.
- **AWS alarm:** `lambda-api.ts` alarms on `metricErrors`. A refused call counts in `Throttles`, and the alarm on it that forty-requests-at-a-ten-seat-function proposed never shipped.
- **Sentry:** `requestRealtimeTicket` answers `null` on a refusal and the tab asks again. The refusal of 07:24 told nobody, 3 h 49 before the second.

## Options

| Option | Seen at | Result |
| --- | --- | --- |
| A connection held by the read it updates | [RTK Query](https://redux-toolkit.js.org/rtk-query/usage/streaming-updates), which opens the socket with the cache entry and closes it with `cacheEntryRemoved` | Chosen for every application. A start from `main.tsx`, a store or `App.tsx` opens nothing on a page that reads nothing |
| `RequireSession` opens the connection | ours | Chosen for Pragma. The replay of 2026-12-07 goes from 1 refusal to 0 |
| Refuse in `main.tsx` and `App.tsx` the import of a start | oxlint `no-restricted-imports` | Dropped. It knows files by their name: `.adapter`, `.store` and a mounted component pass in Last Loop Lépin |
| Ask that the page was displayed, `innerWidth > 0` | the Mozilla bug | Not enough alone: a public page the member looks at still connects. Kept inside the chosen function |
| Give up the ticket after 10 s | `AbortSignal.timeout` | 13 refusals, 3 of them for the application |
| Draw the delay before the retry | [reconnecting-websocket](https://github.com/pladaria/reconnecting-websocket) | 1 refusal, as before: the phone lets everything go together |
| Close after 9 min without a gesture | ours, in production since 2026-12-23 | 1 refusal when the sleep starts sooner |
| 50 places instead of 10 | AWS Lambda | 0 refusals, and the 20 useless calls stay. It hides the cause |
| Leave it as it is | ours | 113 refusals on the version of 2026-12-30, 17 of them for the application |

## Countermeasure

`main.tsx` of Pragma starts nothing for the members. `RequireSession`, which
wraps their screens alone, calls `openMemberScreen`. It opens the live
connection, the reads of the band and the sending of the takes, and closes the
connection when the screen leaves.

**What still fails.** The limit stays at 10. A guest page makes one call of 1.4
to 2.4 s when the function sleeps, so a call can be refused from 11 guests in
the same two seconds, and each guest page asks again once, 1 s later. With 15
guests, about 20% of the draws leave a guest without the concert until he refreshes
(simulated from 36 production measures, no load test). The guests never came
near it: 7 places at most in December outside the two mornings of the ten tabs.

## Eradication

A site opens a connection through `connectWhileRead` alone. It takes the query
the messages update and opens while a mounted component reads it. oxlint refuses
`WebSocket` and `EventSource` in every file of every site and of
`packages/shared`. Banana Rush, Skull King, Archipel and Pragma open theirs
through it.

"Signed in" could still be written there, as `updates: authKeys.signedInAccount()`,
because the navigation bar reads the account on every page. The address of the
page now decides. `pnpm screens`, which CI runs on every changed site, opens each
screen at its address and refuses a connection on one its walk does not mark
`isLive`, whatever opened it. A walk that marks every screen is refused too.
`connectWhileRead` announces each opening, so a connection whose ticket the walk
does not grant is seen as well.

The same belief can be written as a read. A public page that repeats one every 5 s
for a signed-in member took the ten places again (replayed with ten tabs and ten
simulated places). oxlint, tsc, `main.test.ts` and the walk accepted it, for two
reasons. The walk opened `/` with the marker of a session and no session, so
`isSignedIn` was false there. And it looked at sockets alone.

- The walk opens each public page of Pragma after `/app`, in the same browser, so
  the application itself keeps the session. It refuses the page when its query
  cache does not read the member signed in.
- The walk lets the clock of the page pass, 4 minutes twice then 1 hour twice,
  while nobody touches it. A request to the API sent in two of the four waits is
  an exchange the page keeps, and a screen not marked `isLive` may keep none.

This observation found one defect in Last Loop Lépin. Before the race, its home
page read the standings every 2 s and showed none of them. The page of an archived
runner and the organiser page of a visitor did the same. The three now ask only
for what they show.

**Reference:** the commit adding this file.

```diff
- startLiveInvalidation();
+ connectWhileRead({ queryClient, updates: bandListKey('sessions') }, (connect) => …)
```

| Way | Run | Result |
| --- | --- | --- |
| a page that only knows the member is signed in | `packages/shared/realtime/browser/connect-while-read.adapter.test.ts` | refused |
| a page the phone loaded behind another | `packages/shared/realtime/browser/connect-while-read.adapter.test.ts` | refused |
| `new WebSocket` in `live-race.setup.ts` of Last Loop Lépin, started from `main.tsx` | `pnpm exec oxlint` | refused |
| The same in `live-race.adapter.ts` | `pnpm exec oxlint` | refused |
| The same in `live-race.store.ts`, bare, as `window.WebSocket` or as `EventSource` | `pnpm exec oxlint` | refused |
| `<LiveRace />` mounted in `App.tsx`, whose `ref` opens the socket | `pnpm exec oxlint` | refused |
| `new WebSocket` in `live-table.store.ts` of Banana Rush | `pnpm exec oxlint` | refused |
| `new WebSocket` in a file of `packages/shared` | `pnpm exec oxlint` | refused |
| `updates: []`, which every read matches | `pnpm exec tsc --noEmit` | refused |
| `updates: authKeys.signedInAccount()` in `live-race.store.ts` of Last Loop Lépin, started from `main.tsx` | `pnpm screens last-loop-lepin` | refused |
| `updates: editionKeys.current()`, which the navigation bar reads on every page too | `pnpm screens last-loop-lepin` | refused |
| `const { WebSocket: Socket } = globalThis`, which `no-restricted-globals` does not see | `pnpm screens last-loop-lepin` | refused |
| a socket opened in `main.tsx` of Pragma once `isSignedIn` and visible | `pnpm screens pragma` | refused |
| a read repeated every 5 s from `main.tsx` of Pragma for a signed-in member | `pnpm screens pragma` | refused |
| the same read every 5 min | `pnpm screens pragma` | refused |
| the same read held, and asked again as soon as it answers | `pnpm screens pragma` | refused |
| a read of the account repeated every second from `main.tsx` of Last Loop Lépin | `pnpm screens last-loop-lepin` | refused |
| a page that reads the member signed out | `scripts/screens/walk-screens.browser.test.ts` | refused |
| a walk that marks every screen, whatever the connection follows | `scripts/screens/screen-walk.core.test.ts` | refused |

**What the walk does not see.** A read repeated less than once an hour, one that
starts only after a gesture, and one kept on a screen marked `isLive`, where the
mark accepts every exchange. A read `main.tsx` starts for every page is still
refused, because it runs on the unmarked screens too.

**Similar instances:** `grep -rnE "new (window\.|globalThis\.)?(WebSocket|EventSource)\(" apps/*/site packages/shared --include=*.ts --include=*.tsx`
finds the shared function alone.
