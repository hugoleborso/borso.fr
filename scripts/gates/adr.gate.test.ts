import { describe, expect, it } from 'vitest';
import { listRefusalsOf, type Tree } from './in-memory-repository.adapter.ts';
import { gate as criteria } from './adr-criteria.gate.ts';
import { gate as numbers } from './adr-numbers-resolve.gate.ts';
import type { RunnableGate } from './runner.core.ts';

const CRITERIA_SECTION = [
  '## Criteria',
  '',
  '| Criterion | Raised by |',
  '| --- | --- |',
  '| Changes the app | operator |',
  '',
  '## Decision',
  '',
  'We do it.',
].join('\n');

function countRefusals(gate: RunnableGate, records: Tree): number {
  const tree = Object.entries(records).map(([name, body]) => [`docs/adr/${name}`, body]);
  return listRefusalsOf(gate, { tree: Object.fromEntries(tree) }).length;
}

describe('adr-numbers-resolve', () => {
  it('passes a record whose filename and heading agree', () => {
    const records = { '2026-11-11T1318-wide-events.md': '# ADR-2026-11-11T1318: Wide events\n' };

    expect(countRefusals(numbers, records)).toBe(0);
  });

  it('refuses a heading that names another minute', () => {
    const records = { '2026-11-11T1318-wide-events.md': '# ADR-2026-11-11T1319: Wide events\n' };

    expect(countRefusals(numbers, records)).toBe(1);
  });

  it('refuses a record still named by a four-digit number', () => {
    const records = { '0007-oxlint.md': '# ADR-0007: Oxlint\n' };

    expect(countRefusals(numbers, records)).toBe(1);
  });
});

describe('adr-criteria', () => {
  it('passes a recent record that says who raised each criterion before the decision', () => {
    const records = {
      '2026-11-11T1318-wide-events.md': `# ADR-2026-11-11T1318: Wide events\n\n${CRITERIA_SECTION}\n`,
    };

    expect(countRefusals(criteria, records)).toBe(0);
  });

  it('passes a record an agent wrote alone, and refuses one that hides who raised its criteria', () => {
    const heading = '# ADR-2026-11-11T1318: Wide events\n\n';
    const name = '2026-11-11T1318-wide-events.md';
    const byAuthor = CRITERIA_SECTION.replace('| operator |', '| author |');
    const unsigned = CRITERIA_SECTION.replace('| Raised by |', '| Weight |');

    expect(countRefusals(criteria, { [name]: `${heading}${byAuthor}\n` })).toBe(0);
    expect(countRefusals(criteria, { [name]: `${heading}${unsigned}\n` })).toBe(1);
  });

  it('refuses a recent record with no criteria', () => {
    const records = {
      '2026-11-11T1318-wide-events.md': '# ADR-2026-11-11T1318: Wide events\n\n## Decision\n',
    };

    expect(countRefusals(criteria, records)).toBe(1);
  });

  it('refuses a recent record that keeps a template comment or a placeholder', () => {
    const heading = '# ADR-2026-11-11T1318: Wide events\n\n';
    for (const left of ['<!-- Delete every comment. -->', '{{3 to 8 sentences.}}']) {
      const records = {
        '2026-11-11T1318-wide-events.md': `${heading}${left}\n\n${CRITERIA_SECTION}\n`,
      };

      expect(countRefusals(criteria, records)).toBe(1);
    }
  });

  it('leaves a record older than the rule alone', () => {
    const records = {
      '2026-10-01T0900-old.md': '# ADR-2026-10-01T0900: Old\n\n## Decision\n',
      '2026-11-11T1318-new.md': `# ADR-2026-11-11T1318: New\n\n${CRITERIA_SECTION}\n`,
    };

    expect(countRefusals(criteria, records)).toBe(0);
  });
});
