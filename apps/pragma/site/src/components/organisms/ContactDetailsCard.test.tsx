// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n.setup';
import {
  createIsolatedQueryClient,
  deferred,
  type FetchStub,
  jsonResponse,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
import { forgetSessionMember, rememberSessionMember } from '../../lib/session-marker.adapter';
import { ContactDetailsCard } from './ContactDetailsCard';
import { FailureNotice } from './FailureNotice';
import { BandProvider } from '../../lib/band/band-provider.test-utils';

const SAVED_PHONE = '+33600000000';
const TYPED_PHONE = '+33611111111';
const MEMBER = {
  memberId: 'aaaaaaaa-1111-4111-8111-111111111111',
  firstName: 'Ada',
  phone: SAVED_PHONE,
  email: 'ada@example.com',
  calendarFeeds: [],
};

function showCard(): void {
  render(
    <BandProvider isSendingChanges memberId={MEMBER.memberId} client={createIsolatedQueryClient()}>
      <FailureNotice />
      <ContactDetailsCard />
    </BandProvider>,
  );
}

// @FollowsBlueprint test-component-render
describe('ContactDetailsCard', () => {
  let stub: FetchStub | null = null;

  afterEach(() => {
    cleanup();
    stub?.restore();
  });

  function renderCard(answer: (request: Request) => Response): void {
    stub = stubFetch((request) => Promise.resolve(answer(request)));
    showCard();
  }

  it('says that a refused save was not saved, and keeps the number typed', async () => {
    renderCard((request) =>
      request.method === 'PUT' ? jsonResponse({ error: 'invalid' }, 422) : jsonResponse(MEMBER),
    );
    const phone = await screen.findByDisplayValue(SAVED_PHONE);
    fireEvent.change(phone, { target: { value: TYPED_PHONE } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect((await screen.findByRole('alert')).textContent).toBe(
      'The server refused a change. Account · Ada',
    );
    expect(screen.getByDisplayValue(TYPED_PHONE)).toBeTruthy();
    expect(screen.queryByText('Contact details saved.')).toBeNull();
  });

  it('says that details saved as they are were saved', async () => {
    renderCard(() => jsonResponse(MEMBER));
    await screen.findByDisplayValue(SAVED_PHONE);
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Contact details saved.')).toBeTruthy();
  });

  it('offers no empty field to fill in when the details could not be read', async () => {
    renderCard(() => jsonResponse({ error: 'refused' }, 400));
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.queryByRole('textbox')).toBeNull();
  });

  it('says the details are kept on the phone while the server is late, and saved once it answered', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    rememberSessionMember(MEMBER.memberId);
    try {
      const answer = deferred<Response>();
      stub = stubFetch((request) =>
        request.method === 'PUT' ? answer.promise : Promise.resolve(jsonResponse(MEMBER)),
      );
      showCard();
      const phone = await screen.findByDisplayValue(SAVED_PHONE);
      fireEvent.change(phone, { target: { value: TYPED_PHONE } });
      fireEvent.click(screen.getByRole('button', { name: 'Save' }));
      await act(() => vi.advanceTimersByTimeAsync(3_000));
      expect(screen.getByText('Kept on this phone, not sent yet')).toBeTruthy();
      expect(screen.queryByText('Contact details saved.')).toBeNull();
      answer.resolve(jsonResponse({ ...MEMBER, phone: TYPED_PHONE }));
      await act(() => vi.advanceTimersByTimeAsync(100));
      expect(screen.getByText('Contact details saved.')).toBeTruthy();
    } finally {
      forgetSessionMember();
      vi.useRealTimers();
    }
  });
});
