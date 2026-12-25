// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { i18next } from '../../i18n/i18n';
import type { RaceEditionDto } from '../../lib/race.types';
import { CourseMap } from './CourseMap';

const EDITION: RaceEditionDto = {
  slug: 'lepin-2027',
  displayName: 'Last Loop Lépin 2027',
  startsAt: '2027-05-12T04:00:00.000Z',
  endsAt: '2027-05-12T20:00:00.000Z',
  sunriseAt: '2027-05-12T04:10:00.000Z',
  sunsetAt: '2027-05-12T19:00:00.000Z',
  intervalMinutes: 60,
  status: 'setup',
  gpx: {
    distanceMeters: 5_800,
    elevationGainMeters: 250,
    trackJson: {
      points: [
        { lat: 45.55, lng: 5.78 },
        { lat: 45.56, lng: 5.79 },
      ],
    },
    startLatLng: { lat: 45.55, lng: 5.78 },
  },
};

// @FollowsBlueprint test-component-render
describe('CourseMap', () => {
  beforeAll(async () => {
    await i18next.changeLanguage('fr');
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe = vi.fn();
        unobserve = vi.fn();
        disconnect = vi.fn();
      },
    );
  });

  afterEach(cleanup);

  it('folds the credit of the map to its button, and opens it on a tap', async () => {
    render(
      <CourseMap edition={EDITION} ranked={[]} now={new Date(EDITION.startsAt)} stations={[]} />,
    );
    const credit = screen.getByRole('button', { name: 'Crédits de la carte' });
    const frame = credit.closest('[data-credit]');
    expect(frame?.querySelector('.leaflet-control-attribution')?.textContent).toContain('IGN');
    expect(frame?.getAttribute('data-credit')).toBe('folded');
    expect(credit.getAttribute('aria-expanded')).toBe('false');
    expect(credit.className).toContain('h-11 w-11');
    await userEvent.click(credit);
    expect(frame?.getAttribute('data-credit')).toBe('shown');
    expect(credit.getAttribute('aria-expanded')).toBe('true');
  });
});
