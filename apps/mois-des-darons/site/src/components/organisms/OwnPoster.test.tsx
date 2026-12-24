import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import '../../i18n/i18n.setup';
import { standingsKeys } from '../../lib/queries/standings.queries';
import { measureClassLength } from '../../styles/css-length.test-utils';
import { OwnPoster } from './OwnPoster';

const PHONE = { width: 375, height: 667 };
const MEMBER = {
  id: 'm1',
  pseudo: 'MAMMOUTH MOQUEUR',
  goalPoints: 500,
  isAdmin: true,
  photoVersion: null,
};

function measureNameBeside(points: number): number {
  const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  queryClient.setQueryData(standingsKeys.all, {
    ranking: [{ memberId: MEMBER.id, pseudo: MEMBER.pseudo, rank: 1, points }],
  });
  const view = render(
    <QueryClientProvider client={queryClient}>
      <OwnPoster member={MEMBER} phase="running" />
    </QueryClientProvider>,
  );
  const size = measureClassLength(screen.getByRole('heading', { level: 1 }), 'text', PHONE);
  view.unmount();
  return size;
}

// @FollowsBlueprint test-component-render
describe('OwnPoster', () => {
  it('writes a name smaller beside a score of five digits', () => {
    expect(measureNameBeside(12_345)).toBeLessThan(measureNameBeside(9_999));
  });
});
