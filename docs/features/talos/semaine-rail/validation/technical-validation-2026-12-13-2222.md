# Technical validation — Hugo reads each day of his week on the rail, without tapping

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1, no plan by design)
- Branch: claude/talos-semaine-rail
- Base: a73d0b11646dd1d6eb03a4888bbb5a8d11cbf08d
- Run at: 2026-12-13T22:29:13Z
- Round: 1
- Reviewed: e389c918742168a012d72672c7e0d4207f2027d8
- Touched workspaces: @borso-app/talos (api, site, docs)

The spec has no Q.O.D., *Files to change* or *Use cases* section. Category A is built from *Data shape* and the S1 to S4 bullets, and category D walks the same bullets in order. The files come from the diff. *Open questions*, *Out of scope* and *Measured effect* are not behaviour and get no row.

8 use cases routed to /visual-validation; out of scope for this report. They are the meander turning at a right angle (S2.1), the terracotta colour of today's stretch (S2.2), the bold day and mono hours face (S2.4), the ink and hatched rendering of the track (S2.5), the muted « Soirée libre » and the wrapping title (S2.6), the success colour and position of the sport line (S2.9), the hatched look of the sheet's mark (S3.2), and S4.1 at 375 × 812 in light and dark.

No merge commit above the base (`git rev-list --merges` printed nothing).

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Data shape | `WeekDay` gains `hoursToConfirm` and `eveningKind: 'meeting' \| 'block' \| null` | apps/talos/api/src/week-load/week-load.core.ts:6-16 | `export type WeekEveningKind = 'meeting' \| 'block';` … `readonly hoursToConfirm: number;` … `readonly eveningKind: WeekEveningKind \| null;` | PASS |
| A02 | Data shape | `heures_a_confirmer` not a number, or negative → 0 | week-load.core.ts:45,61 | `const hoursSchema = z.number().nonnegative().catch(NO_HOURS);` … `heures_a_confirmer: hoursSchema,` | PASS |
| A03 | Data shape | `soiree_type` `reunion` → `meeting`, `bloc` → `block`, anything else or missing → null | week-load.core.ts:39-42,63,75-78 | `reunion: 'meeting', bloc: 'block',` … `soiree_type: z.enum(['reunion', 'bloc']).nullable().catch(null),` … `dayEntry.data.soiree_type === null ? null : EVENING_KIND_BY_STATE_WORD[dayEntry.data.soiree_type]` | PASS |
| A04 | Data shape | `eveningKind` is read whether or not `evening` is set | week-load.core.ts:62-63 | `soiree: presentTextSchema,` and `soiree_type: z.enum(...)` are two independent fields of `weekDaySchema`; no branch on `soiree` | PASS |
| A05 | Data shape | The route stays read only | apps/talos/api/src/week-load/ (no controller change in the diff) | Only `week-load.core.ts` and tests changed under `api/`; `INVARIANTS.md` rule "Talos only reads the week load and never writes it" unchanged and still held by the controller test at :116 | PASS |
| A06 | S1.1 | Score, verdict, then one muted line joining advice and « N échéances » with « · », each part hidden when missing, line absent when both are | apps/talos/site/src/components/organisms/WeekLoadPanel.tsx:11,27-33,37,44,49 | `const NOTE_SEPARATOR = ' · ';` … `joinPresentParts([week.advice, week.deadlineCount === null ? null : t('today.week.deadlines', …)], NOTE_SEPARATOR)` … `{note === '' ? null : <p className="m-0 text-caption text-ink-muted">{note}</p>}` | PASS |
| A07 | S2.1 | One row per day in date order inside one card, on the meander line, turning at the top of each row after the first | WeekLoadPanel.tsx:52-63; WeekDayRow.tsx:38-42 | `<Card padding="none" className="px-1"><ul …>{week.days.map((day, position) => (<WeekDayRow …` and `lane: selectMeanderLane(position), … isFirst: position === 0,`; date order comes from the API sort (week-load.core.ts, unchanged) | PASS |
| A08 | S2.2 | Today's stretch terracotta (`meander-now`), the rest `meander` | week-load.core.ts (site):74-76; MeanderRail.tsx:18-21 | `return date === today ? 'now' : 'ahead';` and `now: 'bg-meander-now', ahead: 'bg-meander',` | PASS |
| A09 | S2.3 | Ring outlined in the load colour, `line-strong` when unknown; today's ring wears a terracotta ring | site week-load.core.ts:28-34,70-72; StationRing.tsx:21 | `green: 'border-weather-green', orange: 'border-weather-orange', red: 'border-weather-red',` … `UNKNOWN_LOAD_RING_CLASS = 'border-line-strong'` … `isMarked ? 'ring-2 ring-meander-now ring-offset-2 ring-offset-surface' : ''` | PASS |
| A10 | S2.4 | Short day in bold (« lun. 14 »), meeting hours in mono (« 5 h 30 », « 8 h »), « libre » at 0 | WeekDayRow.tsx:45-46; WeekDayStation.tsx:60-62; site week-load.core.ts:85-97; fr.json | `dayLabel={formatWeekdayAndDay(day.date, DISPLAY_LOCALE)}` … `hoursLabel={meetingText ?? t('today.week.row.free')}` … `"today.week.duration.hours-and-minutes": "{{hours}} h {{minutes}}"`, `"today.week.row.free": "libre"` | PASS |
| A11 | S2.5 | Solid `ink` part = meeting hours / 8 (full from 8); hatched part = hours to confirm / 8, cut where the track ends | site week-load.core.ts:57-60; StackedTrack.tsx:18-27 | `const filled = Math.min(meetingHours / FULL_DAY_HOURS, 1); return { filled, pending: Math.min(hoursToConfirm / FULL_DAY_HOURS, 1 - filled) };` and `className="block h-full bg-ink"` | PASS |
| A12 | S2.6 | Evening title, or « Soirée libre » muted; a long title wraps | WeekDayRow.tsx:49-50; WeekDayStation.tsx:67-75 | `eveningLabel={day.evening ?? t('today.week.row.evening-free')}` … `'min-w-0 break-words', isEveningFree ? 'text-ink-muted' : 'text-ink'` inside `flex flex-wrap` | PASS |
| A13 | S2.7 | « ton bloc » dashed for `block`, « avec d'autres » solid ink for `meeting`, none when unknown or no evening | site week-load.core.ts:41-44,78-83; chip.variants.ts:11-12 | `block: { labelKey: 'today.week.evening-kind.block', tone: 'dashed' }, meeting: { …, tone: 'strong' }` … `evening === null \|\| eveningKind === null ? null : EVENING_TAG[eveningKind]` … `dashed: 'border border-dashed border-line-strong text-ink-muted', strong: 'border border-ink text-ink',` | PASS |
| A14 | S2.8 | « +1 h 30 à confirmer » small muted on the same wrapping line when > 0 | WeekDayRow.tsx:52-54; WeekDayStation.tsx:81-83 | `toConfirmText === null ? null : t('today.week.row.to-confirm', { duration: toConfirmText })` … `<span className="text-caption text-ink-muted">{toConfirmLabel}</span>` in the same `flex-wrap` span | PASS |
| A15 | S2.9 | « sport : Course 18:00 » in the success colour under the evening line | WeekDayRow.tsx:55; WeekDayStation.tsx:85-87 | `sportLabel={day.sport === null ? null : t('today.week.row.sport', { sport: day.sport })}` … `<span className="text-caption text-success">{sportLabel}</span>` after the evening span | PASS |
| A16 | S2.10 | Each row one button; name = long day, meeting hours or « Aucune réunion », to confirm when > 0, evening with tag or « Soirée : libre », sport, load, joined by « , » | WeekDayRow.tsx:24,56-73; WeekDayStation.tsx:50-53 | `const ACCESSIBLE_NAME_SEPARATOR = ', ';` … `formatLongDay(…)`, `t('today.week.day.no-meeting')`, `t('today.week.day.to-confirm', …)`, `t('today.week.day.evening', …)`, `eveningTag?.label ?? null`, sport, `t(selectLoadLabelKey(day.load))` and `<button type="button" aria-label={accessibleName}` | PASS |
| A17 | S3.1 | A tap opens the sheet: long day, meeting hours as title or « Aucune réunion » | WeekLoadPanel.tsx:60,65-67; WeekDaySheet.tsx:28-33 | `onOpen={() => setOpenDate(day.date)}` … `{meeting === null ? t('today.week.day.no-meeting') : t('today.week.day.meeting-hours', { duration: … })}` | PASS |
| A18 | S3.2 | « 1 h 30 à confirmer » with a hatched mark, only when > 0 | WeekDaySheet.tsx:35-42 | `{toConfirm === null ? null : (<li …><span className="w-2.5 shrink-0"><StackedTrack filledShare={0} pendingShare={1} /></span>{t('today.week.day.to-confirm', …)}` | PASS |
| A19 | S3.3 | Evening line « Soirée : … » or « Soirée : libre » with the row's tag, neutral dot whatever the load | WeekDaySheet.tsx:17,43-55 | `const NEUTRAL_DOT_CLASS_NAME = 'bg-line-strong';` … `<WeatherDot fillClassName={NEUTRAL_DOT_CLASS_NAME} />` … `{tag === null ? null : (<Chip tone={tag.tone} …>{t(tag.labelKey)}</Chip>)}` | PASS |
| A20 | S3.4 | Sport line unchanged, success dot or neutral « repos » | WeekDaySheet.tsx:56-61 | `fillClassName={day.sport === null ? NEUTRAL_DOT_CLASS_NAME : 'bg-success'}` … `t('today.week.day.sport-rest')` | PASS |
| A21 | S3.5 | « Fermer » closes the sheet | WeekDaySheet.tsx:27; WeekLoadPanel.tsx:66 | `closeLabel={t('common.close')}` and `onClose={() => setOpenDate(null)}` | PASS |
| A22 | S4.1 | Nothing overflows horizontally at 375 × 812 | WeekDayStation.tsx:58,65,67-69 | `flex min-w-0 flex-1`, `min-w-0 flex-1`, `flex flex-wrap`, `min-w-0 break-words`; the rendered result is routed to /visual-validation | PASS |
| A23 | S4.2 | Without a week, « Pas encore de semaine calculée », unchanged | WeekLoadPanel.tsx:23-25 | `if (week === null) { return <p …>{t('today.week.none')}</p>; }` (unchanged by the diff) | PASS |
| A24 | Data shape | `CONTRAT.md` and `VOCABULARY.md` describe the new keys | apps/talos/CONTRAT.md:340; apps/talos/VOCABULARY.md:135 | `type WeekDay = { …; hoursToConfirm: number; …; eveningKind: 'meeting' \| 'block' \| null; … }` and `` `hoursToConfirm` for `heures_a_confirmer` … `eveningKind` for `soiree_type` `` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 16 changed `.ts`/`.tsx` files | exit 0, no output | PASS |
| B02 | knip | `pnpm exec knip --workspace apps/talos` | exit 0; one configuration hint (`cdk/bin/cdk.ts Remove redundant pattern from knip.json`) on a file the branch does not touch | PASS |
| B03 | No abbreviations / 1-letter locals | read every changed source file | none found (`toWidth`, `shares`, `toConfirmText`, `meetingText`, `eveningTag`) | PASS |
| B04 | Magic numbers and strings are named constants | read in full | `FULL_DAY_HOURS = 8`, `MINUTES_PER_HOUR = 60`, `MINUTES_DIGITS = 2`, `PERCENT = 100`, `NOTE_SEPARATOR`, `ACCESSIBLE_NAME_SEPARATOR`, `NO_HOURS`. `filledShare={0} pendingShare={1}` at WeekDaySheet.tsx:38 are the bounds of a share | PASS |
| B05 | No type assertion beyond `as const`/`as unknown`, no `any` | `grep -nP '\bany\b'` and `grep -nE '\bas [A-Z{(]'` on changed files | only `any` in prose at App.test.tsx:210 (`before any passkey exists`); `as const satisfies Record<string, WeekEveningKind>` at api week-load.core.ts:42 | PASS |
| B06 | `noUncheckedIndexedAccess` honoured | read every index | `EVENING_KIND_BY_STATE_WORD[dayEntry.data.soiree_type]` keyed by the parsed enum; `EVENING_TAG[eveningKind]`, `LOAD_RING_CLASS[load]` are total records over a union; tests use `days[0]?.` and `rows[0]?.` | PASS |
| B07 | `useEffect` is a smell | `grep -nE '\buseEffect\('` on changed files | none found | PASS |
| B08 | Standards checklist (01-naming): "a `build…`, `project…` or `select…` returns what its verb says" | read in full | `export function selectTrackShares(meetingHours: number, hoursToConfirm: number): TrackShares` at apps/talos/site/src/components/organisms/week-load.core.ts:57 computes two widths; the verb table gives `select…` to "what a rule chooses" and `derive…`/`project…` to "a view computed from source data". Introduced: this branch (renamed from `selectBarFillRatio`, which had the same shape); Fix size: 3 call sites (WeekDayRow.tsx:35, the test at week-load.core.test.ts:14-29) | FAIL (non-blocking) |
| B09 | Standards checklist (01-naming): VOCABULARY and INVARIANTS still true | read `apps/talos/VOCABULARY.md` week-load entry and `api/src/week-load/INVARIANTS.md` | "On screen, the week is drawn on the rail: one **station** per day on the meander line." matches `WeekDayStation`; the read-only invariant still holds (A05) | PASS |
| B10 | Standards checklist (03-typing): derived types are derived; untrusted input parsed with Zod | read in full | site `export type WeekEveningKind = NonNullable<ListedWeekDay['eveningKind']>;` at week-load.queries.ts:12 comes from the Hono client; `soiree_type` and `heures_a_confirmer` go through `weekDaySchema` | PASS |
| B11 | Standards checklist (05-frontend): no prop set grows a family of booleans | read `WeekDayStationProps`, `StationRingProps` | two independent booleans (`isToday`, `isEveningFree`), the rest are nullable labels; no mutually exclusive set | PASS |
| B12 | Standards checklist (08-styling): more than two visual variants go through `cva` or a lookup record | read in full | ring colours via `LOAD_RING_CLASS` record, tag tones via `EVENING_TAG` and `chipVariants`; `isEveningFree ? 'text-ink-muted' : 'text-ink'` has two | PASS |
| B13 | Standards checklist (08-styling): an effect added to a screen is made of what it already renders | read in full | the rail reuses `MeanderRail` and `selectMeanderLane` of « Aujourd'hui »; `StationRing` copies the `ring-meander-now` treatment of `Checkbox.tsx:18` | PASS |
| B14 | Standards checklist (09-i18n): a key's path names the screen and element | fr.json | `today.week.row.*`, `today.week.day.*`, `today.week.duration.*`, `today.week.evening-kind.*` | PASS |
| B15 | Standards checklist (02-purity): a site rule does not restate an API rule | read in full | `FULL_DAY_HOURS` and the tag rule are display rules the API does not hold; the API clamps negatives, the site only maps `<= 0` to no label | PASS |
| B16 | Standards checklist (01-naming): comments say what code cannot; (10-testing) test names state behaviour and condition | read in full | no comment added beyond `@FollowsBlueprint`; new names such as `'reads hours to confirm that are not a number, or negative, as zero'` and `'tags an evening with its kind, and nothing without a kind or an evening'` | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/talos | `pnpm --filter @borso-app/talos exec vitest run --project core --changed a73d0b11646dd1d6eb03a4888bbb5a8d11cbf08d --coverage --reporter=verbose` | 0. 36 files, 282 tests. Ran the feature's own `api/src/week-load/week-load.core.test.ts`, `site/src/components/organisms/week-load.core.test.ts`, `site/src/App.test.tsx`, `site/src/lib/calendar-day.utils.test.ts`; the coverage gate passed | PASS |
| C02 | @borso-app/talos | `pnpm --filter @borso-app/talos run test:e2e --changed a73d0b11646dd1d6eb03a4888bbb5a8d11cbf08d --reporter=verbose` | 0. 32 files, 281 tests, including `api/src/week-load/week-load.controller.test.ts` (7 tests) | PASS |
| C03 | @borso-app/talos | `scripts/mutate-changed.sh a73d0b11646dd1d6eb03a4888bbb5a8d11cbf08d apps/talos` | 0. 135 mutants, 135 killed, 0 survived: api `week-load.core.ts` 34, site `week-load.core.ts` 52, `calendar-day.utils.ts` 49 | PASS |
| C04 | @borso-app/talos | every `*.utils.ts` has a sibling `*.utils.test.ts` | 10 found, none missing | PASS |

