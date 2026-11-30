import { describe, expect, it } from 'vitest';
import {
  buildMcpRunFireText,
  composeFollowedSession,
  cutRunSubject,
  selectMcpRunStateKey,
} from './claude-code-session.core';

const ID = '5f2c7d0e-3b1a-4c2e-9f4d-1a2b3c4d5e6f';
const RUN = {
  sessionUrl: 'https://claude.ai/code/session_1',
  firedAt: new Date('2026-11-29T10:00:00.000Z'),
};

// @FollowsBlueprint test-pure-unit
describe('the fire of a Claude Code session', () => {
  it('opens the message with the run id, so the routine can report under it', () => {
    expect(buildMcpRunFireText(ID, 'Range mes mails')).toBe(`[mcp-run ${ID}] Range mes mails`);
  });

  it('keeps the first 200 characters of the fire text as the subject', () => {
    const fireText = buildMcpRunFireText(ID, 'a'.repeat(300));
    expect(cutRunSubject(fireText)).toHaveLength(200);
    expect(cutRunSubject(fireText).startsWith('[mcp-run ')).toBe(true);
    expect(cutRunSubject('court')).toBe('court');
  });

  it('reads the result under mcp-runs.<id>', () => {
    expect(selectMcpRunStateKey(ID)).toBe(`mcp-runs.${ID}`);
  });
});

describe('composeFollowedSession', () => {
  it('answers running while the routine has written nothing', () => {
    expect(composeFollowedSession(RUN, null)).toEqual({
      sessionUrl: 'https://claude.ai/code/session_1',
      firedAt: '2026-11-29T10:00:00.000Z',
      status: 'running',
    });
  });

  it('spreads the result the routine wrote, keeping the run’s own address and time', () => {
    expect(
      composeFollowedSession(
        { sessionUrl: null, firedAt: RUN.firedAt },
        { value: { status: 'done', summary: 'Trié.', links: [], sessionUrl: 'ignored' } },
      ),
    ).toEqual({
      status: 'done',
      summary: 'Trié.',
      links: [],
      sessionUrl: null,
      firedAt: '2026-11-29T10:00:00.000Z',
    });
  });

  it('wraps a result that is not an object', () => {
    expect(composeFollowedSession(RUN, { value: 'fini' })).toEqual({
      sessionUrl: 'https://claude.ai/code/session_1',
      firedAt: '2026-11-29T10:00:00.000Z',
      value: 'fini',
    });
    expect(composeFollowedSession(RUN, { value: ['a'] })).toMatchObject({ value: ['a'] });
    expect(composeFollowedSession(RUN, { value: null })).toMatchObject({ value: null });
  });
});
