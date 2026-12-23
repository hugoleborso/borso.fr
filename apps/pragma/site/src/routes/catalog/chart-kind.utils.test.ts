import { describe, expect, it } from 'vitest';
import {
  extractChartKind,
  hasChosenChart,
  isChordTextKind,
  selectChordProCharts,
  selectChordProText,
} from './chart-kind.utils';

// @FollowsBlueprint test-pure-unit
describe('isChordTextKind', () => {
  it('names the kind typed as text, not the uploaded files', () => {
    expect(isChordTextKind('chordpro')).toBe(true);
    expect(isChordTextKind('pdf')).toBe(false);
  });
});

describe('extractChartKind', () => {
  it('returns null for a missing chart (the regression case — API field is `chart`, not `chordChart`)', () => {
    expect(extractChartKind(null)).toBe(null);
    expect(extractChartKind(undefined)).toBe(null);
  });

  it('returns the chordpro tag', () => {
    expect(extractChartKind({ kind: 'chordpro' })).toBe('chordpro');
  });

  it('returns the pdf tag', () => {
    expect(extractChartKind({ kind: 'pdf' })).toBe('pdf');
  });

  it('returns the image tag', () => {
    expect(extractChartKind({ kind: 'image' })).toBe('image');
  });

  it('rejects unknown kinds rather than passing them through', () => {
    expect(extractChartKind({ kind: 'midi' })).toBe(null);
    expect(extractChartKind({})).toBe(null);
  });
});

describe('selectChordProText', () => {
  it('returns the source of a chordpro chart', () => {
    expect(selectChordProText({ kind: 'chordpro', text: '{t: Song}' })).toBe('{t: Song}');
  });

  it('returns null for a chart of another kind', () => {
    expect(selectChordProText({ kind: 'pdf' })).toBeNull();
    expect(selectChordProText({ kind: 'image' })).toBeNull();
  });

  it('returns null for a chart of another kind that does carry text', () => {
    expect(selectChordProText({ kind: 'pdf', text: '{t: Song}' })).toBeNull();
  });

  it('returns null when the song carries no chart at all', () => {
    expect(selectChordProText(null)).toBeNull();
    expect(selectChordProText(undefined)).toBeNull();
  });

  it('returns null for a chordpro chart whose text is missing or not a string', () => {
    expect(selectChordProText({ kind: 'chordpro' })).toBeNull();
    expect(selectChordProText({ kind: 'chordpro', text: 42 })).toBeNull();
  });
});

describe('hasChosenChart', () => {
  it('answers no while the draft holds no chart', () => {
    expect(hasChosenChart('none')).toBe(false);
  });

  it('answers yes for any chosen kind', () => {
    expect(hasChosenChart('image')).toBe(true);
  });
});

describe('selectChordProCharts', () => {
  it('keeps the ChordPro charts in order and leaves the files out', () => {
    const grid = { kind: 'chordpro', text: '[C]' } as const;
    const solo = { kind: 'chordpro', text: '[G]' } as const;
    const scan = { kind: 'pdf', s3Key: 'a.pdf' } as const;
    expect(selectChordProCharts([scan, grid, solo])).toEqual([grid, solo]);
  });
});
