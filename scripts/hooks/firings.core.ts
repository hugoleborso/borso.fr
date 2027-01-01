// @FollowsBlueprint utils-pure-module
import { type AgentAction, listToolNames } from './agent-actions.core.ts';
import type { Check, Verdict } from './check.core.ts';

export const FIRING_LOG = 'hook-firings.tsv';
export const TALLY_DIRECTORY = 'docs/quality/hook-firings';

const ISO_DATE_LENGTH = 10;
const BLIND = 'blind';

export interface Firing {
  readonly check: string;
  readonly effect: string;
}

export interface FiringTotal {
  readonly check: string;
  readonly count: number;
  readonly lastDay: string | null;
  readonly blind: readonly BlindAction[];
}

interface BlindAction {
  readonly action: AgentAction;
  readonly lastDay: string;
}

function nameEffect(verdict: Verdict): string | null {
  if (verdict.kind !== 'pass') return verdict.kind;
  return verdict.acted === true ? 'acted' : null;
}

function nameBlindEffect(action: AgentAction): string {
  return `${BLIND} ${listToolNames(action).join('|')}`;
}

function listBlindFirings(verdict: Verdict): Firing[] {
  return (verdict.blind ?? []).map(({ check, action }) => ({
    check,
    effect: nameBlindEffect(action),
  }));
}

export function listFirings(
  checks: readonly Pick<Check, 'name'>[],
  verdicts: readonly Verdict[],
): Firing[] {
  return checks.flatMap(({ name }, index) => {
    const verdict = verdicts[index];
    if (verdict === undefined) return [];
    const effect = nameEffect(verdict);
    return [...(effect === null ? [] : [{ check: name, effect }]), ...listBlindFirings(verdict)];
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

function readLastDay(rows: readonly (readonly string[])[]): string | null {
  return (
    rows
      .flatMap((row) => row.slice(0, 1))
      .toSorted()
      .at(-1) ?? null
  );
}

export function totalFirings(
  checks: readonly Pick<Check, 'name' | 'actions'>[],
  tallies: readonly string[],
): FiringTotal[] {
  const rows = tallies.flatMap((tally) => tally.split('\n')).map((line) => line.split('\t'));
  return [...new Map(checks.map((check) => [check.name, check])).values()]
    .map(({ name, actions = [] }) => {
      const recorded = rows.filter((row) => row[1] === name);
      const fired = recorded.filter((row) => !String(row[2]).startsWith(BLIND));
      const blind = actions.flatMap((action) => {
        const lastDay = readLastDay(recorded.filter((row) => row[2] === nameBlindEffect(action)));
        return lastDay === null ? [] : [{ action, lastDay }];
      });
      const count = fired.reduce((total, row) => total + Number(row[3]), 0);
      return { check: name, count, lastDay: readLastDay(fired), blind };
    })
    .toSorted(
      (first, second) => second.count - first.count || first.check.localeCompare(second.check),
    );
}

export function renderFiringTotal({ check, count, lastDay, blind }: FiringTotal): string {
  const waits = blind.map(
    ({ action, lastDay: day }) => `blind on ${day}, waits for a tool to ${action}`,
  );
  const fired = lastDay ?? (blind.length === 0 ? 'never' : null);
  return `${count}\t${[fired, ...waits].filter((part) => part !== null).join(', ')}\t${check}\n`;
}
