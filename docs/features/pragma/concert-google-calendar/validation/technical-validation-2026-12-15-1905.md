# Technical validation — Add the next concert to Google Calendar

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1 change, no plan by design)
- Branch: claude/zealous-brahmagupta-ybusxf
- Base: d4e5fea9c94e3e77339d77cda10b449c095a1bc4
- Run at: 2026-12-15T19:20:48Z
- Round: 1
- Reviewed: f2faf6dfbbcb0e95001a8d1316ca5a82291d95cc
- Touched workspaces: @borso-app/pragma

The spec is in the short form (numbered behaviour bullets under *What a visitor sees* and *The prefilled event*, plus *Out of scope*). Categories A and D are built from bullets 1 to 7 and the files come from the diff. No merge commit sits above the base.

1 use case routed to /visual-validation; out of scope for this report. That is bullet 4 (no overflow from 375 px, the two calendar buttons wrapping together, the second bottom-bar row after the sign-up, the bottom space). The breakpoint switch of bullet 1 is also a running-browser claim and is routed the same way.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 1 | A Google Calendar button sits beside the calendar file button, before and after the sign-up | apps/pragma/site/src/components/organisms/ConcertSignUpCard.tsx:143-148, 166, 179 | `<div className={CALENDAR_GROUP_CLASS}>` `{googleCalendarLink}` `{calendarLink}`; both branches of `actions` render `{calendarLinks}` | PASS |
| A02 | 1 | Reads "Google" below 1024 px and "Google Agenda" / "Google Calendar" from 1024 px | ConcertSignUpCard.tsx:48-49, 136-139; no `--breakpoint-lg` override in `apps/pragma/site/src`, so `lg` is Tailwind's 1024 px | `const GOOGLE_SHORT_LABEL_CLASS = 'lg:hidden';` `<span className={CALENDAR_LABEL_CLASS}>{t('concerts.googleCalendar')}</span>` with `CALENDAR_LABEL_CLASS = 'max-lg:sr-only'` | PASS |
| A03 | 1 | Tooltip "Ajouter à Google Agenda" / "Add to Google Calendar"; every text through i18n | ConcertSignUpCard.tsx:133; fr.json:1164-1166; en.json:1164-1166 | `title={t('concerts.addToGoogleCalendar')}`; `"addToGoogleCalendar": "Ajouter à Google Agenda"`; `"addToGoogleCalendar": "Add to Google Calendar"` | PASS |
| A04 | 2 | A tap opens Google's new-event page in a new tab | ConcertSignUpCard.tsx:128-131; apps/pragma/site/src/components/atoms/ButtonAnchor.tsx:14, 31 | `href={buildGoogleCalendarUrl(concert)}` with no `opensInPlace`; `{...(opensInPlace ? {} : NEW_TAB_ATTRIBUTES)}` with `target: '_blank', rel: 'noreferrer noopener'` | PASS |
| A05 | 3 | The calendar file button keeps its behaviour | ConcertSignUpCard.tsx:113-124; apps/pragma/api/src/concert-registrations/concert-calendar.core.ts:29-30 | `href={buildConcertCalendarUrl(API_BASE, concert.sessionId)}` `opensInPlace`; `event.endDate = ICAL.Time.fromJSDate(computeConcertEnd(input.date), IS_UTC);` `event.summary = describeConcertSummary(input.venue);` (same values as the removed local helpers) | PASS |
| A06 | 4 | Layout from 375 px, buttons wrap together, second row after sign-up, bottom space | ConcertTicket.tsx:51; ConcertsLandingPage.tsx:47 | `fixed inset-x-0 bottom-0 z-10 flex flex-wrap gap-2.5 …`; `pb-44` | routed to /visual-validation |
| A07 | 5 | URL is `https://calendar.google.com/calendar/render?action=TEMPLATE` with `text`, `dates`, and `location`/`details` when present | apps/pragma/site/src/routes/concerts/concert-ticket.core.ts:19, 77-87 | `action: 'TEMPLATE', text: describeConcertSummary(concert.venue), dates: …`; `if (concert.venue !== null) query.set('location', concert.venue);` `if (concert.message !== null) query.set('details', concert.message);` | PASS |
| A08 | 6 | Same summary, start, two-hour end, venue, message as the file; one rule in `domain/` for summary and end | apps/pragma/domain/concert-calendar-event.core.ts:7-13; concert-ticket.core.ts:4; concert-calendar.core.ts:1 | `return venue === null ? BAND_NAME : \`${BAND_NAME} · ${venue}\`;` `return new Date(start.getTime() + CONCERT_CALENDAR_EVENT_HOURS * MILLISECONDS_PER_HOUR);`; both sides `import { computeConcertEnd, describeConcertSummary } from '@domain/concert-calendar-event.core';` | PASS |
| A09 | 7 | `dates` is `YYYYMMDDTHHMMSSZ/YYYYMMDDTHHMMSSZ` in UTC | concert-ticket.core.ts:20-21, 73-75 | `const ISO_SEPARATORS = /[-:]/g;` `const ISO_MILLISECONDS = /\.\d{3}/;` `return date.toISOString().replace(ISO_SEPARATORS, '').replace(ISO_MILLISECONDS, '');` | PASS |
| A10 | Out of scope | No Google sign-in, no Calendar API, no Outlook link | `grep -rn "googleapis\|accounts.google" apps/pragma/site/src apps/pragma/api/src` | only `fcm.googleapis.com` in pre-existing push observability tests | PASS |
| A11 | Intro | The members' app at `/app` is untouched | `grep -rn ConcertSignUpCard apps/pragma` | only imported by `site/src/routes/concerts/ConcertsLandingPage.tsx:9` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the ten changed source and test files | no output, exit 0 | PASS |
| B02 | knip clean | `pnpm exec knip --workspace apps/pragma` | no output, exit 0 | PASS |
| B03 | No abbreviations / 1-letter locals | read changed files in full | none found; `formatGoogleCalendarTime`, `computeConcertEnd`, `describeConcertSummary` name their result | PASS |
| B04 | Magic numbers and strings are named | read changed files | `GOOGLE_CALENDAR_TEMPLATE_URL`, `ISO_SEPARATORS`, `ISO_MILLISECONDS`, `CONCERT_CALENDAR_EVENT_HOURS`, `MILLISECONDS_PER_HOUR`, `BAND_NAME`; `'TEMPLATE'` is the parameter value Google's API names, inline beside its key | PASS |
| B05 | No `any`, assertions only `as const` / `as unknown` | `grep -nP '\bany\b\|\bas [A-Z]'` on changed source files | none found | PASS |
| B06 | `noUncheckedIndexedAccess` | read changed files | no array index access added | PASS |
| B07 | `useEffect` is a smell | `grep -nE '\buseEffect\('` on changed files | none found | PASS |
| B08 | Standards checklist: "`reviewer` checks that a limit or a rule written in a site does not restate one the API enforces under another name" (02) | read in full | the two-hour end and the summary moved from `concert-calendar.core.ts` to `domain/concert-calendar-event.core.ts:7-13`, which both sides import | PASS |
| B09 | Standards checklist: "the choice between `.core.ts` and `.utils.ts`" (02) | read in full | `concert-calendar-event.core.ts` holds the band's concert summary and length, terms the band recognises | PASS |
| B10 | Standards checklist: verb table, "a `build…` … returns what its verb says" (01) | read in full | `buildGoogleCalendarUrl(concert: GoogleCalendarEvent): string` returns the URL it names (concert-ticket.core.ts:77) | PASS |
| B11 | Standards checklist: "a definition in a `VOCABULARY.md` … still true" (01) | read `apps/pragma/VOCABULARY.md` § Concert calendar file | "Lives in: `api/src/concert-registrations/` (`concert-calendar.core.ts`)" still holds for the `.ics` file | PASS |
| B12 | Standards checklist: "a derived type is derived" (03) | read in full | `GoogleCalendarEvent` (concert-ticket.core.ts:67-71) names the three fields the function reads; the call site at ConcertSignUpCard.tsx:129 passes `UpcomingConcert`, which `tsc` checks structurally, so it mirrors no row or response | PASS |
| B13 | Standards checklist: "a comment documents something the code cannot say" (01) | read in full | no comment added besides the `@FollowsBlueprint core-decision` marker | PASS |
| B14 | Standards checklist: "a key's dotted path names the screen and the element" (09) | en.json / fr.json:1164-1166 | `concerts.googleCalendarShort`, `concerts.googleCalendar`, `concerts.addToGoogleCalendar`, beside the existing `concerts.calendarShort`, `concerts.addToCalendar` | PASS |
| B15 | Standards checklist: "no new … button label explains the interface" (05) | read in full | labels "Google" / "Google Agenda", tooltip "Ajouter à Google Agenda", parallel to the existing calendar button | PASS |
| B16 | Standards checklist: "a test name states the behaviour and the condition" (10) | read the four new tests | e.g. "leaves the location and the details out of the Google Calendar event when the concert has none" | PASS |
| B17 | Standards checklist: "a size in the page's flow is built on `svh`, never `dvh`" (08) | ConcertsLandingPage.tsx:47, a line this branch edits | `<main className="flex min-h-dvh flex-col bg-paper px-4 pt-3.5 pb-44 …">`; Introduced: pre-existing (the branch changed only `pb-28` to `pb-44` on this line); Fix size: one line (`min-h-svh`) | FAIL (non-blocking) |
| B18 | Blueprint marker | `.claude/skills/blueprint/blueprint-index.md` row `core-decision` | `// @FollowsBlueprint core-decision` on a pure function taking values and returning a value (concert-calendar-event.core.ts:6) | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma exec vitest run --project core --changed d4e5fea9c94e3e77339d77cda10b449c095a1bc4 --coverage --reporter=verbose` | 0 (87 files, 546 tests; ran `domain/concert-calendar-event.core.test.ts`, `api/src/concert-registrations/concert-calendar.core.test.ts`, `site/src/routes/concerts/concert-ticket.core.test.ts`, `site/src/routes/concerts/ConcertsLandingPage.test.tsx`, `site/src/i18n/i18n-parity.core.test.ts`; 100% on the three gated files) | PASS |
| C02 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:e2e --changed d4e5fea9c94e3e77339d77cda10b449c095a1bc4 --reporter=verbose` (diff touches `api/` and `domain/`) | 0 (53 files, 580 tests, including `api/src/concert-registrations/concert-registrations.controller.test.ts`, which hits `GET /api/concert-registrations/concerts/:sessionId/calendar` → 200) | PASS |
| C03 | @borso-app/pragma | `scripts/mutate-changed.sh d4e5fea9c94e3e77339d77cda10b449c095a1bc4 apps/pragma` | 0 (132 mutants killed, 0 survived; `concert-calendar.core.ts` 13, `concert-calendar-event.core.ts` 8, `i18n-parity.core.ts` 43, `concert-ticket.core.ts` 68) | PASS |
| C04 | @borso-app/pragma | every `*.utils.ts` has a sibling test | no `*.utils.ts` in the diff; the workspace has `test:core` | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 1: a Google Calendar button is offered before the sign-up, with its name and tooltip | `it('offers the concert as a prefilled Google Calendar event, opened in a new tab', …)` at apps/pragma/site/src/routes/concerts/ConcertsLandingPage.test.tsx:130; `const google = await screen.findByRole('link', { name: 'Google Calendar' });` `expect(google.getAttribute('title')).toBe('Add to Google Calendar');` (:132-133) | PASS |
| D02 | 1: the button is offered after the sign-up too | **structural:** both branches render one shared `calendarLinks` group (ConcertSignUpCard.tsx:143-148, 166, 179), and `it('shows a concert already signed up for in this browser as done', …)` asserts the group after the sign-up with `expect(screen.getByRole('link', { name: 'Calendar' })).toBeTruthy();` (ConcertsLandingPage.test.tsx:297). Probe: replacing `{calendarLinks}` with `{null}` in the registered branch turned that test red; removing the Google link from the group turns D01 red | PASS |
| D03 | 1: "Google" below 1024 px, "Google Agenda" from 1024 px | routed to /visual-validation | routed to /visual-validation |
| D04 | 1: every text goes through i18n in both locales | `it('the shipped catalogs are in parity', …)` and `it('leaves the shipped catalogs with only the entries identical by design', …)` in apps/pragma/site/src/i18n/i18n-parity.core.test.ts; the exemption `{ key: 'concerts.googleCalendarShort', readsTheSameBecause: 'a brand name, never translated' }` (:61) | PASS |
| D05 | 2: opens in a new tab | ConcertsLandingPage.test.tsx:137 `expect(google.getAttribute('target')).toBe('_blank');` | PASS |
| D06 | 2: prefilled with the same event the file holds | `it('prefills a Google Calendar event with the summary, the two-hour slot in UTC, the venue and the message', …)` at apps/pragma/site/src/routes/concerts/concert-ticket.core.test.ts:73; `expect(Object.fromEntries(url.searchParams)).toStrictEqual({ action: 'TEMPLATE', text: 'pragma · Le Pop In', dates: '20261220T193000Z/20261220T213000Z', location: 'Le Pop In', details: 'Entrée libre' });` (:82-88) | PASS |
| D07 | 3: the calendar file button keeps its behaviour | `it('offers the concert as a calendar file, opened in place', …)` at ConcertsLandingPage.test.tsx:120, `expect(calendar.getAttribute('target')).toBeNull();` (:127); `it('writes one event that starts at the concert, lasts two hours, and is named after the band and the venue', …)` in apps/pragma/api/src/concert-registrations/concert-calendar.core.test.ts | PASS |
| D08 | 4: no overflow at 375 px, buttons wrap together, second row after sign-up, bottom space | routed to /visual-validation | routed to /visual-validation |
| D09 | 5: base URL and `action=TEMPLATE` | concert-ticket.core.test.ts:81 `expect(\`${url.origin}${url.pathname}\`).toBe('https://calendar.google.com/calendar/render');` and ConcertsLandingPage.test.tsx:134-136 `toMatch(/^https:\/\/calendar\.google\.com\/calendar\/render\?action=TEMPLATE&/)` | PASS |
| D10 | 5: `location` and `details` only when present | `it('leaves the location and the details out of the Google Calendar event when the concert has none', …)` at concert-ticket.core.test.ts:91; `toStrictEqual({ action: 'TEMPLATE', text: 'pragma', dates: '20261220T193000Z/20261220T213000Z' })` (:95-99) | PASS |
| D11 | 6: summary `pragma · <venue>` or `pragma` | `it('names the band and the venue when the venue is known', …)` apps/pragma/domain/concert-calendar-event.core.test.ts:5 `expect(describeConcertSummary('Le Pop In')).toBe('pragma · Le Pop In');`; `it('names the band alone when the venue is unknown', …)` :9 `expect(describeConcertSummary(null)).toBe('pragma');` | PASS |
| D12 | 6: end two hours after the start | `it('ends the concert two hours after it starts, since sessions store no end', …)` concert-calendar-event.core.test.ts:15 `.toBe('2026-12-20T21:30:00.000Z')` | PASS |
| D13 | 6: one rule in `domain/` for both, so they cannot drift | **structural:** concert-ticket.core.ts:4 and concert-calendar.core.ts:1 both import `computeConcertEnd, describeConcertSummary` from `@domain/concert-calendar-event.core`; neither keeps a local copy | PASS |
| D14 | 7: `dates` in `YYYYMMDDTHHMMSSZ/…` UTC form | concert-ticket.core.test.ts:85 `dates: '20261220T193000Z/20261220T213000Z'` | PASS |
| D15 | 7: right hour whatever the visitor's time zone | **structural:** `date.toISOString()` (concert-ticket.core.ts:74) always formats in UTC, independent of the runtime zone | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep state? | `git diff <base>...HEAD -- '*.service.ts' '*.repository.ts' '*.controller.ts'` prints 0 lines; `grep -nE '^(let\|const) [a-zA-Z]+ = new (Map\|Set)\|^let '` on the three changed core files finds nothing; module-level additions are `const` strings, regexes and numbers | PASS |

## Blocking findings

- none

## Non-blocking findings

- B17 — `min-h-dvh` on the page's `<main>` at ConcertsLandingPage.tsx:47, a line this branch edits, sizes the flow on the toolbar-following unit; `min-h-svh` is the one-line fix.

## Notes

- Bullet 4 and the 1024 px label switch of bullet 1 are left to /visual-validation. The diff changes the bottom bar from wrapping only at `ticket-split` to wrapping at every width (ConcertTicket.tsx:51), the sign-up button from `w-full` to `flex-1` (ConcertSignUpCard.tsx:40), and the bottom padding from `pb-28` to `pb-44` (ConcertsLandingPage.tsx:47). Does the 375 px bar before the sign-up keep "Je viens !" and the two calendar buttons on one row, as the spec's "after the sign-up … a second row" implies only the registered state wraps?
- `buildGoogleCalendarUrl` calls `new Date(concert.date).toISOString()`, which throws a `RangeError` on an unparseable date and would take the whole sign-up card down with it. The API serialises a stored timestamp, so no failing input is known. Is `UpcomingConcert.date` guaranteed by a schema on the client side?

## Verdict: PASS
