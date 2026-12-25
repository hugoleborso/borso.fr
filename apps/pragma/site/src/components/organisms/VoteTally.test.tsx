// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import '../../i18n/i18n.setup';
import { indexRows } from '../../lib/found-row.utils';
import { VoteTally } from './VoteTally';

const TITLE = 'Do not stop believing, the long acoustic version';

// @FollowsBlueprint test-component-render
describe('VoteTally', () => {
  afterEach(cleanup);

  it('wraps a long title, and lines the ranking up with the header at each width', () => {
    render(
      <VoteTally
        tallies={[{ songId: 'one', points: 3, voterCount: 1, pointsByMember: { ada: 3 } }]}
        songsById={indexRows([{ id: 'one', title: TITLE, artist: 'Journey' }])}
        membersById={indexRows([{ id: 'ada', firstName: 'Ada', color: '#c0392b' }])}
      />,
    );
    expect(screen.getByText(TITLE).classList.contains('break-words')).toBe(true);
    const list = screen.getByRole('list');
    expect(['px-4', 'sm:px-9'].every((name) => list.classList.contains(name))).toBe(true);
  });
});
