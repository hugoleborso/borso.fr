# Invariants of last-loop-lepin, in `api/src/ranking`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/last-loop-lepin/`.

## Fastest lap

- The fastest lap is the edition record, kept even for a runner who has since
  stopped, and a voided punch never holds it.

Held by: `api/src/ranking/fastest-lap.core.test.ts` › keeps the record on a runner who stopped punching, since it reads punches only
Held by: `api/src/ranking/fastest-lap.core.test.ts` › returns [] when every punch is voided

- Two runners tied at the millisecond both hold it, and one runner holding it
  twice appears once.

Held by: `api/src/ranking/fastest-lap.core.test.ts` › returns both runners (length 2) when two distinct runners tie at the millisecond
Held by: `api/src/ranking/fastest-lap.core.test.ts` › dedupes by runnerSlug when one runner has multiple punches at the same minimum

## Rank

- Runners still in the race rank before runners who are out, however deep the
  others went.

Held by: `api/src/ranking/ranking.core.test.ts` › keeps an in-race runner ahead of a deeper-running manual DNF
Held by: `api/src/ranking/ranking.service.test.ts` › orders survivors before DNF runners

- A deeper last loop ranks higher, and at equal depth the earlier finish ranks
  higher.

Held by: `api/src/ranking/ranking.core.test.ts` › ranks the deeper loop first even when it was finished later
Held by: `api/src/ranking/ranking.core.test.ts` › tie-breaks identical loops by earliest finishing time

- Two runners on the same loop with the same finish millisecond share their
  rank, and nobody else is tied with them.

Held by: `api/src/ranking/ranking.core.test.ts` › marks two runners ex-aequo on identical millisecond timestamps
Held by: `api/src/ranking/ranking.core.test.ts` › marks only the tied pair ex-aequo, leaving the runner ahead of them ranked first
Held by: `api/src/ranking/ranking.core.test.ts` › does not tie two in-race runners whose loop counts differ but whose last punch lands on the same instant

## Runner status

- A runner who has not closed the loop that should be closed is out, as late.

Held by: `api/src/ranking/ranking.core.test.ts` › puts late runners (DNF=late) after in-race ones, ranked by depth reached

- A runner recorded as out is out, whatever his punches say.

Held by: `api/src/ranking/ranking.core.test.ts` › treats manual DNFs as DNF regardless of punch count

- A missed loop ends the count, so punches after it do not raise it.

Held by: `api/src/ranking/ranking.core.test.ts` › treats a punch with a missing intermediate loop as still in-race up to the gap

## Standings

- A voided punch counts for nothing, in the standings and in the exports.

Held by: `api/src/ranking/ranking.core.test.ts` › ignores voided punches
Held by: `api/src/ranking/laps-csv.core.test.ts` › treats voided punches as missing — the cell stays empty

- The race is over once its end time passes, or once at most one runner is
  still in.

Held by: `api/src/ranking/ranking.core.test.ts` › marks raceEnded true once now passes endsAt
Held by: `api/src/ranking/ranking.core.test.ts` › marks raceEnded true when at most one runner is in-race

- The CSV exports keep the order of the standings.

Held by: `api/src/ranking/laps-csv.core.test.ts` › preserves the ranked order — finishers above DNFs, regardless of slug alphabetic order
