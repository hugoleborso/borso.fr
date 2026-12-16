# Replay a finished edition's race from Archives

## Perspectives confronted

- [x] **Client / business** — the operator asked on 2026-12-16 to still see the previous edition's race mode once the next shotgun opens, reached through Archives, and ideally to replay it with a cursor.
- [x] **Product** — the operator approved the four mockups in [`mockups.html`](./mockups.html) on 2026-12-16 ("Construire ce replay"), including what the archive drops (follow, alerts, self-punch) and the `/archives/<edition>` address.
- [x] **Tech-lead** — every input already reaches the site through existing endpoints. The only structural change is moving the pure standings rules into `domain/`, which is what `domain/` is for, so no ADR.
- [x] **Developer** — the live screen derives everything from one instant, `raceClockMs`. The replay feeds it a cursor instead of the wall clock.
- [x] **Designer** — the mockups reuse the live screen's tokens and parts. The new parts are the archive banner and the replay bar.

## Why

The home page shows only the current edition. Once an organiser creates the next edition, the home page switches to its announcement and shotgun, and the previous race disappears from view. Archives keeps a podium and two CSV files, which do not tell the story of the race.

This feature is for spectators and runners who want to relive an edition, and for organisers who want to show it. It reuses the race screen they already know.

**Output metric.** People open past races. Measured by the operator asking runners after the next edition whether they replayed the last one. Not a CI gate.

**Input metrics.**
- The Archives card of a finished edition carries a "Replay the race" button that opens `/archives/<edition>`.
- On that page, moving the cursor changes the loop number, the runners in the race and the standings to the state at that instant.

## Result

The four screens in [`mockups.html`](./mockups.html), [rendered here](https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/jolly-cerf-t6qcuk/archived-race-replay/mockups.png).

1. Archives. Each finished edition card gains a primary "Replay the race" button above the two CSV buttons.
2. `/archives/<edition>`. The race screen of that edition (ticker, Map / Runners / Feed tabs, course card, runner focus card), opened paused at the end of the race. A dark banner on top carries "← Archives" and "Archive · <date>".
3. The replay bar, docked at the bottom above the bottom navigation on phones and at the bottom of the viewport from `md` up. It holds play/pause, the time label, a caption, the speeds x60, x300 and x900, and a slider.
4. The Runners tab at the cursor instant.

**Audience.** Public, like Archives and the live page. No sign-in.

## Use cases / edge cases

### Happy path

1. A visitor opens Archives while the 2027 shotgun is open. The 2026 card shows "Replay the race".
2. They tap it. The address becomes `/archives/lepin-2026`. The screen shows the final state: the ticker reads the last loop and the finisher count, the banner reads "Archive · <date>", the replay bar reads "End · HH:MM" with the play button.
3. They tap play. The cursor restarts from the race start and advances at x300 (five race minutes per real second). The banner reads "Replay · <date>". The button becomes pause.
4. While it plays, the ticker shows the loop at the cursor, the countdown to the next top and the runners still in the race. Map markers move. The Runners tab ranks the field as it stood at that instant. The Feed tab lists only events up to the cursor.
5. They drag the slider. The cursor follows the thumb and the screen recomputes.
6. The cursor reaches the end. Playback stops and the button returns to play.

### Behaviours, each with its evidence

- B1. A finished edition's Archives card links to `/archives/<slug>` through "Replay the race". Evidence: component test on `ArchivedEditionCard`, browser pass.
- B2. `/archives/<slug>` parses to the `archived-race` route with that slug, and `/archives` still parses to `archives`. Evidence: `route.core.test.ts`.
- B3. The page opens paused at the replay end. Its standings equal the server's final standings. Evidence: core test on the replay view, browser pass on a `race-finished` seed.
- B4. The replay end is the instant the live screen already freezes a finished race on (`selectRaceClockMs` with `isOver`). The replay start is the edition's `startsAt`. Evidence: core test.
- B5. At any cursor instant T before the end, the standings are `computeStandings` run on the punches finished at or before T, the manual withdrawals decided at or before T, `now = T` and the edition treated as live. Evidence: core test, including a runner out at loop 2 shown in race at loop 1.
- B6. The slider has one tick per loop start, labelled with the loop number, and one diamond per elimination. An elimination sits at its manual decision instant, or else at the top that closed the loop the runner missed. Evidence: core test.
- B7. The time label reads "Loop N · HH:MM" before the end and "End · HH:MM" at the end. The caption names the latest elimination at or before the cursor ("Carla out after loop 2"), the finishers at the end ("Alice, last one standing after 5 loops"), or "Start" when nothing happened yet. Evidence: core test, browser pass.
- B8. Play advances the cursor by speed × real elapsed time. Speeds are x60, x300 (default) and x900. Reaching the end stops playback. Play at the end restarts from the start. Evidence: core test on the playback arithmetic, browser pass.
- B9. The banner reads "Archive · <date>" at the end and "Replay · <date>" elsewhere, with a link back to `/archives`. Evidence: browser pass.
- B10. The archive page shows no follow star, no followed-runners strip, no follow sheet, no push alert toggle, no self-punch, no correction banner and no race-over CSV banner. Picking a runner still focuses them. Evidence: browser pass.
- B11. The archive page never polls. Its queries load once. Evidence: browser pass on the network log.
- B12. The API answers exactly as before. Evidence: every existing ranking test passes, moved next to the rules they test.
- B13. Every visible string exists in French and English. Evidence: i18n key check.
- B14. The page fits 375 px wide, with the replay bar above the bottom navigation. Evidence: browser pass at 375 px.

