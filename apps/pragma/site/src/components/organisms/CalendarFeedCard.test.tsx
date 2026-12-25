// @vitest-environment jsdom
import { FailureNotice } from './FailureNotice';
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
import { BandProvider } from '../../lib/band/band-provider.test-utils';

const MEMBER = { memberId: 'member-1', firstName: 'Ada', calendarFeeds: [] };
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
      'Unreadable address.',
    ],
  ])('says that an address %s, and keeps it', async (_case, answerPost, message) => {
    stub = stubFetch((request) =>
      request.method === 'POST' ? answerPost() : Promise.resolve(jsonResponse(MEMBER)),
    );
    render(
      <BandProvider client={createIsolatedQueryClient()}>
        <FailureNotice />
        <CalendarFeedCard />
      </BandProvider>,
    );
    const field = await screen.findByLabelText('Secret iCal address');
    fireEvent.change(field, { target: { value: ADDRESS } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect((await screen.findByRole('alert')).textContent).toContain(message);
    expect(field).toHaveProperty('value', ADDRESS);
  });
});
