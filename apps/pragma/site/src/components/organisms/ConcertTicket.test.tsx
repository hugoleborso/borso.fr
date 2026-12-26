// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n.setup';

const API_ON_ANOTHER_HOST = 'https://api.example.test';
const POSTER_URL = '/api/concert-registrations/concerts/gig/poster?file=1.png';
const NEXT_POSTER_URL = '/api/concert-registrations/concerts/gig/poster?file=2.png';
const MARGIN_OF_A_FAILED_POSTER = 'p-4';
const WIDTH_OF_THE_FRAME = 'ticket-stacked:w-full';

async function renderTicket() {
  vi.stubEnv('VITE_API_BASE', API_ON_ANOTHER_HOST);
  vi.resetModules();
  const { ConcertTicket } = await import('./ConcertTicket');
  const concert = {
    sessionId: 'gig',
    date: '2027-03-20T19:30:00.000Z',
    venue: 'La Cave',
    message: null,
    prize: null,
  };
  const describeTicket = (posterUrl: string | null) => (
    <ConcertTicket concert={{ ...concert, posterUrl }} actions={null} />
  );
  const { rerender } = render(describeTicket(POSTER_URL));
  return { replacePoster: (posterUrl: string | null) => rerender(describeTicket(posterUrl)) };
}

const getPoster = () => screen.getByRole('img', { name: /La Cave/ });
const hasFrameWidth = () => getPoster().classList.contains(WIDTH_OF_THE_FRAME);
const hasMargin = () => getPoster().classList.contains(MARGIN_OF_A_FAILED_POSTER);

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

describe('the concert ticket', () => {
  it('loads the poster from the host of the API, as on a preview', async () => {
    await renderTicket();
    expect(getPoster().getAttribute('src')).toBe(`${API_ON_ANOTHER_HOST}${POSTER_URL}`);
  });

  it('puts the poster beside the date on a sideways phone', async () => {
    await renderTicket();
    expect(screen.getByRole('article').className).toContain(
      'phone-landscape:ticket-stacked:grid-cols-[auto_15rem]',
    );
  });

  it('gives a margin to a poster that failed, and to no poster still loading', async () => {
    const { replacePoster } = await renderTicket();
    expect(hasMargin()).toBe(false);
    fireEvent.load(getPoster());
    replacePoster(NEXT_POSTER_URL);
    expect(hasMargin()).toBe(false);
    fireEvent.error(getPoster());
    expect(hasMargin()).toBe(true);
    replacePoster(POSTER_URL);
    expect(hasMargin()).toBe(false);
  });
  it('keeps the width of the poster on screen while the next one loads', async () => {
    const { replacePoster } = await renderTicket();
    expect(hasFrameWidth()).toBe(true);
    fireEvent.load(getPoster());
    replacePoster(NEXT_POSTER_URL);
    expect(hasFrameWidth()).toBe(false);
  });

  it('gives the frame to a poster added after another was removed', async () => {
    const { replacePoster } = await renderTicket();
    fireEvent.load(getPoster());
    replacePoster(null);
    replacePoster(NEXT_POSTER_URL);
    expect(hasFrameWidth()).toBe(true);
  });

  it('gives the frame to a poster that replaces one that failed after another loaded', async () => {
    const { replacePoster } = await renderTicket();
    fireEvent.load(getPoster());
    replacePoster(NEXT_POSTER_URL);
    fireEvent.error(getPoster());
    replacePoster(POSTER_URL);
    expect(hasFrameWidth()).toBe(true);
  });
});
