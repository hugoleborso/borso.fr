---
date: 2026-12-31
introduced-at: implementation
detected-at: production
severity: medium
related-pr: '#12'
fix-commits: [self]
eradication-kind: check
eradication-paths: [scripts/quality/check-schema-bounds.ts, scripts/quality/schema-bounds.core.ts, scripts/quality/schema-bounds-trials.core.ts, lint-rules/request-schema-in-schema-file.js, lint-rules/no-own-failure-on-caller-values.js, apps/last-loop-lepin/api/src/edition/edition.schema.ts]
time-to-detect: days
tags: [last-loop-lepin, zod, hono, validation, backend]
zone: apps/last-loop-lepin/api/src/edition/edition.schema.ts
recurs: none (no earlier entry holds a rule between two fields of one request)
---

# Last Loop: an edition that ends before it starts is answered 500 instead of 400

## User impact

An organiser created the 2027 edition on 2026-12-15 at 13:26 UTC and lost it.
Sentry holds 1 event, `BORSOFR-15` (measured).

| | Seen | Expected |
| --- | --- | --- |
| Start moved to 15 May 2027, end left on the day itself, « Créer l'édition » pressed | « API 500 » above the button, no edition | The end field says it comes before the start, answer 400 |
| The same dates sent by `PUT /api/admin/editions/:slug`, replayed on `1370e4811` | HTTP 500 | HTTP 400 |

`BORSOFR-5`, `BORSOFR-18` and `BORSOFR-Y` arrived in the same friction. They
are not analysed here, and nothing shows that they share this root.

## Causal chain

- The screen shows « API 500 ».
  - because `selectEditionWriteError` prints the raw text of every error whose
    status is neither 409 nor 400, and the status is 500 instead of 400.
    - because the route compares the error to three classes, throws it again,
      and Hono answers 500.

      ```ts
      if (error instanceof SunCalculationError)
        return context.json({ error: 'sun calculation failed', detail: error.message }, 400);
      throw error;
      ```

      - because `createEdition` receives the two dates the wrong way round and
        throws a plain `Error`, as for a failure of our own.

        ```ts
        throw new Error('startsAt must precede endsAt');
        ```

        - because `createEditionInputSchema` reads each date alone and accepts
          an end before the start. This is the line of defect. The form sends
          those dates when only the start is changed.

          ```ts
          startsAt: z.iso.datetime({ offset: true }),
          endsAt: z.iso.datetime({ offset: true }),
          ```

          - because its author believed that a request the Zod schema accepted
            holds good dates.

**Trigger.** In the creation form, move the start past the end, leave the end,
send. `scripts/dev-server.sh` on `1370e4811` replays it, HTTP 500 each time.

## Root cause of occurrence

*Thought a request the Zod schema accepted holds good dates, so inverted dates in
the service are our own failure, actually `z.object` reads each field alone and
accepts two valid dates in either order.* (Machine)

`safeParse` on the schema of `5353b6de1` gives `success: true` for an end before
the start, and `success: false` for a start with no time (replayed). The
repository gave its author no example of the contrary: `git grep -E
'\.(refine|superRefine)\(' 5353b6de1 -- apps packages` prints nothing.

That the author held this belief is a hypothesis. It predicts every refusal of
that commit. A refusal has its own class when the schema cannot know it, such as
an edition that exists or a sun that cannot be computed, or when *Error cases* of
the spec lists it, such as the photo type. The dates are in neither group: the
spec asks for their 400 in its table of tests alone. That place in the spec is
the other possible cause, and both call for the same repair. The session of 12
May would settle it at the moment it wrote the line.

## Detection failure causes

- **Compiler:** `createEdition` took `startsAt: Date` and `endsAt: Date`. Dates
  nobody compared have the type of dates in order.
- **Service test:** it required the throw, and stopped before the HTTP answer.
- **Technical review of 12 May:** one evidence cell served four cases of the
  spec. It said that the test file existed, never which case it held.
- **Visual validation of 14 May:** row 23 said FAIL, « 500 (spec exige 400) ». The
  session told the operator he might treat it when he had the time, and #12
  merged 15 minutes after the report was committed.
- **Sentry:** it rang on the first event, after the organiser had lost his
  edition.

## Options

