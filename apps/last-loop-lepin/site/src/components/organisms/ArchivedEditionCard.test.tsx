// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n';
import type { RaceEditionDto } from '../../lib/race.types';

vi.mock('../../lib/queries/standings', () => ({
  useArchivedEditionPodium: () => ({
    data: { podium: [], loopCount: 5, starterCount: 4, standingCount: 1 },
    isError: false,
  }),
}));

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
    render(<ArchivedEditionCard edition={FINISHED_EDITION} locale="en" />);

    const replayLink = screen.getByRole('link', { name: /replay the race/i });

    expect(replayLink.getAttribute('href')).toBe('/archives/lepin-2026');
  });
});
