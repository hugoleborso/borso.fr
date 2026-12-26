import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n.setup';
import { measureClassLength } from '../../styles/css-length.test-utils';
import { CountdownPanel } from './CountdownPanel';

const COMPUTER = { width: 1_280, height: 720 };
const TALL_COMPUTER = { width: 1_440, height: 900 };
const EIGHT_MEMBERS_AND_THE_BAR = 389;
const FULL_POSTER = 432;

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.reject(new TypeError('offline'))),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function renderPoster(): Element {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <CountdownPanel
        member={{
          id: 'm1',
          pseudo: 'Tondeuse',
          goalPoints: 350,
          isAdmin: false,
          photoVersion: null,
        }}
        competition={{
          phase: 'before',
          now: '2026-12-24T11:00:00.000Z',
          startsAt: '2026-12-31T23:00:00.000Z',
          endsAt: '2027-01-31T23:00:00.000Z',
        }}
        waiting={[]}
        onOpenTasks={vi.fn()}
      />
    </QueryClientProvider>,
  );
  const poster = screen.getByRole('heading', { level: 1 }).closest('.relative.flex-auto');
  if (poster === null) throw new Error('the countdown has no poster');
  return poster;
}

// @FollowsBlueprint test-component-render
describe('CountdownPanel', () => {
  it('leaves the goals of eight members whole on a small computer', () => {
    const poster = measureClassLength(renderPoster(), 'lg:min-h', COMPUTER);
    expect(poster + EIGHT_MEMBERS_AND_THE_BAR).toBeLessThanOrEqual(COMPUTER.height);
  });

  it('keeps its full poster on a taller computer', () => {
    expect(measureClassLength(renderPoster(), 'lg:min-h', TALL_COMPUTER)).toBe(FULL_POSTER);
  });
});
