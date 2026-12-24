import { describe, expect, it } from 'vitest';
import { ACTED, PASS } from './check.core.ts';
import { foldFirings, listFirings, renderFiringLines, totalFirings } from './firings.core.ts';

// @FollowsBlueprint test-pure-unit
describe('listFirings', () => {
  it('keeps a check that spoke, refused, blocked or acted, and drops one that passed', () => {
    const checks = ['advice', 'refusal', 'stop', 'folder', 'quiet'].map((name) => ({ name }));
    expect(
      listFirings(checks, [
        { kind: 'context', text: 'read this' },
        { kind: 'refuse', rule: 'refusal', lines: [], summary: '' },
        { kind: 'block', reason: 'show it' },
        ACTED,
        PASS,
      ]),
    ).toEqual([
      { check: 'advice', effect: 'context' },
      { check: 'refusal', effect: 'refuse' },
      { check: 'stop', effect: 'block' },
      { check: 'folder', effect: 'acted' },
    ]);
  });

  it('drops a check with no verdict', () => {
    expect(listFirings([{ name: 'advice' }], [])).toEqual([]);
  });
});

describe('renderFiringLines', () => {
  it('writes one dated line per firing', () => {
    const firings = [
      { check: 'lint-write', effect: 'context' },
      { check: 'session-env', effect: 'acted' },
    ];
    expect(renderFiringLines(firings, new Date('2026-12-24T23:59:00Z'))).toBe(
      '2026-12-24\tlint-write\tcontext\n2026-12-24\tsession-env\tacted\n',
    );
  });
});

describe('foldFirings', () => {
  it('counts equal lines and sorts them by day then check', () => {
    expect(
      foldFirings('2026-12-25\ta\tcontext\n2026-12-24\tb\trefuse\n2026-12-25\ta\tcontext\n'),
    ).toBe('2026-12-24\tb\trefuse\t1\n2026-12-25\ta\tcontext\t2\n');
  });
});

describe('totalFirings', () => {
  it('adds every tally, keeps the last day, and lists a check that never fired', () => {
    expect(
      totalFirings(
        ['silent', 'unused', 'busy', 'busy', 'absent'],
        [
          '2026-12-25\tbusy\tcontext\t2\n2026-12-24\tretired\tcontext\t9\n',
          '2026-12-24\tbusy\trefuse\t3\n2026-12-26\tsilent\tacted\t1\n',
        ],
      ),
    ).toEqual([
      { check: 'busy', count: 5, lastDay: '2026-12-25' },
      { check: 'silent', count: 1, lastDay: '2026-12-26' },
      { check: 'absent', count: 0, lastDay: null },
      { check: 'unused', count: 0, lastDay: null },
    ]);
  });
});