| Option | Seen at | Result |
| --- | --- | --- |
| The rule in the schema with `.refine`, its output marked with `.brand` | [Zod, comparing two fields of an object](https://zod.dev/api), and `songs.schema.ts` of Pragma | Inverted dates answer 400 on `endsAt`. `createEdition` called with unchecked dates does not compile, TS2345 |
| A named class and one more branch in the route | `238ec96af`, #505 | 400, but the schema still accepts the dates, and each new rule needs its class and its branch |
| A refusal that carries its answer, Hono's `HTTPException` | Hono 4.13 | 400, but whoever thinks the case impossible writes `assert` |
| The refusal as a value in the return type | Pragma, `{ kind: 'id-taken' }` | Compiles with no change in the route, and answers 201 with the refusal in the body |

## Countermeasure

`createEditionInputSchema` refuses an end at or before the start, on `endsAt`.
`createEdition` takes the output of that schema only, and its own check is gone.
The change of an edition keeps its check in the service, because it merges the
request with the saved dates.

## Eradication

A schema that carries two bounds the check can name, with no rule between them,
fails the commit and CI, in every API. The table below ends with the ones it
cannot name. `check-schema-bounds.ts` loads each `.schema.ts` and sends every
object its two bounds the wrong way round. Two fields whose names are opposites
are two bounds, whatever their format. So are two dates, two times, two values
of a tuple, or two numbers whose names differ by one word. Two objects joined by
`.and` are read as one.

It takes the values it sends from the limits each field declares, so
`.min(2).max(8)` is tried with 2 and 3, and a year from 2000 with 2000 and 2001.
When fewer than two of its values enter a field, it cannot judge the pair. It
refuses the schema, and asks for the rule and for two values in
`.meta({ examples })`. Two bounds whose order is free are named together with
their reason, so a field added later is asked for.

The first version of this check always sent 1 and 15 June 2026, and stayed
silent on `minPlayers` beside `maxPlayers`. The second one judged two fields
only once it had read them as numbers, dates or times. It stayed silent on
`startWeek` and `endWeek` written `2026-S30`, and on two dates in two objects
joined by `.and`.

This version caught two pairs of today, both false alarms. A song of Pragma ends
in any key, `tonalityStart` and `tonalityEnd`, caught by their names. A record of
Archipel names two seats of one table, `actor.seat` and `action.seat`, caught
since the check reads the shapes of a union inside a field. Each schema now says
why.

`request-schema-in-schema-file` refuses a route or a tool that reads its request
with anything else than a schema those files export, so none escapes the check.
For a rule that is no pair of bounds, `no-own-failure-on-caller-values` refuses a
plain `Error` or an `assert` on what the caller sent.

**Reference:** the commit adding this file.

```diff
-export const createEditionInputSchema = z.object({
+export const createEditionInputSchema = editionFieldsSchema
+  .refine(
+    ({ startsAt, endsAt }) => isEditionScheduleOrdered(new Date(startsAt), new Date(endsAt)),
+    { path: ['endsAt'], message: EDITION_ENDS_BEFORE_START_REASON },
+  )
+  .brand<'OrderedSchedule'>();
```

`pnpm exec tsx scripts/quality/check-schema-bounds.ts` found the similar cases:
`fact.add`, `relation.add` and `proposal.upsert` of Talos stored a period that
ended before it started, and now answer 400.

| Way | Run | Result |
| --- | --- | --- |
| The reported defect, `.refine` taken off `createEditionInputSchema` | `scripts/quality/check-schema-bounds.ts` | refused |
| names two dates no rule orders, the line of 12 May | `scripts/quality/schema-bounds.core.test.ts` | refused |
| `minPlayers` beside `maxPlayers` in `createGameSchema` of Banana Rush, both from 2 to 8 | `scripts/quality/check-schema-bounds.ts` | refused |
| `startYear` and `endYear` from 2000 in a schema of Pragma | `scripts/quality/check-schema-bounds.ts` | refused |
| two dates of Talos named `from` and `to` | `scripts/quality/check-schema-bounds.ts` | refused |
| `startWeek` and `endWeek` with `ISO_WEEK_PATTERN` in `history.schema.ts` of Talos | `scripts/quality/check-schema-bounds.ts` | refused |
| `startsAt` and `endsAt` in two objects joined by `.and` in `bars.schema.ts` of Pragma | `scripts/quality/check-schema-bounds.ts` | refused |
| `startMonth` and `endMonth`, `fromWeek` and `toWeek` in a schema of Talos | `scripts/quality/check-schema-bounds.ts` | refused |
| `rounds` beside `maxRounds`, and `start` beside `stop`, in a schema of Skull King | `scripts/quality/check-schema-bounds.ts` | refused |
| names two bounds none of its values enter, with or without a rule | `scripts/quality/schema-bounds.core.test.ts` | refused |
| names the two bounds of a tuple, dates or numbers, until a rule orders them | `scripts/quality/schema-bounds.core.test.ts` | refused |
| two bounds written inside the route | `lint-rules/request-schema-in-schema-file.test.js` | refused |
| two bounds written above the route, as statusUpdateSchema on 12 May | `lint-rules/request-schema-in-schema-file.test.js` | refused |
| a schema imported from a file the check does not load | `lint-rules/request-schema-in-schema-file.test.js` | refused |
| two bounds written inside a tool, in a controller and in a service | `lint-rules/request-schema-in-schema-file.test.js` | refused |
| a validator beside a schema the file keeps for itself | `lint-rules/request-schema-in-schema-file.test.js` | refused |
| a body read with no schema | `lint-rules/request-schema-in-schema-file.test.js` | refused |
| the same check as an assert | `lint-rules/no-own-failure-on-caller-values.test.js` | refused |
| Two bounds of an unknown format whose words are not in the list of the check, such as `kickoffWeek` and `finishWeek` | `scripts/quality/check-schema-bounds.ts` | passes |
| Two examples written the later first, with a rule written backwards | `scripts/quality/check-schema-bounds.ts` | passes |
| Two linked numbers whose names share no word and are not opposites, such as `goal` and `reached` | `scripts/quality/check-schema-bounds.ts` | passes |
| Two free texts that hold dates, with no dated name and no example, such as `booked` and `paid` in `z.string()` | `scripts/quality/check-schema-bounds.ts` | passes |
| Two bounds in the path of a route, each read with `context.req.param` | `lint-rules/request-schema-in-schema-file.js` | passes |
