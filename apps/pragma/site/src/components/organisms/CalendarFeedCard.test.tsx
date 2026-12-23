// @vitest-environment jsdom
import { FailureNotice } from './FailureNotice';
import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import '../../i18n/i18n.setup';
import {
  createIsolatedQueryClient,
  type FetchStub,
  jsonResponse,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
import { CalendarFeedCard } from './CalendarFeedCard';

const ADDRESS = 'https://calendar.example/basic.ics';

// @FollowsBlueprint test-component-render
describe('CalendarFeedCard', () => {
  let stub: FetchStub | null = null;

  afterEach(() => {
    cleanup();
    stub?.restore();
  });

  it.each([
    [
      'needs the network when the request is cut',
      () => Promise.reject(new TypeError('Failed to fetch')),
      'This needs the network.',
    ],
    [
      'cannot be read when the server refuses it',
      () => Promise.resolve(jsonResponse({ error: 'invalid-feed-address' }, 400)),
      'This address cannot be read.',
    ],
  ])('says that an address %s, and keeps it', async (_case, answerPost, message) => {
    stub = stubFetch((request) =>
      request.method === 'POST' ? answerPost() : Promise.resolve(jsonResponse({}, 404)),
    );
    render(
      <QueryClientProvider client={createIsolatedQueryClient()}>
        <FailureNotice />
        <CalendarFeedCard />
      </QueryClientProvider>,
    );
    const field = await screen.findByPlaceholderText(/calendar\.google\.com/);
    fireEvent.change(field, { target: { value: ADDRESS } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect((await screen.findByRole('alert')).textContent).toContain(message);
    expect(field).toHaveProperty('value', ADDRESS);
  });
});
