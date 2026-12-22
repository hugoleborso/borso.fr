import { describe, expect, it } from 'vitest';
import {
  describeLongCopy,
  LONG_BY_DESIGN,
  LONGEST_COPY,
  type LongByDesign,
  measureCopy,
  selectLongCopy,
} from './copy-length.core.ts';

const PATH = 'apps/pragma/site/src/i18n/fr.json';
const AT_LIMIT = 'a'.repeat(LONGEST_COPY);
const TOO_LONG = `${AT_LIMIT}a`;
const NOTICE: readonly LongByDesign[] = [
  { app: 'pragma', keyPrefix: 'legal.', because: 'a legal text' },
];

function select(before: unknown, after: unknown, path = PATH) {
  return selectLongCopy(
    {
      path,
      before: before === null ? null : JSON.stringify(before),
      after: JSON.stringify(after),
    },
    NOTICE,
  );
}

// @FollowsBlueprint test-pure-unit
describe('measureCopy', () => {
  it('counts the written characters, without placeholders, nested translations or outer spaces', () => {
    expect(measureCopy(' {{count}} liens $t(graph.closed, {"count": 1})')).toBe('liens'.length);
  });
});

describe('selectLongCopy', () => {
  it('reports a new text over the limit, at its nested key', () => {
    expect(select({}, { bars: { hint: TOO_LONG }, 'bars.title': AT_LIMIT })).toEqual([
      { path: PATH, key: 'bars.hint', length: LONGEST_COPY + 1 },
    ]);
  });

  it('reads every text of a catalogue the branch adds', () => {
    expect(select(null, { hint: TOO_LONG })).toHaveLength(1);
  });

  it('leaves a long text the branch did not touch, and reports it once edited', () => {
    expect(select({ hint: TOO_LONG }, { hint: TOO_LONG })).toEqual([]);
    expect(select({ hint: TOO_LONG }, { hint: `${TOO_LONG}b` })).toHaveLength(1);
  });

  it('leaves a text that is long by design, in its own app only', () => {
    expect(select({}, { legal: { terms: TOO_LONG } })).toEqual([]);
    expect(
      select({}, { legal: { terms: TOO_LONG } }, 'apps/talos/site/src/i18n/fr.json'),
    ).toHaveLength(1);
    expect(select({}, { 'not-legal.terms': TOO_LONG })).toHaveLength(1);
  });

  it('skips what is not a text', () => {
    expect(select({}, { count: 1, nothing: null })).toEqual([]);
  });
});

describe('describeLongCopy', () => {
  it('names each text, its length, the limit and the list of exceptions', () => {
    const message = describeLongCopy([
      { path: PATH, key: 'bars.hint', length: 90 },
      { path: PATH, key: 'bars.note', length: 95 },
    ]);
    expect(message).toContain(`longer than ${LONGEST_COPY} characters`);
    expect(message).toContain(`  ${PATH} › bars.hint: 90 characters\n  ${PATH} › bars.note: 95`);
    expect(message).toContain('LONG_BY_DESIGN');
  });
});

describe('LONG_BY_DESIGN', () => {
  it('gives a reason for every exception', () => {
    expect(LONG_BY_DESIGN.every(({ because }) => because.length > 0)).toBe(true);
  });
});
