import { describe, expect, it } from 'vitest';
import { ACTED, PASS } from './check.core.ts';
import {
  foldFirings,
  listFirings,
  renderFiringLines,
  renderFiringTotal,
  totalFirings,
} from './firings.core.ts';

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

  it('adds one line for each check named blind, on a verdict that passed or blocked', () => {
    const boxBlind = { check: 'sweep', action: 'end the turn' } as const;
    const pageBlind = { check: 'copy', action: 'send a file' } as const;

    expect(
      listFirings(
        [{ name: 'names' }, { name: 'names' }],
        [
          { kind: 'pass', blind: [boxBlind] },
          { kind: 'block', reason: 'x', blind: [pageBlind] },
        ],
      ),
    ).toEqual([
      { check: 'sweep', effect: 'blind mcp__ccd_turn__wrap_up|WrapUp' },
      { check: 'names', effect: 'block' },
      { check: 'copy', effect: 'blind SendUserFile' },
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
        ['silent', 'unused', 'busy', 'busy', 'absent'].map((name) => ({ name })),
        [
          '2026-12-25\tbusy\tcontext\t2\n2026-12-24\tretired\tcontext\t9\n',
          '2026-12-24\tbusy\trefuse\t3\n2026-12-26\tsilent\tacted\t1\n',
        ],
      ),
    ).toEqual([
      { check: 'busy', count: 5, lastDay: '2026-12-25', blind: [] },
      { check: 'silent', count: 1, lastDay: '2026-12-26', blind: [] },
      { check: 'absent', count: 0, lastDay: null, blind: [] },
      { check: 'unused', count: 0, lastDay: null, blind: [] },
    ]);
  });

  it('keeps a blind line out of the count, and drops it once the action has other names', () => {
    const tally = [
      '2026-12-24\tsweep\tblind mcp__ccd_turn__wrap_up|WrapUp\t1',
      '2026-12-26\tsweep\tblind mcp__ccd_turn__wrap_up|WrapUp\t1',
      '2026-12-25\tsweep\trefuse\t2',
      '2026-12-27\tsweep\tblind SendUserFile|OlderName\t1',
      '2026-12-27\tother\tblind SendUserFile\t1',
    ].join('\n');

    expect(
      totalFirings([{ name: 'sweep', actions: ['send a file', 'end the turn'] }], [tally]),
    ).toEqual([
      {
        check: 'sweep',
        count: 2,
        lastDay: '2026-12-25',
        blind: [{ action: 'end the turn', lastDay: '2026-12-26' }],
      },
    ]);
  });
});

describe('renderFiringTotal', () => {
  const blind = [{ action: 'end the turn', lastDay: '2026-12-26' }] as const;

  it('says never only of a check that could have been called', () => {
    expect(renderFiringTotal({ check: 'a', count: 0, lastDay: null, blind: [] })).toBe(
      '0\tnever\ta\n',
    );
    expect(renderFiringTotal({ check: 'a', count: 0, lastDay: null, blind })).toBe(
      '0\tblind on 2026-12-26, waits for a tool to end the turn\ta\n',
    );
  });

  it('keeps the last day a check fired beside what it is blind to', () => {
    expect(renderFiringTotal({ check: 'a', count: 2, lastDay: '2026-12-25', blind })).toBe(
      '2\t2026-12-25, blind on 2026-12-26, waits for a tool to end the turn\ta\n',
    );
  });
});
