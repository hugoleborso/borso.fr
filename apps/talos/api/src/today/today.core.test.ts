import { describe, expect, it } from 'vitest';
import { buildJournalPath, readBrief } from './today.core';

describe('readBrief', () => {
  it('reads the sent brief section of the journal', () => {
    expect(
      readBrief(
        '2026-10-05',
        '---\ntype: journal\n---\n# 2026-10-05\n\n## Brief envoyé\n\n**Lundi**\n\n## Fait\nx',
      ),
    ).toEqual({ date: '2026-10-05', markdown: '**Lundi**' });
  });

  it('answers null when the journal or its brief is missing', () => {
    expect(readBrief('2026-10-05', '')).toBeNull();
    expect(readBrief('2026-10-05', '# 2026-10-05\n## Fait\n')).toBeNull();
  });
});

describe('buildJournalPath', () => {
  it('points at the journal of the day', () => {
    expect(buildJournalPath('2026-10-05')).toBe('journal/2026-10-05.md');
  });
});
