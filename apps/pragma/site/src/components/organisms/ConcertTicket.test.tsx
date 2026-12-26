// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n.setup';

const API_ON_ANOTHER_HOST = 'https://api.example.test';
const POSTER_URL = '/api/concert-registrations/concerts/gig/poster?file=1.png';

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

describe('the concert ticket', () => {
  it('loads the poster from the host of the API, beside the date on a sideways phone', async () => {
    vi.stubEnv('VITE_API_BASE', API_ON_ANOTHER_HOST);
    vi.resetModules();
    const { ConcertTicket } = await import('./ConcertTicket');
    render(
      <ConcertTicket
        concert={{
          sessionId: 'gig',
          date: '2027-03-20T19:30:00.000Z',
          venue: 'La Cave',
          message: null,
          posterUrl: POSTER_URL,
          prize: null,
        }}
        actions={null}
      />,
    );
    expect(screen.getByRole('img', { name: /La Cave/ }).getAttribute('src')).toBe(
      `${API_ON_ANOTHER_HOST}${POSTER_URL}`,
    );
    const poster = screen.getByRole('img', { name: /La Cave/ });
    expect(poster.classList.contains('p-4')).toBe(false);
    fireEvent.load(poster);
    expect(poster.classList.contains('p-4')).toBe(false);
    fireEvent.error(poster);
    expect(poster.classList.contains('p-4')).toBe(true);
    expect(screen.getByRole('article').className).toContain(
      'phone-landscape:ticket-stacked:grid-cols-[auto_15rem]',
    );
  });
});
