import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const GATES = ['check-adr-numbers-resolve.sh', 'check-adr-criteria.sh'] as const;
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

const repositories: string[] = [];

type Gate = (typeof GATES)[number];

function runGate(gate: Gate, records: Record<string, string>): number {
  const directory = mkdtempSync(join(tmpdir(), 'adr-gates-'));
  repositories.push(directory);
  mkdirSync(join(directory, 'scripts'));
  mkdirSync(join(directory, 'docs/adr'), { recursive: true });
  for (const each of GATES) {
    copyFileSync(resolve(import.meta.dirname, each), join(directory, 'scripts', each));
  }
  for (const [filename, body] of Object.entries(records)) {
    writeFileSync(join(directory, 'docs/adr', filename), body);
  }
  try {
    execFileSync(join(directory, 'scripts', gate), { stdio: 'pipe' });
    return 0;
  } catch (error) {
    if (error instanceof Error && 'status' in error && typeof error.status === 'number') {
      return error.status;
    }
    throw error;
  }
}

afterEach(() => {
  for (const directory of repositories.splice(0)) {
    rmSync(directory, { recursive: true, force: true });
  }
});

describe('check-adr-numbers-resolve.sh', () => {
  it('passes a record whose filename and heading agree', () => {
    const records = { '2026-11-11T1318-wide-events.md': '# ADR-2026-11-11T1318: Wide events\n' };

    expect(runGate('check-adr-numbers-resolve.sh', records)).toBe(0);
  });

  it('refuses a heading that names another minute', () => {
    const records = { '2026-11-11T1318-wide-events.md': '# ADR-2026-11-11T1319: Wide events\n' };

    expect(runGate('check-adr-numbers-resolve.sh', records)).toBe(1);
  });

  it('refuses a record still named by a four-digit number', () => {
    const records = { '0007-oxlint.md': '# ADR-0007: Oxlint\n' };

    expect(runGate('check-adr-numbers-resolve.sh', records)).toBe(1);
  });
});

describe('check-adr-criteria.sh', () => {
  it('passes a recent record that says who raised each criterion before the decision', () => {
    const records = {
      '2026-11-11T1318-wide-events.md': `# ADR-2026-11-11T1318: Wide events\n\n${CRITERIA_SECTION}\n`,
    };

    expect(runGate('check-adr-criteria.sh', records)).toBe(0);
  });

  it('passes a record an agent wrote alone, and refuses one that hides who raised its criteria', () => {
    const heading = '# ADR-2026-11-11T1318: Wide events\n\n';
    const name = '2026-11-11T1318-wide-events.md';
    const byAuthor = CRITERIA_SECTION.replace('| operator |', '| author |');
    const unsigned = CRITERIA_SECTION.replace('| Raised by |', '| Weight |');

    expect(runGate('check-adr-criteria.sh', { [name]: `${heading}${byAuthor}\n` })).toBe(0);
    expect(runGate('check-adr-criteria.sh', { [name]: `${heading}${unsigned}\n` })).toBe(1);
  });

  it('refuses a recent record with no criteria', () => {
    const records = {
      '2026-11-11T1318-wide-events.md': '# ADR-2026-11-11T1318: Wide events\n\n## Decision\n',
    };

    expect(runGate('check-adr-criteria.sh', records)).toBe(1);
  });

  it('refuses a recent record that keeps a template comment or a placeholder', () => {
    const heading = '# ADR-2026-11-11T1318: Wide events\n\n';
    for (const left of ['<!-- Delete every comment. -->', '{{3 to 8 sentences.}}']) {
      const records = {
        '2026-11-11T1318-wide-events.md': `${heading}${left}\n\n${CRITERIA_SECTION}\n`,
      };

      expect(runGate('check-adr-criteria.sh', records)).toBe(1);
    }
  });

  it('leaves a record older than the rule alone', () => {
    const records = {
      '2026-10-01T0900-old.md': '# ADR-2026-10-01T0900: Old\n\n## Decision\n',
    };

    expect(runGate('check-adr-criteria.sh', records)).toBe(0);
  });
});
