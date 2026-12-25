// @vitest-environment jsdom
import { FailureNotice } from './FailureNotice';
import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import '../../i18n/i18n.setup';
import {
  createIsolatedQueryClient,
  type FetchStub,
  jsonResponse,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
import { PasswordChangeAction } from './PasswordChangeAction';

const CURRENT = 'the current password';
const NEXT = 'the next password';

// @FollowsBlueprint test-component-render
describe('PasswordChangeAction', () => {
  let stub: FetchStub | null = null;

  afterEach(() => {
    cleanup();
    stub?.restore();
  });

  function changePassword(answer: () => Promise<Response>): void {
    stub = stubFetch(answer);
    render(
      <QueryClientProvider client={createIsolatedQueryClient()}>
        <FailureNotice />
        <PasswordChangeAction />
      </QueryClientProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Change the password' }));
    const sheet = screen.getByRole('dialog', { name: 'Change the password' });
    fireEvent.change(screen.getByLabelText('Current password'), { target: { value: CURRENT } });
    fireEvent.change(screen.getByLabelText('New password'), { target: { value: NEXT } });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Change the password' }));
  }

  it('says that it needs the network when the request is cut, and keeps what was typed', async () => {
    changePassword(() => Promise.reject(new TypeError('Failed to fetch')));

    expect((await screen.findByRole('alert')).textContent).toBe(
      'This needs the network. Check the connection, then try again.',
    );
    expect(screen.getByLabelText('Current password')).toHaveProperty('value', CURRENT);
    expect(screen.getByLabelText('New password')).toHaveProperty('value', NEXT);
  });

  it('keeps the own message of a refusal', async () => {
    changePassword(() => Promise.resolve(jsonResponse({ error: 'rate-limited' }, 429)));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).not.toContain('network');
    expect(alert.textContent).toContain('attempts');
  });

  it('leaves any other refusal to the notice, and keeps what was typed', async () => {
    changePassword(() => Promise.resolve(jsonResponse({ error: 'invalid' }, 422)));
    expect((await screen.findByRole('alert')).textContent).toBe(
      'The change could not be saved. Try again.',
    );
    expect(screen.getByLabelText('New password')).toHaveProperty('value', NEXT);
  });

  it('empties the fields once the password changed', async () => {
    changePassword(() => Promise.resolve(jsonResponse({ ok: true })));
    await screen.findByRole('status');
    await waitFor(() => {
      expect(screen.getByLabelText('New password')).toHaveProperty('value', '');
    });
  });
});
