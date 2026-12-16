# Technical validation — Add the next concert to Google Calendar or the device's calendar

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1 change, no plan by design)
- Branch: claude/zealous-brahmagupta-ybusxf
- Base: f2faf6dfbbcb0e95001a8d1316ca5a82291d95cc
- Run at: 2026-12-16T01:27:25Z
- Round: 1
- Reviewed: 948d96061fa451e8ec375b78be1bd3201b3bdd1d
- Touched workspaces: @borso-app/pragma

The spec is in the short form: numbered behaviour bullets 1 to 10 under *What a visitor sees* and *The prefilled Google event*, plus *Out of scope*. Categories A and D are built from those bullets and the files come from the diff. The base is the `Reviewed:` SHA of the earlier report `technical-validation-2026-12-15-1905.md`, so this round covers the amended spec (one menu instead of two buttons, device-named native calendar, Instagram link). Bullets 8 to 10 are carried by code that predates the base and that this diff does not touch; their rows quote it as it stands at HEAD. No merge commit sits above the base.

5 use cases routed to /visual-validation; out of scope for this report. They are: the "Agenda" label from 1024 px and the icon alone below (bullet 1), the menu opening above the button and each choice drawing its icon (bullet 2), a tap outside or Escape closing the menu and opening nothing (bullet 5), the Instagram logo at the top right across from the pragma logo (bullet 6), and no overflow from 375 px with a one-row bottom bar (bullet 7).

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 1 | One calendar button where it was, before and after the sign-up | apps/pragma/site/src/components/organisms/ConcertSignUpCard.tsx:102, 120, 133 | `const calendarMenu = <CalendarChoiceMenu concert={concert} />;`; both branches of `actions` end with `{calendarMenu}` | PASS |
| A02 | 1 | Reads "Agenda" / "Calendar" from 1024 px, icon alone below | apps/pragma/site/src/components/organisms/CalendarChoiceMenu.tsx:22-26, 34-39 | `'… max-lg:w-14 max-lg:px-0 lg:px-6'`; `const TRIGGER_TEXT_CLASS = 'max-lg:sr-only';`; `icon: 'calendar', text: t('concerts.calendarShort')` | routed to /visual-validation |
| A03 | 1 | Accessible name and tooltip "Ajouter à mon calendrier" / "Add to my calendar" | apps/pragma/site/src/components/molecules/Menu.tsx:69-70; CalendarChoiceMenu.tsx:42; fr.json:1164 | `aria-label={label}` `render={(buttonProps) => <button {...buttonProps} title={label} />}`; `label={t('concerts.addToCalendar')}`; `"addToCalendar": "Ajouter à mon calendrier"` | PASS |
| A04 | 2 | Tap opens a menu above the button | CalendarChoiceMenu.tsx:44; Menu.tsx:78 | `placement="top end"`; `placement={placement}` | routed to /visual-validation |
| A05 | 2 | First choice "Google Agenda" / "Google Calendar" with the Google logo | CalendarChoiceMenu.tsx:47-51; InterfaceGlyphs.tsx:327-333; fr.json:1165 | `label: t('concerts.googleCalendar'), icon: 'google',`; `google: ( <path fill="currentColor" …`; `"googleCalendar": "Google Agenda"` | PASS |
| A06 | 2 | Second choice named and drawn after the device: Apple on iPhone/iPad/Mac, Outlook on Windows, phone calendar on Android, `.ics` file with download icon elsewhere | apps/pragma/site/src/routes/concerts/calendar-choice.core.ts:8-24, 26-38; CalendarChoiceMenu.tsx:31-33, 54-55; fr.json:1166-1171 | `['iPhone', 'apple'], ['iPad', 'apple'], ['iPod', 'apple'], ['Mac', 'apple'], ['Windows', 'outlook'], ['Android', 'phone'],`; `?? FALLBACK_NATIVE_CALENDAR` (`'file'`); `apple: 'apple', outlook: 'calendar', phone: 'calendar', file: 'download'`; `"apple": "Calendrier Apple", "outlook": "Outlook", "phone": "Agenda du téléphone", "file": "Fichier agenda (.ics)"` | PASS |
| A07 | 3 | "Google Agenda" opens Google's new-event page in a new tab | CalendarChoiceMenu.tsx:50-51; apps/pragma/site/src/components/molecules/menu-entry.utils.ts:10-13, 16-18 | `href: buildGoogleCalendarUrl(concert), opensInNewTab: true,`; `target: '_blank', rel: 'noreferrer noopener',`; `return entry.opensInNewTab ? { href: entry.href, ...NEW_TAB_TARGET } : { href: entry.href };` | PASS |
| A08 | 4 | The device's calendar opens the concert's `.ics` in the same tab | CalendarChoiceMenu.tsx:57-58; menu-entry.utils.ts:18; no `RouterProvider` in `apps/pragma/site/src` (grep), so react-aria follows the anchor natively rather than client-routing `/api/…` | `href: buildConcertCalendarUrl(API_BASE, concert.sessionId), opensInNewTab: false,`; `: { href: entry.href }` | PASS |
| A09 | 5 | Tap outside or Escape closes the menu and opens nothing | Menu.tsx:65-103 (react-aria `MenuTrigger` + `Popover`) | `<MenuTrigger>` … `<Popover aria-label={label} placement={placement} …>` | routed to /visual-validation |
| A10 | 6 | Header shows the Instagram logo, opens `https://www.instagram.com/pragma.musik/` in a new tab, accessible name "pragma sur Instagram" / "pragma on Instagram" | apps/pragma/site/src/routes/concerts/ConcertsLandingPage.tsx:16, 52-64; fr.json:1136; en.json:1136 | `const PRAGMA_INSTAGRAM_URL = 'https://www.instagram.com/pragma.musik/';`; `target="_blank"` `rel="noreferrer noopener"` `aria-label={t('concerts.instagram')}`; `<Icon name="instagram" size="lg" />`; `"instagram": "pragma sur Instagram"` | PASS |
| A11 | 6 | Logo at the top right across from the pragma logo | ConcertsLandingPage.tsx:52 | `<header className="flex items-center justify-between">` | routed to /visual-validation |
| A12 | 7 | From 375 px no overflow, bottom bar keeps one row | apps/pragma/site/src/components/organisms/ConcertTicket.tsx:50-52; ConcertSignUpCard.tsx:35 | `'fixed inset-x-0 bottom-0 z-10 flex gap-2.5 …'` (no `flex-wrap` below `ticket-split:`); `'min-h-14 w-full ticket-split:w-auto …'` | routed to /visual-validation |
| A13 | 8 | URL `https://calendar.google.com/calendar/render?action=TEMPLATE` with `text`, `dates`, and `location`/`details` when present | apps/pragma/site/src/routes/concerts/concert-ticket.core.ts:19, 77-87 | `action: 'TEMPLATE', text: describeConcertSummary(concert.venue), dates: …`; `if (concert.venue !== null) query.set('location', concert.venue);` `if (concert.message !== null) query.set('details', concert.message);` | PASS |
| A14 | 9 | Same summary, start, two-hour end, venue and message as the file; one rule in `domain/` for summary and end | apps/pragma/domain/concert-calendar-event.core.ts:6-13; concert-ticket.core.ts:4; apps/pragma/api/src/concert-registrations/concert-calendar.core.ts:1, 29-32 | `return venue === null ? BAND_NAME : \`${BAND_NAME} · ${venue}\`;`; both sides `import { computeConcertEnd, describeConcertSummary } from '@domain/concert-calendar-event.core';`; `if (input.venue !== null) event.location = input.venue;` `if (input.message !== null) event.description = input.message;` | PASS |
| A15 | 10 | `dates` is `YYYYMMDDTHHMMSSZ/YYYYMMDDTHHMMSSZ` in UTC | concert-ticket.core.ts:20-21, 73-75 | `const ISO_SEPARATORS = /[-:]/g;` `const ISO_MILLISECONDS = /\.\d{3}/;` `return date.toISOString().replace(ISO_SEPARATORS, '').replace(ISO_MILLISECONDS, '');` | PASS |
| A16 | Out of scope | No Google sign-in or Calendar API, no Outlook web link | diff of `apps/` | the only Google URL added is the `render?action=TEMPLATE` link; no `googleapis`, no `outlook.live.com` / `outlook.office.com` in the diff | PASS |
| A17 | Intro | Members' app at `/app` untouched | `grep -rn CalendarChoiceMenu apps/pragma/site/src` | only `ConcertSignUpCard.tsx`, itself only rendered by `routes/concerts/ConcertsLandingPage.tsx` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 12 changed `.ts`/`.tsx` files | no output, exit 0 | PASS |
| B02 | knip clean | `pnpm exec knip --workspace apps/pragma` | no output, exit 0; the removed keys `googleCalendarShort` / `addToGoogleCalendar` and the dropped `ButtonAnchor` import leave nothing dangling | PASS |
| B03 | No abbreviations / 1-letter locals; names describe the result | read changed files in full | none found; `selectNativeCalendar`, `NATIVE_CALENDAR_BY_DEVICE`, `CalendarChoiceMenu`, `MenuTriggerLook` | PASS |
| B04 | Magic numbers and strings are named | read changed files in full | `PRAGMA_INSTAGRAM_URL`, `FALLBACK_NATIVE_CALENDAR`, `NEW_TAB_TARGET`, `TRIGGER_CLASS`, `TRIGGER_TEXT_CLASS`, `MORE_TRIGGER` | PASS |
| B05 | No `any`, assertions only `as const` / `as unknown` | `grep -nP '\bany\b\|\bas (?!const\|unknown)[A-Za-z]'` on changed files | only import aliases (`Button as MenuButton`, Menu.tsx:3-5) and test titles containing "as"; no assertion | PASS |
| B06 | `noUncheckedIndexedAccess` | read changed files | `const [google, file] = screen.getAllByRole('menuitem');` then `google?.` / `file?.` (ConcertsLandingPage.test.tsx:127-137); lookups go through `Map.get(…) ??` (calendar-choice.core.ts:21-22) and `satisfies Record<NativeCalendar, …>` tables | PASS |
| B07 | `useEffect` is a smell | `grep -nE '\buseEffect\('` on changed files | none found (exit 1). The device is read once through `useState(() => selectNativeCalendar(navigator.userAgent, navigator.maxTouchPoints))` (CalendarChoiceMenu.tsx:31-33), as `PasskeysCard.tsx:30` already does | PASS |
| B08 | Standards checklist (01): "a definition in a `VOCABULARY.md` … still true" | read `apps/pragma/VOCABULARY.md` § Concert calendar file | `The \`.ics\` file of one upcoming concert that a visitor of the **concert sign-up page** opens with "Ajouter à mon calendrier"` at apps/pragma/VOCABULARY.md:201-202. "Ajouter à mon calendrier" now opens the choice menu; the file is opened by the device-named entry ("Calendrier Apple", "Outlook", "Agenda du téléphone", "Fichier agenda (.ics)"). Introduced: this branch; Fix size: one line | FAIL (non-blocking) |
| B09 | Standards checklist (01): verb table, "a `build…` … or `select…` returns what its verb says" | read in full | `selectNativeCalendar(userAgent, maxTouchPoints): NativeCalendar` returns the one option the device rule chooses (calendar-choice.core.ts:20) | PASS |
| B10 | Standards checklist (01): "a boolean name is not negated" | read in full | `opensInNewTab` (Menu.tsx:25) is positive | PASS |
| B11 | Standards checklist (01): "a comment documents something the code cannot say" | read in full | no comment added besides `@FollowsBlueprint` and `@Feature` markers | PASS |
| B12 | Standards checklist (01): "a file name says what the file holds" | read in full | `calendar-choice.core.ts` holds the calendar choice; `menu-entry.utils.ts` holds the menu-entry target; `CalendarChoiceMenu.tsx` is the menu | PASS |
| B13 | Standards checklist (02): "a limit or a rule written in a site does not restate one the API enforces" | read in full | the summary and two-hour end stay in `domain/concert-calendar-event.core.ts`; the new site code only picks a label and an icon | PASS |
| B14 | Standards checklist (02): "the choice between `.core.ts` and `.utils.ts`" | read in full | `calendar-choice.core.ts` decides which calendar a concert visitor is offered (product rule); `menu-entry.utils.ts` maps a generic menu entry to react-aria props (no product term) | PASS |
| B15 | Standards checklist (03): "a derived type is derived" | read in full | `MenuEntryTarget` (menu-entry.utils.ts:3-8) is written by hand beside react-aria's `MenuItemProps`; it mirrors no row, body or API response, which is what the bullet names | PASS |
| B16 | Standards checklist (05): "a route composes organisms and owns no layout primitive" | ConcertsLandingPage.tsx, read in full | `<header className="flex items-center justify-between">` and a hand-built `<a href={PRAGMA_INSTAGRAM_URL} target="_blank" rel="noreferrer noopener" … className={iconButtonVariants()}>` at ConcertsLandingPage.tsx:52-64. The route now lays out its header row and owns an icon-link primitive. Introduced: this branch (the `<main>` classes are pre-existing); Fix size: one file (a header organism, or `ButtonAnchor`'s new-tab path) | FAIL (non-blocking) |
| B17 | Standards checklist (05): "a prop set has not grown a family of booleans where one variant string belongs" | Menu.tsx, read in full | one boolean added (`opensInNewTab`), plus `placement` as a string union `'bottom end' \| 'top end'` | PASS |
| B18 | Standards checklist (05): "no new … button label explains the interface" | read in full | labels are names: "Google Agenda", "Calendrier Apple", "Outlook", "Agenda du téléphone", "Fichier agenda (.ics)", "pragma sur Instagram" | PASS |
| B19 | Standards checklist (05): "every screen holds together at 375 pixels" | needs a browser | routed to /visual-validation with A12 | routed to /visual-validation |
| B20 | Standards checklist (08): "a size in the page's flow is built on `svh`, never `dvh`" | ConcertsLandingPage.tsx:51 | `<main className="flex min-h-svh flex-col …">` (fixed on this branch in 9184a4986, the non-blocking finding of the previous report) | PASS |
| B21 | Standards checklist (08): "more than two visual variants go through `cva` or a lookup record" | read in full | the four native calendars go through lookup records `NATIVE_CALENDAR_ICON` / `NATIVE_CALENDAR_LABEL_KEY` (calendar-choice.core.ts:26-38) | PASS |
| B22 | Standards checklist (09): "a key's dotted path names the screen and the element" | en.json / fr.json | `concerts.instagram`, `concerts.nativeCalendar.apple|outlook|phone|file` beside `concerts.googleCalendar` | PASS |
| B23 | Standards checklist (10): "a test name states the behaviour and the condition" | read the new tests | e.g. "offers Apple Calendar on an iPhone, an iPad and a Mac", "opens a link item in place when asked to", "offers the calendar file on a device it cannot name a calendar for" | PASS |
| B24 | Blueprint markers | `.claude/skills/blueprint/blueprint-index.md` | `core-decision` on `selectNativeCalendar` (pure, values in, value out); `utils-pure-module` on `readMenuEntryTarget`; `organism-presentational` on `CalendarChoiceMenu` (props in, JSX out, as `PasskeysCard` reads `navigator` the same way); `test-pure-unit` on both new tests | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma exec vitest run --project core --changed f2faf6dfbbcb0e95001a8d1316ca5a82291d95cc --coverage --reporter=verbose` | 0 (92 files, 642 tests; ran the feature's `site/src/routes/concerts/calendar-choice.core.test.ts`, `site/src/components/molecules/menu-entry.utils.test.ts`, `site/src/routes/concerts/ConcertsLandingPage.test.tsx`, `site/src/i18n/i18n-parity.core.test.ts`, `site/src/components/molecules/Menu.test.tsx`, `site/src/components/atoms/Icon.test.tsx`; 100% statements, branches, functions and lines on `menu-entry.utils.ts` and `calendar-choice.core.ts`) | PASS |
| C02 | @borso-app/pragma | `test:e2e --changed` | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/pragma | `scripts/mutate-changed.sh f2faf6dfbbcb0e95001a8d1316ca5a82291d95cc apps/pragma` | 0 (53 mutants killed, 0 survived: `menu-entry.utils.ts` 8, `i18n-parity.core.ts` 43, `calendar-choice.core.ts` 2) | PASS |
| C04 | @borso-app/pragma | every `*.utils.ts` has a sibling `*.utils.test.ts` | `find apps/pragma -name '*.utils.ts'` with a sibling check printed no missing test; new `menu-entry.utils.ts` has `menu-entry.utils.test.ts`, run in C01 | PASS |
| C05 | @borso-app/pragma | lockfile or catalog change | `pnpm-lock.yaml` and `pnpm-workspace.yaml` not in the diff | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 1: one calendar button before the sign-up, accessible name and tooltip "Add to my calendar" | `it('opens a calendar menu offering Google Calendar in a new tab and the calendar file in place', …)` at apps/pragma/site/src/routes/concerts/ConcertsLandingPage.test.tsx:121; `const trigger = await screen.findByRole('button', { name: 'Add to my calendar' });` (:124) `expect(trigger.getAttribute('title')).toBe('Add to my calendar');` (:125) | PASS |
| D02 | 1: the same button after the sign-up | `it('shows a concert already signed up for in this browser as done', …)` at ConcertsLandingPage.test.tsx:295; `expect(screen.getByRole('button', { name: 'Add to my calendar' })).toBeTruthy();` (:304) | PASS |
| D03 | 2: Apple Calendar on an iPhone, an iPad and a Mac | `it('offers Apple Calendar on an iPhone, an iPad and a Mac', …)` at apps/pragma/site/src/routes/concerts/calendar-choice.core.test.ts:16; `expect(selectNativeCalendar(IPHONE, 5)).toBe('apple');` `expect(selectNativeCalendar(IPAD_AS_MAC, 5)).toBe('apple');` `expect(selectNativeCalendar(IPAD_AS_MAC, 0)).toBe('apple');` (:17-19) | PASS |
| D04 | 2: Outlook on Windows, phone calendar on Android | `it('offers Outlook on Windows and the phone calendar on Android', …)` at calendar-choice.core.test.ts:22; `expect(selectNativeCalendar(WINDOWS, 0)).toBe('outlook');` `expect(selectNativeCalendar(ANDROID, 5)).toBe('phone');` (:23-24) | PASS |
| D05 | 2: the `.ics` file anywhere else | `it('offers the calendar file on a device it cannot name a calendar for', …)` at calendar-choice.core.test.ts:27; `expect(selectNativeCalendar(LINUX, 0)).toBe('file');` (:28) | PASS |
| D06 | 2: each native choice's icon (Apple logo, calendar, calendar, download) | `it('draws the Apple logo for Apple Calendar and a download for the bare file', …)` at calendar-choice.core.test.ts:32; `expect(NATIVE_CALENDAR_ICON).toStrictEqual({ apple: 'apple', outlook: 'calendar', phone: 'calendar', file: 'download' });` (:33-38) | PASS |
| D07 | 2: each native choice's name | `it('names each native calendar with its own translation', …)` at calendar-choice.core.test.ts:41 asserts the key table (:42-47); the rendered English text `expect(file?.textContent).toBe('Calendar file (.ics)');` at ConcertsLandingPage.test.tsx:133; the French values are held by fr.json:1166-1171 and the parity test | PASS |
| D08 | 2: "Google Agenda" / "Google Calendar" is the first choice | ConcertsLandingPage.test.tsx:121; `expect(google?.textContent).toBe('Google Calendar');` (:128) | PASS |
| D09 | 3: Google opens in a new tab | ConcertsLandingPage.test.tsx:121; `expect(google?.getAttribute('target')).toBe('_blank');` (:132); `it('opens a link item in a new tab, without telling the page it came from', …)` at apps/pragma/site/src/components/molecules/menu-entry.utils.test.ts:13, `target: '_blank', rel: 'noreferrer noopener'` (:24-25) | PASS |
| D10 | 3: Google page is the new-event page prefilled with the file's event | ConcertsLandingPage.test.tsx:129-131 `toMatch(/^https:\/\/calendar\.google\.com\/calendar\/render\?action=TEMPLATE&/)`; content covered by D12 to D15 | PASS |
| D11 | 4: the device's calendar opens the file in the same tab | ConcertsLandingPage.test.tsx:121; `expect(file?.getAttribute('href')).toBe(\`/api/concert-registrations/concerts/${NEXT_CONCERT.sessionId}/calendar\`);` (:134-136) `expect(file?.getAttribute('target')).toBeNull();` (:137); `it('opens a link item in place when asked to', …)` at menu-entry.utils.test.ts:29, `.toStrictEqual({ href: '/calendar' })` (:38) | PASS |
| D12 | 6: Instagram link, URL, new tab, accessible name | `it("links to the band's Instagram in a new tab", …)` at ConcertsLandingPage.test.tsx:140; `await screen.findByRole('link', { name: 'pragma on Instagram' })` (:142) `expect(instagram.getAttribute('href')).toBe('https://www.instagram.com/pragma.musik/');` (:143) `expect(instagram.getAttribute('target')).toBe('_blank');` (:144) | PASS |
| D13 | 8: URL with `text`, `dates`, `location`, `details` when present | `it('prefills a Google Calendar event with the summary, the two-hour slot in UTC, the venue and the message', …)` at apps/pragma/site/src/routes/concerts/concert-ticket.core.test.ts:73; `expect(\`${url.origin}${url.pathname}\`).toBe('https://calendar.google.com/calendar/render');` (:81) and the `toStrictEqual` on all five params (:82-88) | PASS |
| D14 | 8: `location` and `details` left out when absent | `it('leaves the location and the details out of the Google Calendar event when the concert has none', …)` at concert-ticket.core.test.ts:91; `toStrictEqual({ action: 'TEMPLATE', text: 'pragma', dates: '20261220T193000Z/20261220T213000Z' })` (:95-99) | PASS |
| D15 | 9: summary `pragma · <venue>` or `pragma`, end two hours later | concert-ticket.core.test.ts:84 `text: 'pragma · Le Pop In'` and :97 `text: 'pragma'`; apps/pragma/domain/concert-calendar-event.core.test.ts:5-16 `expect(describeConcertSummary('Le Pop In')).toBe('pragma · Le Pop In');` `expect(computeConcertEnd(new Date('2026-12-20T19:30:00.000Z')).toISOString()).toBe(…)` | PASS |
| D16 | 9: one rule in `domain/` for both, so they cannot drift | **structural:** both concert-ticket.core.ts:4 and api/src/concert-registrations/concert-calendar.core.ts:1 `import { computeConcertEnd, describeConcertSummary } from '@domain/concert-calendar-event.core';` | PASS |
| D17 | 10: `dates` in `YYYYMMDDTHHMMSSZ/YYYYMMDDTHHMMSSZ` UTC | concert-ticket.core.test.ts:85 `dates: '20261220T193000Z/20261220T213000Z',` from `date: '2026-12-20T19:30:00.000Z'` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | whole diff | Does the diff write to a database or keep state? | Every changed source file is under `apps/pragma/site/src`; `git diff --name-status` shows no `*.service.ts`, `*.repository.ts` or `*.controller.ts`, so no `insert(`/`update(`/`delete(`/`transaction(`. The only module-level collection added is the read-only lookup `const NATIVE_CALENDAR_BY_DEVICE: ReadonlyMap<string \| null, NativeCalendar> = new Map([…])` (calendar-choice.core.ts:8), never mutated | PASS |

## Blocking findings

- none

## Non-blocking findings

- B08 — `apps/pragma/VOCABULARY.md:201-202` still says the concert calendar file is opened with "Ajouter à mon calendrier"; that button now opens a menu and the file is opened by the device-named entry.
- B16 — `ConcertsLandingPage.tsx:52-64`: the route now lays out its header row and hand-builds a new-tab icon link instead of composing an organism.

## Notes

- Routed rows (A02, A04, A09, A11, A12, B19) are graded by /visual-validation, not here, and are not UNVERIFIABLE.
- The new-tab attributes `target: '_blank', rel: 'noreferrer noopener'` are now written three times: `ButtonAnchor.tsx:14` (`NEW_TAB_ATTRIBUTES`), `menu-entry.utils.ts:10-13` (`NEW_TAB_TARGET`) and `ConcertsLandingPage.tsx:57-58`. No standard bullet covers it. Should the menu utility and the Instagram link reuse one constant?
- The trigger's visible text "Agenda" (from 1024 px) is not part of its accessible name "Ajouter à mon calendrier", because `aria-label` overrides the content (Menu.tsx:69). The spec asks for exactly this name, so it is no finding. Is WCAG 2.5.3 (label in name) a concern the operator wants weighed for voice-control users?
- A Chromebook (`CrOS`) is named `Chromebook` by `guessDeviceName` and falls to the `.ics` entry, which matches "anywhere else" in bullet 2. No test pins it. Is that the intended choice?

## Verdict: PASS
