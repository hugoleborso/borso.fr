// @vitest-environment jsdom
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
import { ContactDetailsCard } from './ContactDetailsCard';
import { FailureNotice } from './FailureNotice';

const SAVED_PHONE = '+33600000000';
const TYPED_PHONE = '+33611111111';
const MEMBER = {
  memberId: 'aaaaaaaa-1111-4111-8111-111111111111',
  firstName: 'Ada',
  phone: SAVED_PHONE,
  email: 'ada@example.com',
  calendarFeeds: [],
};

// @FollowsBlueprint test-component-render
describe('ContactDetailsCard', () => {
  let stub: FetchStub | null = null;

  afterEach(() => {
    cleanup();
    stub?.restore();
  });

  function renderCard(answer: (request: Request) => Response): void {
    stub = stubFetch((request) => Promise.resolve(answer(request)));
    render(
      <QueryClientProvider client={createIsolatedQueryClient()}>
        <FailureNotice />
        <ContactDetailsCard />
      </QueryClientProvider>,
    );
  }

  it('says that a refused save was not saved, and keeps the number typed', async () => {
    renderCard((request) =>
      request.method === 'PUT' ? jsonResponse({ error: 'invalid' }, 422) : jsonResponse(MEMBER),
    );
    const phone = await screen.findByDisplayValue(SAVED_PHONE);
    fireEvent.change(phone, { target: { value: TYPED_PHONE } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect((await screen.findByRole('alert')).textContent).toBe(
      'The change could not be saved. Try again.',
    );
    expect(screen.getByDisplayValue(TYPED_PHONE)).toBeTruthy();
    expect(screen.queryByText('Contact details saved.')).toBeNull();
  });

  it('offers no empty field to fill in when the details could not be read', async () => {
    renderCard(() => jsonResponse({ error: 'refused' }, 400));
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.queryByRole('textbox')).toBeNull();
  });
});
