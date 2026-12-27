---
summary: '`insert … onConflictDoNothing().returning()` answers an empty array when the conflict cancels the insert, so read `rows.length` to know who wrote first; the Drizzle page does not say it.'
triggers:
  output:
    - 'onConflictDoNothing\('
---

# An insert cancelled on a conflict returns no row

The [Drizzle insert page](https://orm.drizzle.team/docs/insert) says
`onConflictDoNothing` cancels the insert on a conflict. It does not say what
`returning()` then answers, as the fix round of PR #609 logged.

Postgres answers no row. Measured on the local Postgres of
`scripts/local-postgres.sh`, a second insert of the same primary key with
`ON CONFLICT DO NOTHING RETURNING k` printed `INSERT 0 0` and no row, where the
first printed the row and `INSERT 0 1`.

So a first write two members send at once is claimed this way: the request
whose `returning()` holds a row wrote first, and the other reads the stored row
and is refused or merged from it. `transitions.repository.ts` in pragma does
it. Whether Aurora DSQL answers the same was not measured here. The preview
checks of PR #609 fired 31 pairs of first writes on DSQL and each pair answered
200 and 409.
