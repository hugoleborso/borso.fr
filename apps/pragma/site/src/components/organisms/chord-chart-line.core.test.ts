import { describe, expect, it } from 'vitest';
import { describeChartLine } from './chord-chart-line.core';

// @FollowsBlueprint test-pure-unit
describe('describeChartLine', () => {
  const COMMENT = { kind: 'directive', name: 'comment', value: 'Slide' } as const;
  const TITLE = { kind: 'directive', name: 'title', value: 'Helpless' } as const;

  it('draws a comment inside a solo as the note of that solo, and as a plain note elsewhere', () => {
    expect(describeChartLine(COMMENT, 'solo')).toEqual({ kind: 'solo-note', text: 'Slide' });
    expect(describeChartLine(COMMENT, 'verse')).toEqual({ kind: 'note', text: 'Slide' });
  });

  it('draws a title as a title and any other directive as a note, in a solo too', () => {
    const capo = { kind: 'directive', name: 'capo', value: '2' } as const;
    expect(describeChartLine(TITLE, 'solo')).toEqual({ kind: 'title', text: 'Helpless' });
    expect(describeChartLine(TITLE, 'body')).toEqual({ kind: 'title', text: 'Helpless' });
    expect(describeChartLine(capo, 'solo')).toEqual({ kind: 'note', text: '2' });
  });

  it('leaves every other line as it was read', () => {
    const line = { kind: 'plain-line', text: 'la la' } as const;
    expect(describeChartLine(line, 'solo')).toBe(line);
  });
});
