import { buildBibText } from '@domain/bib-label.core';
import type { LoopPunch } from '../punch/punch.types';
import type { Standings } from './ranking.types';

export function mostRecentCorrectionAt(punches: readonly LoopPunch[]): Date | null {
  const amendmentsMs = punches
    .flatMap((punch) => [punch.correctedAt, punch.voidedAt])
    .filter((instant): instant is Date => instant !== null)
    .map((instant) => instant.getTime());
  const latestMs = amendmentsMs.reduce(
    (latest, current) => Math.max(latest, current),
    Number.NEGATIVE_INFINITY,
  );
  return Number.isFinite(latestMs) ? new Date(latestMs) : null;
}

const CSV_HEADER =
  'rank,bib,runner_slug,display_name,status,out_at_loop,last_loop,last_finished_at';

function csvQuote(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

function formatStandingsRow(entry: Standings['ranked'][number]): string {
  const status = entry.status.kind;
  const outAtLoop = entry.status.kind === 'dnf' ? `${entry.status.outAtLoop}` : '';
  const lastLoop = entry.status.kind === 'dnf' ? '' : `${entry.status.lastLoop}`;
  const finishedIso = entry.lastFinishedAt?.toISOString() ?? '';
  return [
    `${entry.rank}`,
    entry.runner.bib === null ? '' : buildBibText(entry.runner.bib),
    entry.runner.slug,
    csvQuote(entry.runner.displayName),
    status,
    outAtLoop,
    lastLoop,
    finishedIso,
  ].join(',');
}

// @FollowsBlueprint core-serializer
export function formatStandingsAsCsv(standings: Standings): string {
  const lines = [...standings.ranked, ...standings.relayRanked].map(formatStandingsRow);
  return `${CSV_HEADER}\n${lines.join('\n')}\n`;
}