No lockfile or catalog change in the diff.

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Data: `heures_a_confirmer` read into `hoursToConfirm` | `it('reads the French keys of the state into the English shape')` at apps/talos/api/src/week-load/week-load.core.test.ts:34, expected `hoursToConfirm: 1,` at :47 | PASS |
| D02 | Data: hours to confirm not a number, or negative → 0 | `it('reads hours to confirm that are not a number, or negative, as zero')` at week-load.core.test.ts:147; `expect(week?.days.map((day) => day.hoursToConfirm)).toStrictEqual([1.5, 0, 0, 0, 0]);` | PASS |
| D03 | Data: `reunion` → meeting, `bloc` → block, anything else → null | `it.each([['reunion','meeting'],['bloc','block'],['solo',null],[1,null],[null,null]])('reads the evening type %s as %s')` at week-load.core.test.ts:163; `expect(week?.days[0]?.eveningKind).toBe(eveningKind);` | PASS |
| D04 | Data: missing `soiree_type` → null | `it('reads a missing evening type as none')` at week-load.core.test.ts:177; `expect(week?.days[0]?.eveningKind).toBeNull();` | PASS |
| D05 | Data: `eveningKind` read whether or not `evening` is set | **structural:** `soiree` and `soiree_type` are two independent fields of `weekDaySchema` (api week-load.core.ts:62-63) and `readWeekDay` reads `soiree_type` with no reference to `soiree` (:75-78) | PASS |
| D06 | Back e2e: `GET /api/week-load` returns `hoursToConfirm` and `eveningKind` | `it('reads the week the agent computed, days by date')` at week-load.controller.test.ts:50, expected `hoursToConfirm: 1, … eveningKind: 'block',` and `hoursToConfirm: 0, … eveningKind: null,` at :68-79 | PASS |
| D07 | S1.1: score, verdict, advice and deadlines joined by « · » on one line | `it('shows the week on its toggle, its score, its verdict and seven rows on the rail, …')` at apps/talos/site/src/App.test.tsx:406; `expect(week?.textContent).toContain('4/5');` and `expect(week?.textContent).toContain('Garde tes soirées. · 3 échéances');` at :412-413 | PASS |
| D08 | S1.1: each part hidden when missing | Advice and deadlines: `it('joins the parts that are present with the separator')` at site week-load.core.test.ts:112, `expect(joinPresentParts(['Repose-toi.', null, '1 échéance'], ' · ')).toBe('Repose-toi. · 1 échéance');`. Score and verdict: (none found). The only week fixture (App.test.tsx:91-94) has `score: 4`, a verdict, advice and `deadlineCount: 3`. Failing case: drop the `week.score === null ? null :` guard at WeekLoadPanel.tsx:37; a week with `note` missing then shows « /5 » and every test still passes. Introduced: pre-existing | FAIL (blocking) |
| D09 | S1.1: the line is absent when both advice and deadlines are missing | `expect(joinPresentParts([null, null], ' · ')).toBe('');` at site week-load.core.test.ts:116, plus **structural:** `{note === '' ? null : <p …>}` at WeekLoadPanel.tsx:49 | PASS |
| D10 | S2.1: one row per day, in date order | App.test.tsx:414-421; `expect(rows).toHaveLength(7);` and `rows[0]` / `rows[1]` labels start with `formatLongDay(TODAY, …)` and `formatLongDay(addDaysToIsoDay(TODAY, 1), …)`; sort held by `it('drops a day without an ISO date and sorts the others by date')` at api week-load.core.test.ts:111. The right-angle turn is routed | PASS |
| D11 | S2.2: today's stretch in the `now` tone, the others `ahead` | `it('draws today in the tone of now and the other days ahead')` at site week-load.core.test.ts:57; `expect(selectDayTone('2026-12-13', '2026-12-13')).toBe('now');`. The colour is routed | PASS |
| D12 | S2.3: ring outline in the load colour, neutral when unknown | `it('outlines the station in the colour of the load, neutral when unknown')` at site week-load.core.test.ts:48, `expect(selectLoadRingClass(null)).toBe('border-line-strong');`; App.test.tsx:427 `expect(firstRing?.className).toContain('border-weather-orange');` | PASS |
| D13 | S2.3: today's ring wears a terracotta ring | App.test.tsx:428-431; `expect(firstRing?.className).toContain('ring-meander-now');` and `expect(rows[1]?.querySelector('[data-station-ring]')?.className).not.toContain('ring-meander-now');` | PASS |
| D14 | S2.4: short day « lun. 14 » and meeting hours « 5 h 30 », « 7 h 45 », « 8 h » | `formatWeekdayAndDay` at apps/talos/site/src/lib/calendar-day.utils.test.ts:59 `toBe('lun. 7')`; `it('writes hours and minutes, the minutes on two digits')` at site week-load.core.test.ts:79 (5.5, 7.75) and `it('writes whole hours alone, rounding to the minute')` at :94 (8); App.test.tsx:422 `expect(rows[0]?.textContent).toContain('5 h 30');` | PASS |
| D15 | S2.4: « libre » at 0 meeting hours | App.test.tsx:424 `expect(rows[1]?.textContent).toContain('libre');` is satisfied by « Soirée libre » on the same row (:425). Probe: setting `"today.week.row.free": "-"` in fr.json leaves `-t "seven rows on the rail"` green (1 passed). Failing case: a free day showing « - » or nothing under its date passes every test | FAIL (blocking) |
| D16 | S2.5: solid share = hours / 8, full from 8; hatched share = to confirm / 8, cut where the track ends | `it('fills the track by the meeting hours over eight, full at eight or more')` at site week-load.core.test.ts:15 and `it('adds the hours to confirm over eight after the meetings, cut where the track ends')` at :22, `expect(selectTrackShares(9, 1)).toStrictEqual({ filled: 1, pending: 0 });`; App.test.tsx:432-433 `style.width).toBe('68.75%')` and `toBe('18.75%')` | PASS |
| D17 | S2.6: evening title, or « Soirée libre » when none | App.test.tsx:423 `toContain('Dîner chez des amiston bloc+1 h 30 à confirmer')` and :425 `expect(rows[1]?.textContent).toContain('Soirée libre');`. Muted colour and wrapping routed | PASS |
| D18 | S2.7: « ton bloc » for block, « avec d'autres » for meeting, no tag when unknown or no evening | `it('tags an evening with its kind, and nothing without a kind or an evening')` at site week-load.core.test.ts:64, `expect(selectEveningTag('Concert', null)).toBeNull(); expect(selectEveningTag(null, 'block')).toBeNull();`; App.test.tsx:423,426 `toContain("Concertavec d'autres")` | PASS |
| D19 | S2.7: dashed outline for block, solid ink for meeting | site week-load.core.test.ts:65-72, `tone: 'dashed'` and `tone: 'strong'`; the tones' classes at chip.variants.ts:11-12. Rendered outline routed | PASS |
| D20 | S2.8: « +1 h 30 à confirmer » when above 0, on the evening line | App.test.tsx:423 `toContain('Dîner chez des amiston bloc+1 h 30 à confirmer')`; at 0, `describeDuration(0)` → null at site week-load.core.test.ts:105-108, and **structural:** the label needs `toConfirmText` non-null at WeekDayRow.tsx:52-54 | PASS |
| D21 | S2.9: « sport : Course 18:00 » when a sport is proposed | App.test.tsx:425 `expect(rows[1]?.textContent).toContain('sport : Course 18:00');` | PASS |
| D22 | S2.10: accessible name lists the parts, comma-separated | App.test.tsx:417-422; `toBe(`…, 5 h 30 de réunions, 1 h 30 à confirmer, Soirée : Dîner chez des amis, ton bloc, charge soutenue`)` and `toBe(`…, Aucune réunion, Soirée : libre, Sport : Course 18:00, charge légère`)` | PASS |
| D23 | S3.1: a tap opens the sheet with the meeting hours as title | App.test.tsx:436-441; `fireEvent.click(firstRow); … expect(sheet?.textContent).toContain('5 h 30 de réunions');` | PASS |
| D24 | S3.1: « Aucune réunion » as the sheet title of a day without meetings | (none found). The test opens only `rows[0]` (5,5 h). The row's accessible name uses the same key, so a regression only in WeekDaySheet.tsx:30-31 is unseen. Failing case: change WeekDaySheet.tsx:31 to `t('today.week.row.free')`; opening a free day then titles the sheet « libre » and every test still passes | FAIL (blocking) |
| D25 | S3.2: « 1 h 30 à confirmer » line in the sheet, only when above 0 | App.test.tsx:442 `expect(sheet?.textContent).toContain('1 h 30 à confirmer');`; only-when is **structural:** the `<li>` needs `toConfirm` non-null at WeekDaySheet.tsx:35-41, and `describeDuration(0)` → null is tested at site week-load.core.test.ts:106. The hatched look is routed | PASS |
| D26 | S3.3: evening line with the row's tag | App.test.tsx:443 `expect(sheet?.textContent).toContain('Soirée : Dîner chez des amiston bloc');` | PASS |
| D27 | S3.3: neutral dot whatever the day's load | App.test.tsx:445 `expect(sheet?.querySelector('.bg-weather-orange')).toBeNull();` on a day whose load is orange | PASS |
| D28 | S3.4: sport line unchanged | App.test.tsx:444 `expect(sheet?.textContent).toContain('Sport : repos');` | PASS |
| D29 | S3.5: « Fermer » closes the sheet | App.test.tsx:446-449; `fireEvent.click(close); expect(container.querySelector('dialog')).toBeNull();` | PASS |
| D30 | S4.2: without a week, « Pas encore de semaine calculée » | App.test.tsx:489,499 `'/api/week-load': { week: null }` … `flushUntil(() => container.textContent.includes('Pas encore de semaine calculée'))` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Write paths and per-process state | `git diff <base>...HEAD -- '*.service.ts' '*.repository.ts' '*.controller.ts'` piped to `grep -cE 'insert\(\|update\(\|delete\(\|onConflict\|transaction\('` prints 0. The only module-level value added on the API is `const EVENING_KIND_BY_STATE_WORD = { reunion: 'meeting', bloc: 'block' } as const` (api week-load.core.ts:39-42), an immutable lookup. The route stays read only | PASS |

