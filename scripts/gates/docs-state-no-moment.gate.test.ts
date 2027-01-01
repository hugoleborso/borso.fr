import { describe, expect, it } from 'vitest';
import { listRefusalsOf } from './in-memory-repository.adapter.ts';
import { gate } from './docs-state-no-moment.gate.ts';

const RUNBOOK = 'docs/knowledge/a-runbook.md';
const LIVING = { 'CLAUDE.md': 'Run the script.\n' };

function judgeLine(path: string, line: string): string[] {
  return listRefusalsOf(gate, { tree: { ...LIVING, [path]: `# A title\n\n${line}\n` } });
}

describe('docs-state-no-moment', () => {
  it.each([
    [RUNBOOK, 'No run had executed it on that date.'],
    ['docs/adr/2099-01-01T0000-a.md', 'Not tried: Safari on an iPhone.'],
    ['docs/features/pragma/a/spec/spec.md', 'Pressing one says it needs the network, as today.'],
    ['CLAUDE.md', 'Its API may still change.'],
    ['docs/architecture/a.md', 'The route is not used yet.'],
    ['docs/adr/2099-01-01T0000-a.md', 'The form answers as it does today.'],
  ])('refuses a moment added to %s', (path, line) => {
    expect(judgeLine(path, line)).toStrictEqual([`${path}:3: ${line}`]);
  });

  it.each([
    [RUNBOOK, 'The script runs its agents one at a time.'],
    [RUNBOOK, 'When no session has a setlist, the list is hidden.'],
    [RUNBOOK, 'The page asks a name of whoever opens it for the first time.'],
    [RUNBOOK, 'It printed "not tried" and `for now`.'],
    ['docs/dantotsus/a-story.md', 'No run had executed it.'],
    ['docs/features/pragma/a/validation/report.md', 'Not tried on Safari.'],
  ])('accepts, in %s, %s', (path, line) => {
    expect(judgeLine(path, line)).toStrictEqual([]);
  });
});
