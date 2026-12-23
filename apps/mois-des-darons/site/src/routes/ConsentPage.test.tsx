import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '../i18n/i18n.setup';
import { leavePageFor } from '../lib/page-location.adapter';
import { ConsentPage } from './ConsentPage';

vi.mock('../lib/page-location.adapter', () => ({ leavePageFor: vi.fn() }));

const MEMBER = { id: 'm1', pseudo: 'Pantoufle', goalPoints: 1, isAdmin: false, photoVersion: null };
const SIGNED = 'client_id=c1&redirect_uri=https%3A%2F%2Fclaude.ai%2Fback&exp=4102444800&sig=s%2B1';
const RETURN_ADDRESS = 'https://claude.ai/back?code=c0de';

function renderConsent(query: string, answerStatus = 200) {
  const send = vi.fn<typeof fetch>((_input, init) => {
    if (init?.method !== 'POST')
      return Promise.resolve(Response.json({ clientName: 'Claude', pseudo: 'Pantoufle' }));
    const isAccepted = answerStatus === 200;
    return Promise.resolve(
      Response.json(
        isAccepted ? { redirectTo: RETURN_ADDRESS } : { error: 'authorization-request-invalid' },
        { status: answerStatus },
      ),
    );
  });
  vi.stubGlobal('fetch', send);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ConsentPage member={MEMBER} query={query} />
    </QueryClientProvider>,
  );
  return send;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.mocked(leavePageFor).mockReset();
});

// @FollowsBlueprint test-component-render
describe('ConsentPage', () => {
  it.each([
    ['Autoriser', 'allow'],
    ['Refuser', 'deny'],
  ])('sends %s with the query as it was signed, then goes back', async (label, decision) => {
    const send = renderConsent(`?${SIGNED}`);
    expect(await screen.findByText('Claude')).toBeTruthy();
    expect(screen.getByText('claude.ai')).toBeTruthy();
    expect(screen.getByText('Pantoufle')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: label }));
    await vi.waitFor(() => {
      expect(vi.mocked(leavePageFor).mock.calls[0]?.[0]).toBe(RETURN_ADDRESS);
    });
    expect(send.mock.calls.at(-1)?.[1]?.body).toBe(
      JSON.stringify({ decision, oauthQuery: SIGNED }),
    );
    expect(screen.getByRole('button', { name: label }).hasAttribute('disabled')).toBe(true);
  });

  it('sends the member back to Claude when the request has expired, asking nothing', async () => {
    const send = renderConsent('?client_id=c1&exp=1&sig=s1');
    expect(await screen.findByText('Recommence depuis Claude')).toBeTruthy();
    expect(send).not.toHaveBeenCalled();
  });

  it('does the same when the server no longer accepts the request', async () => {
    renderConsent(`?${SIGNED}`, 400);
    await userEvent.click(await screen.findByRole('button', { name: 'Autoriser' }));
    expect(await screen.findByText('Demande expirée')).toBeTruthy();
    expect(leavePageFor).not.toHaveBeenCalled();
  });
});