## Blocking findings

- D08: no test shows the score or the verdict hidden when the week lacks them (pre-existing gap, the fix is one App test with a `score: null, verdict: null` week).
- D15: no test fails when a free day loses « libre » under its date. The probe proves `toContain('libre')` passes on « Soirée libre ». The fix is one line, asserting on the hours span or on `'libre'` with the date.
- D24: no test opens the sheet of a day without meetings, so « Aucune réunion » as its title is untested.

## Non-blocking findings

- B08: `selectTrackShares` computes two widths rather than choosing one. `deriveTrackShares` matches the verb table.

## Notes

- `apps/talos/CONTRAT.md` still opens the « Aujourd'hui » screen with "nothing scrolls at 375 by 812", and the spec measures that the rail makes « Jour » scroll by 336 px on « Semaine ». The spec records this as an open operator question. Is that question settled before merge, so that the contract and the screen stop disagreeing?
- `describeDuration` returns `{ hours: '0', minutes: '00' }` for a positive value under half a minute (`0.005` h rounds to 0 minutes), so a row would read « 0 h » and « +0 h à confirmer ». The agent writes hours in halves and quarters today. Should a value that rounds to zero minutes read as « libre » and hide the to-confirm label?
- The validator's worktree started at the base `a73d0b11` rather than the tip. The review checked out `e389c918` first. `scripts/kaizen.sh log` refused to log this from a detached checkout.

## Verdict: FAIL
