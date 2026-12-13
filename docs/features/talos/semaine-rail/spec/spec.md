# Hugo reads each day of his week on the rail, without tapping

The « Semaine » half of « Jour » drew seven narrow columns. A column showed a bar and « 5,5 h », and everything else (the evening, the hours still to confirm) sat behind a tap or was not read at all. Hugo chose mockup A, « le rail »: the seven days hang on the meander line of « Jour », one row each, and every row says its meeting hours, what is left to confirm and the evening, with whether that evening is his own block or a meeting with others.

Who it is for: Hugo, on his phone, deciding on Sunday or in the morning which evenings to protect. What changes for him: he reads the whole week in one glance, and his own blocks stop looking like a problem.

## Data shape

The state `semaine` (`etat/semaine.json`) is written by the Talos agent and only read by the app. A day of `jours` is:

```json
{ "date": "2026-12-14", "heures_reunion": 5.5, "heures_a_confirmer": 1.5, "soiree": "Cadeaux", "soiree_type": "bloc", "charge": "rouge", "sport": null }
```

`GET /api/week-load` reads two more keys per day into `WeekDay`:

```ts
type WeekEveningKind = 'meeting' | 'block';
type WeekDay = {
  date: string;
  meetingHours: number;
  hoursToConfirm: number;            // from heures_a_confirmer; not a number, or negative → 0
  evening: string | null;
  eveningKind: WeekEveningKind | null; // from soiree_type: "reunion" → 'meeting', "bloc" → 'block', anything else or missing → null
  load: Weather | null;
  sport: string | null;
};
```

`eveningKind` is read whether or not `evening` is set; the screen shows a tag only beside an evening title. The agent does not write `soiree_type` yet, so until it does every evening shows without a tag. The route stays read only (`api/src/week-load/INVARIANTS.md`).

## S1. The header

- S1.1 The header keeps its content: the score « 5/5 », the verdict in words (« Semaine chargée »), then one muted line holding the advice and « 1 échéance » separated by « · ». Each part is hidden when it is missing, and the line is absent when both are.

## S2. Seven rows on the rail

- S2.1 Under the header, one row per day of the week, in date order, inside one card. A vertical line runs down the left of the card through every row and turns at a right angle at the top of each row after the first, the meander line of « Aujourd'hui ».
- S2.2 The stretch of line through today's row is terracotta (`meander-now`); the rest is the quiet `meander` colour.
- S2.3 Each row has a ring station on the line. Its outline is the colour of the day's load: `weather-green`, `weather-orange` or `weather-red`, neutral (`line-strong`) when the load is unknown. Today's ring also wears a terracotta ring around it.
- S2.4 Left column: the short day in bold, such as « lun. 14 », and under it the meeting hours in the mono face: « 5 h 30 », « 8 h 30 », « 7 h 45 », « 8 h », and « libre » at 0. A duration rounds to the minute, and one that rounds to 0 minutes counts as 0, for the meeting hours and the hours to confirm alike.
- S2.5 Right column, first a horizontal track. Its solid part is `ink` and is as wide as the meeting hours over 8 (full from 8 hours). Right after it, a hatched part is as wide as the hours to confirm over 8, cut where the track ends.
- S2.6 Under the track, the evening's title, or « Soirée libre » in muted text when there is none. A long title wraps; nothing overflows the row.
- S2.7 Beside the title, a tag « ton bloc » with a dashed outline when `eveningKind` is `block`, « avec d'autres » with a solid ink outline when it is `meeting`, and no tag when it is unknown or there is no evening.
- S2.8 When the hours to confirm are above 0, « +1 h 30 à confirmer » in small muted text follows on the same wrapping line.
- S2.9 When a sport slot is proposed, a line « sport : Course 18:00 » in the success colour sits under the evening line.
- S2.10 Each row is one button. Its accessible name lists, separated by commas: the long day, the meeting hours (« 5 h 30 de réunions » or « Aucune réunion »), the hours to confirm when above 0 (« 1 h 30 à confirmer »), the evening (« Soirée : Cadeaux, ton bloc », « Soirée : libre »), the sport when proposed, and the load in words (« charge lourde »).

## S3. The day sheet

- S3.1 A tap on a row opens the existing day sheet: the long day, the meeting hours as title (« 5 h 30 de réunions », « Aucune réunion »), then its lines.
- S3.2 A line « 1 h 30 à confirmer » with a hatched mark, only when the hours to confirm are above 0.
- S3.3 The evening line « Soirée : Cadeaux » or « Soirée : libre », with the same tag as the row. Its dot is neutral (`line-strong`) whatever the day's load, so Hugo's own block no longer wears the red of a heavy day.
- S3.4 The sport line is unchanged: « Sport : … » with a success dot, or « Sport : repos » with a neutral dot.
- S3.5 « Fermer » closes the sheet.

## S4. Layout

- S4.1 At 375 × 812, in light and in dark, nothing in « Semaine » overflows horizontally and every row is readable without tapping.
- S4.2 Without a week, « Pas encore de semaine calculée », unchanged.

## Measured effect on the height of « Jour »

`CONTRAT.md` says nothing scrolls on « Jour » at 375 × 812. Measured with agent-browser at 375 × 812 on the local dev server, on 2026-12-13, with the real week of that day seeded and « Semaine » selected:

- before (seven columns): the « Semaine » section is 220 px high, the « Focus de la semaine » block ends at 720 px and the page is 812 px, so nothing scrolls;
- after (the rail): the « Semaine » section is 584 px high and the page 1148 px, so « Jour » scrolls by 336 px; the « Focus de la semaine » block ends at 1056 px, under the tab bar, which starts at 750 px.

So the rail makes « Jour » scroll on « Semaine ». « Aujourd'hui » is unchanged. Whether that is accepted is the operator's call, recorded as an open question below.

## Open questions

- « Jour » scrolls on « Semaine » with the rail (measured above). Accept it and update the sentence of `CONTRAT.md`, or keep the rule and shorten the rows.

## Out of scope

- The talos repository writing `soiree_type`. Until it does, no evening wears a tag.
- Whether a solo block counts in `charge`. The red of Monday may come partly from « Cadeaux »; that is computed by the agent and not checked here.
- The « Aujourd'hui » half and the « Focus de la semaine » block.

## Evidence

- Vitest, core project: `parseWeekLoad` reading `heures_a_confirmer` and `soiree_type`; the screen's pure rules in `site/src/components/organisms/week-load.core.ts` (durations, track shares, ring class, tone, tag, joined lines); `App.test.tsx` driving the rail and the sheet.
- Back e2e: `GET /api/week-load` returns `hoursToConfirm` and `eveningKind`.
- `/visual-validation` at 375 × 812 on S1 to S4, light and dark, with the real week seeded through `POST /api/agent/changes` on the local dev server.

The week used for the measure is the owner's real state of 2026-12-13, passed to the implementer in the brief and not copied here because talos holds private content: seven days, two of them free, one with 8,5 h of meetings, two with hours to confirm, five evenings of which one is typed `bloc` and one `reunion`.
