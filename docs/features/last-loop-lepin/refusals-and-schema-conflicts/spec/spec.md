# A typo and a deploy no longer reach Sentry as crashes

## Who it is for

The operator, who organises the race, and the runners who register while a deploy runs. The quality board holds last-loop-lepin to zero production Sentry errors (`docs/quality/targets.md`).

## Evidence

Read in Sentry on 2026-12-22.

- `BORSOFR-16`, 2026-12-16 16:55 UTC, release `ddc41e74d`: the read of `edition_settings` behind the registration sweep (`main.ts:46`, `registration-sweep.service.ts:80`, `edition-settings.repository.ts:84`) failed with Aurora DSQL's `schema has been updated by another transaction (OC001)`. That a migration had just run is inferred from the message.
- `BORSOFR-15`, 2026-12-15 13:26 UTC: `POST /api/admin/editions` with a start after its end threw a plain `Error: startsAt must precede endsAt` (`edition.service.ts:67`), which Sentry received as a crash.

## Behaviours

1. A read that meets a schema change under way (`OC001`) is tried again and answers. If the code on main already does this, the evidence is the commit that added it and its date against the event's, and nothing changes here.
2. An edition whose start does not precede its end is refused as a client error, by creation and by update, and Sentry receives nothing.
3. The admin form shows that refusal in each locale the app declares, the way it shows its other refusals.
4. Every other plain `Error` that a service of this app throws on bad input from a request is refused in the same way.

## Out of scope

- The other apps, unless the fix is in the shared module they already use.
