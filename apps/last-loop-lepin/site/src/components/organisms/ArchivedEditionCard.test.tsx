// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import english from '../../i18n/en.json';
import '../../i18n/i18n';
import type { RaceEditionDto } from '../../lib/race.types';

const refetch = vi.fn();
const useArchivedEditionPodium = vi.fn();
vi.mock('../../lib/queries/standings', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useArchivedEditionPodium,
}));

const READ = {
  data: { podium: [], loopCount: 5, starterCount: 4, standingCount: 1 },
  errorUpdateCount: 0,
  isFetching: false,
  refetch,
};
const UNREAD = { ...READ, data: undefined, errorUpdateCount: 2 };

const { ArchivedEditionCard } = await import('./ArchivedEditionCard');

const FINISHED_EDITION: RaceEditionDto = {
  slug: 'lepin-2026',
  displayName: 'Last Loop Lépin 2026',
  startsAt: '2026-06-13T04:00:00.000Z',
  endsAt: '2026-06-13T20:00:00.000Z',
  sunriseAt: '2026-06-13T03:45:00.000Z',
  sunsetAt: '2026-06-13T19:45:00.000Z',
  intervalMinutes: 60,
  status: 'finished',
  gpx: {
    distanceMeters: 5_800,
    elevationGainMeters: 250,
    trackJson: { points: [] },
    startLatLng: { lat: 45.55, lng: 5.78 },
  },
};

// @FollowsBlueprint test-component-render
describe('ArchivedEditionCard', () => {
  afterEach(() => {
    cleanup();
  });

  it('links a finished edition to its race replay', () => {
    useArchivedEditionPodium.mockReturnValue(READ);
    render(<ArchivedEditionCard edition={FINISHED_EDITION} locale="en" />);

    const replayLink = screen.getByRole('link', { name: /replay the race/i });

    expect(replayLink.getAttribute('href')).toBe('/archives/lepin-2026');
  });
  it('offers to read again a podium whose first reading failed', () => {
    useArchivedEditionPodium.mockReturnValue(UNREAD);
    render(<ArchivedEditionCard edition={FINISHED_EDITION} locale="en" />);
    expect(screen.getByRole('alert').textContent).toBe(english.archives['standings-unavailable']);
    fireEvent.click(screen.getByRole('button', { name: english.common.action.retry }));
    expect(refetch).toHaveBeenCalledOnce();
  });
});