### Edge cases

- An edition with no punch. The replay runs, everyone is in the race until the first top, then out as did-not-start.
- A slug that is not a finished edition, or unknown. The page shows "This edition is not in the archives" with a link to Archives.
- A runner reinstated or a punch voided after the race. The replay uses the final, corrected data. History of corrections is not replayed.

### Error cases

- An endpoint fails. The page shows the same "server unreachable" card as the live page.

## Questions, Options and Decisions

| Question | Options | Decision (date) |
| --- | --- | --- |
| Where are the standings at T computed? | A new API parameter `?at=`; a server timeline of snapshots; the client, from data it already loads | The client, with the server's rules moved to `domain/`. A request per cursor step would send thousands of requests per replay; a snapshot timeline grows with runners × events. (2026-12-16) |
| What does the last frame show? | The client recomputation; the server's final standings | The server's final standings, so the end matches Archives and the CSV exactly. (2026-12-16) |
| How does playback tick without `useEffect`? | An effect with `requestAnimationFrame`; an external store | An external store module with its own interval, subscribed only while playing (`docs/standards/07-state-and-effects.md`). (2026-12-16) |
| Where does the replay live? | Inside the live page behind a flag; its own route | Its own route `/archives/<slug>`. The live page stays unchanged. (2026-12-16) |

**Out of scope.** The cursor position in the URL, sharing a moment, replaying a live edition, any new endpoint, the relay member who ran each loop at the cursor (the events payload does not carry it, so the relay row keeps the final name), replaying corrections.

## Architectural choices

No decision here needs an ADR. Moving pure rules into `domain/` follows the app's existing layout.

## Changes

### Types / domain model

```ts
// domain/standings.types.ts, shared by the API and the site.
interface StandingsEdition {
  readonly slug: string;
  readonly startsAt: Date;
  readonly endsAt: Date;
  readonly intervalMinutes: number;
  readonly status: 'setup' | 'live' | 'finished';
}
interface StandingsPunch {
  readonly runnerSlug: string;
  readonly loopIndex: number;
  readonly finishedAt: Date;
  readonly voidedAt: Date | null;
  readonly ranByAccountId: string | null;
}
interface StandingsWithdrawal { readonly runnerSlug: string; readonly outAtLoop: number; readonly reason: 'late' | 'manual' }
// computeStandings<Runner extends { readonly slug: string }>(...) returns Standings<Runner>.

// site, the replay.
interface ReplayBounds { readonly startMs: number; readonly endMs: number }
interface ReplayMark { readonly kind: 'loop-start' | 'elimination'; readonly atMs: number; readonly loopIndex: number }
interface ReplayPlayback { readonly isPlaying: boolean; readonly anchorReplayMs: number; readonly anchorWallMs: number; readonly speed: 60 | 300 | 900 }
```

### Database changes

None.

### Files to change

`git diff --stat` on the branch lists them. The layers are the domain standings rules and their moved tests, the API imports that now read them from `domain/`, a site route, its core and a playback store, the Archives card, i18n and the app vocabulary.

### Test strategy

- Core tests on the moved standings rules (the existing tests, moved).
- Core tests on the replay view (bounds, marks, standings at T, caption, playback arithmetic) at 100% coverage.
- `route.core.test.ts` for the new route.
- `/visual-validation` on a `race-finished` seed for B1, B3, B7 to B11 and B14.
- `/technical-validation` on the diff.

## Production strategy

### Analytics

No new event. The page reads public endpoints the live page already reads.

### Zero-defect strategy

No new error class. A failed endpoint shows the existing unreachable card.
