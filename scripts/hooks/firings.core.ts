// @FollowsBlueprint utils-pure-module
import type { Check, Verdict } from './check.core.ts';

export const FIRING_LOG = 'hook-firings.tsv';
export const TALLY_DIRECTORY = 'docs/quality/hook-firings';

const ISO_DATE_LENGTH = 10;

export interface Firing {
  readonly check: string;
  readonly effect: string;
}

export interface FiringTotal {
  readonly check: string;
  readonly count: number;
  readonly lastDay: string | null;
}

function nameEffect(verdict: Verdict): string | null {
  if (verdict.kind !== 'pass') return verdict.kind;
  return verdict.acted === true ? 'acted' : null;
}

export function listFirings(
  checks: readonly Pick<Check, 'name'>[],
  verdicts: readonly Verdict[],
): Firing[] {
  return checks.flatMap(({ name }, index) => {
    const verdict = verdicts[index];
    const effect = verdict === undefined ? null : nameEffect(verdict);
    return effect === null ? [] : [{ check: name, effect }];
  });
}

export function renderFiringLines(firings: readonly Firing[], at: Date): string {
  const day = at.toISOString().slice(0, ISO_DATE_LENGTH);
  return firings.map(({ check, effect }) => `${day}\t${check}\t${effect}\n`).join('');
}

export function foldFirings(log: string): string {
  const counts = new Map<string, number>();
  for (const line of log.split('\n').filter(Boolean)) {
    counts.set(line, (counts.get(line) ?? 0) + 1);
  }
  return [...counts]
    .toSorted(([first], [second]) => first.localeCompare(second))
    .map(([line, count]) => `${line}\t${count}\n`)
    .join('');
}

export function totalFirings(
  checkNames: readonly string[],
  tallies: readonly string[],
): FiringTotal[] {
  const rows = tallies.flatMap((tally) => tally.split('\n')).map((line) => line.split('\t'));
  return [...new Set(checkNames)]
    .map((check) => {
      const fired = rows.filter((row) => row[1] === check);
      const days = fired.flatMap((row) => row.slice(0, 1)).toSorted();
      const count = fired.reduce((total, row) => total + Number(row[3]), 0);
      return { check, count, lastDay: days.at(-1) ?? null };
    })
    .toSorted(
      (first, second) => second.count - first.count || first.check.localeCompare(second.check),
    );
}
