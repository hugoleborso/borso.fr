import { describe, expect, it } from 'vitest';
import { describeExchanges, describeDefects, type FoundDefect } from './defect-report.core';

const CUT: FoundDefect = {
  kind: 'cut',
  element: 'text "Setlist"',
  measure: '4 of 20 px high lost',
  screen: '/setlists',
  size: '375x553',
  data: 'usual',
  condition: 'plain',
};

// @FollowsBlueprint test-pure-unit
describe('describeDefects', () => {
  it('says nothing when nothing was found', () => {
    expect(describeDefects([])).toEqual([]);
  });

  it('names the defect, the screen, the size, the element and the measure', () => {
    expect(describeDefects([CUT])).toEqual([
      'cut: text "Setlist", 4 of 20 px high lost\n    /setlists at 375x553, usual data',
    ]);
    expect(describeDefects([{ ...CUT, condition: 'offline', data: 'none' }])).toEqual([
      'cut: text "Setlist", 4 of 20 px high lost\n    /setlists at 375x553, no data, offline',
    ]);
  });

  it('gathers what one frame cuts or one bar covers', () => {
    const covered = { ...CUT, kind: 'covered', by: 'nav "Tabs"' };
    expect(
      describeDefects([covered, { ...covered, element: 'button "Go"' }, covered, CUT]),
    ).toEqual([
      'covered: text "Setlist" and 1 more, 4 of 20 px high lost, by nav "Tabs"\n    /setlists at 375x553, usual data',
      'cut: text "Setlist", 4 of 20 px high lost\n    /setlists at 375x553, usual data',
    ]);
  });

  it('counts the same defect once, with everywhere else it shows', () => {
    const found: FoundDefect[] = [
      CUT,
      { ...CUT, size: '320x568', measure: '6 of 20 px high lost' },
      { ...CUT, size: '390x650' },
      { ...CUT, data: 'extreme', condition: 'banner', screen: '/bars' },
      { ...CUT, kind: 'covered' },
    ];
    expect(describeDefects(found)).toEqual([
      'cut: text "Setlist", 4 of 20 px high lost\n    /setlists at 375x553, usual data\n    also 320x568, 390x650 | extreme | banner | 1 more screen',
      'covered: text "Setlist", 4 of 20 px high lost\n    /setlists at 375x553, usual data',
    ]);
    expect(describeDefects([CUT, { ...CUT, screen: '/a' }, { ...CUT, screen: '/b' }])[0]).toContain(
      'also 2 more screens',
    );
  });
});

describe('describeExchanges', () => {
  const kept = new Set(['updating ["auth","me"]', 'wss://live.example/']);

  it('names each exchange a screen not marked isLive keeps, and the mark that keeps none', () => {
    const measure = 'while nobody touches the screen, which its walk does not mark isLive';
    expect(describeExchanges(kept, false)).toEqual([
      { kind: 'keeps an exchange', element: 'updating ["auth","me"]', measure },
      { kind: 'keeps an exchange', element: 'wss://live.example/', measure },
    ]);
    expect(describeExchanges(new Set(), true)).toEqual([
      {
        kind: 'keeps no exchange',
        element: 'the page',
        measure: 'while its walk marks the screen isLive',
      },
    ]);
  });

  it('says nothing when the mark and the page agree', () => {
    expect(describeExchanges(kept, true)).toEqual([]);
    expect(describeExchanges(new Set(), false)).toEqual([]);
  });
});
