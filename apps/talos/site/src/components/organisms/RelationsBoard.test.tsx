// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import '../../i18n/i18n.setup';
import {
  createIsolatedQueryClient,
  type FetchStub,
  jsonResponse,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
import { RelationsBoard } from './RelationsBoard';

const BIRTHDAYS = {
  generatedAt: '2026-11-11',
  birthdays: [
    {
      page: 'second-brain/personnes/agathe',
      title: 'Agathe',
      date: '2026-11-12',
      daysUntil: 1,
      age: 30,
    },
  ],
};

function renderBoard(): void {
  render(
    <QueryClientProvider client={createIsolatedQueryClient()}>
      <MemoryRouter>
        <RelationsBoard />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

// @FollowsBlueprint test-component-render
describe('the relations screen', () => {
  let fetchStub: FetchStub | null = null;

  afterEach(() => {
    cleanup();
    fetchStub?.restore();
  });

  it('lists the coming birthdays with the age and the day, and nothing else', async () => {
    fetchStub = stubFetch(async (request) => {
      expect(new URL(request.url).pathname).toBe('/api/birthdays');
      return await Promise.resolve(jsonResponse(BIRTHDAYS));
    });
    renderBoard();
    const row = (await screen.findByText('Agathe')).closest('li');
    expect(row?.textContent).toContain('30 ans');
    expect(row?.textContent).toContain('Demain');
    expect(screen.getAllByRole('heading').map((heading) => heading.textContent)).toStrictEqual([
      'Relations',
      'Anniversaires',
    ]);
  });

  it('says there is nothing when no birthday is coming', async () => {
    fetchStub = stubFetch(
      async () => await Promise.resolve(jsonResponse({ generatedAt: null, birthdays: [] })),
    );
    renderBoard();
    expect(await screen.findByText('Rien')).toBeDefined();
  });
});
