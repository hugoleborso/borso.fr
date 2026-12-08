import { describe, expect, it } from 'vitest';
import {
  describeDateLine,
  formatPartialDate,
  readPartialDate,
  selectDateLine,
  type Translate,
} from './graph-dates.core';

const FRENCH = 'fr-FR';

const WORDING: Readonly<Record<string, string>> = {
  'graph.date.since': 'depuis {{since}}',
  'graph.date.span': '{{since}} → {{until}}',
  'graph.date.until': 'jusqu’en {{until}}',
  'graph.date.approximate': 'vers {{date}}',
};

const translate: Translate = (key, values = {}) =>
  Object.entries(values).reduce(
    (text, [name, value]) => text.replace(`{{${name}}}`, String(value)),
    WORDING[key] ?? key,
  );

// @FollowsBlueprint test-pure-unit
describe('readPartialDate', () => {
  it('reads a year, a month or a day, and the approximation mark', () => {
    expect(readPartialDate('2019')).toEqual({
      year: '2019',
      month: null,
      day: null,
      isApproximate: false,
    });
    expect(readPartialDate('~2026-12')).toEqual({
      year: '2026',
      month: '12',
      day: null,
      isApproximate: true,
    });
    expect(readPartialDate('2026-12-07')).toEqual({
      year: '2026',
      month: '12',
      day: '07',
      isApproximate: false,
    });
  });

  it('reads nothing from an absent or unreadable date', () => {
    expect(readPartialDate(undefined)).toBeNull();
    expect(readPartialDate('bientôt')).toBeNull();
  });
});

describe('selectDateLine', () => {
  it('reads « since » for an open relation with a start, and nothing without one', () => {
    expect(selectDateLine({ since: '2019', isClosed: false })?.kind).toBe('since');
    expect(selectDateLine({ until: '2020', isClosed: false })).toBeNull();
    expect(selectDateLine({ isClosed: false })).toBeNull();
  });

  it('reads a span for a closed relation with both ends, and « until » without a start', () => {
    expect(selectDateLine({ since: '2019', until: '2021', isClosed: true })).toEqual({
      kind: 'span',
      since: { year: '2019', month: null, day: null, isApproximate: false },
      until: { year: '2021', month: null, day: null, isApproximate: false },
    });
    expect(selectDateLine({ until: '2021', isClosed: true })?.kind).toBe('until');
    expect(selectDateLine({ since: '2019', isClosed: true })?.kind).toBe('since');
  });
});

describe('formatPartialDate', () => {
  it('writes a year, a short month with its year, or a short day with its year', () => {
    const year = { year: '2026', month: null, day: null, isApproximate: false };
    expect(formatPartialDate(year, FRENCH)).toBe('2026');
    expect(formatPartialDate({ ...year, month: '12' }, FRENCH)).toBe('déc. 2026');
    expect(formatPartialDate({ ...year, month: '12', day: '07' }, FRENCH)).toBe('7 déc. 2026');
  });
});

describe('describeDateLine', () => {
  it('words each kind of line, an approximate date with « vers »', () => {
    const line = (since?: string, until?: string, isClosed = false) =>
      describeDateLine(
        selectDateLine({
          ...(since === undefined ? {} : { since }),
          ...(until === undefined ? {} : { until }),
          isClosed,
        }),
        translate,
        FRENCH,
      );
    expect(line('~2019-03')).toBe('depuis vers mars 2019');
    expect(line('2019', '2021-06-30', true)).toBe('2019 → 30 juin 2021');
    expect(line(undefined, '2021', true)).toBe('jusqu’en 2021');
    expect(line()).toBe('');
  });
});
