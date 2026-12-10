# Invariants of last-loop-lepin, in `api/src/ranking`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/last-loop-lepin/`.

## Fastest lap

- The fastest lap is the edition record, kept even for a runner who has since
  stopped.

Held by: `fastest-lap.core.test.ts` › keeps the record on a runner who stopped punching, since it reads punches only

- A voided punch never holds the fastest lap.

Held by: `fastest-lap.core.test.ts` › returns [] when every punch is voided

- Two runners tied at the millisecond both hold the fastest lap.

Held by: `fastest-lap.core.test.ts` › returns both runners (length 2) when two distinct runners tie at the millisecond

- One runner holding the fastest lap twice appears once.

Held by: `fastest-lap.core.test.ts` › dedupes by runnerSlug when one runner has multiple punches at the same minimum

## Rank

- Runners still in the race rank before runners who are out, however deep the
  others went.

Held by: `ranking.core.test.ts` › keeps an in-race runner ahead of a deeper-running manual DNF

- A deeper last loop ranks higher.

Held by: `ranking.core.test.ts` › ranks the deeper loop first even when it was finished later

- At equal depth, the earlier finish ranks higher.

Held by: `ranking.core.test.ts` › tie-breaks identical loops by earliest finishing time

- Two runners on the same loop with the same finish millisecond share their
  rank, and nobody else is tied with them.

Held by: `ranking.core.test.ts` › marks only the tied pair ex-aequo, leaving the runner ahead of them ranked first

- Two runners on different loops are never tied, even when their last punches
  land on the same instant.

Held by: `ranking.core.test.ts` › does not tie two in-race runners whose loop counts differ but whose last punch lands on the same instant

## Runner status

- A runner who has not closed the loop that should be closed is out, as late.

Held by: `ranking.core.test.ts` › puts late runners (DNF=late) after in-race ones, ranked by depth reached

- A runner recorded as out is out, whatever his punches say.

Held by: `ranking.core.test.ts` › treats manual DNFs as DNF regardless of punch count

- A missed loop ends the count, so punches after it do not raise it.

Held by: `ranking.core.test.ts` › treats a punch with a missing intermediate loop as still in-race up to the gap

## Standings

- A voided punch counts for nothing in the standings.

Held by: `ranking.core.test.ts` › ignores voided punches

- A voided punch counts for nothing in the exports.

Held by: `laps-csv.core.test.ts` › treats voided punches as missing — the cell stays empty

- The race is over once its end time passes.

Held by: `ranking.core.test.ts` › marks raceEnded true once now passes endsAt

- The race is over once at most one runner is still in.

Held by: `ranking.core.test.ts` › marks raceEnded true when at most one runner is in-race

- The CSV exports keep the order of the standings.

Held by: `laps-csv.core.test.ts` › preserves the ranked order — finishers above DNFs, regardless of slug alphabetic order
