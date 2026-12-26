// @vitest-environment jsdom
import { QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import i18next from 'i18next';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import './i18n/i18n.setup';
import { App } from './App';
import {
  createIsolatedQueryClient,
  jsonResponse,
  stubFetch,
} from './lib/queries/queries.test-utils';
import { authKeys } from './lib/queries/auth.queries';
import { rememberSessionMarker } from './lib/session-marker.adapter';

// @FollowsBlueprint test-component-render
describe('the application shell', () => {
  let fetchStub: ReturnType<typeof stubFetch> | null = null;

  beforeEach(() => {
    localStorage.clear();
    globalThis.history.replaceState({}, '', '/vote');
  });

  afterEach(() => {
    cleanup();
    fetchStub?.restore();
    fetchStub = null;
    globalThis.history.replaceState({}, '', '/');
  });

  it('opens the vote page for a visitor with no session, without asking them to sign in', async () => {
    fetchStub = stubFetch(() => Promise.resolve(jsonResponse({ sessionId: null })));
    render(
      <QueryClientProvider client={createIsolatedQueryClient()}>
        <App />
      </QueryClientProvider>,
    );
    await waitFor(() => {
      expect(screen.getByText(/No vote is running right now/)).toBeTruthy();
    });
    expect(screen.queryByLabelText(/password/i)).toBe(null);
    expect(fetchStub.calls.every((call) => !call.url.includes('/api/instruments'))).toBe(true);
  });

  it('reads the concert ahead for a signed-in member, on a screen that shows none of it', async () => {
    rememberSessionMarker();
    const queryClient = createIsolatedQueryClient();
    queryClient.setQueryData(authKeys.session(), { authenticated: true });
    const stub = stubFetch(() => Promise.resolve(jsonResponse({ sessionId: null })));
    fetchStub = stub;
    render(
      <QueryClientProvider client={queryClient}>
        <App />
      </QueryClientProvider>,
    );
    await waitFor(() => {
      const paths = stub.calls.map((call) => new URL(call.url).pathname);
      expect(paths).toContain('/api/transition-comments');
    });
  });

  it('leads a member at an unknown address home, never to a blank page', async () => {
    rememberSessionMarker();
    globalThis.history.replaceState({}, '', '/zzz-nowhere');
    const queryClient = createIsolatedQueryClient();
    queryClient.setQueryData(authKeys.session(), { authenticated: true });
    fetchStub = stubFetch(() => Promise.resolve(jsonResponse({ sessionId: null })));
    render(
      <QueryClientProvider client={queryClient}>
        <App />
      </QueryClientProvider>,
    );
    await waitFor(() => {
      expect(globalThis.location.pathname).toBe('/app');
    });
  });

  it('asks a visitor at an unknown address to sign in, never a blank page', async () => {
    globalThis.history.replaceState({}, '', '/zzz-nowhere');
    fetchStub = stubFetch(() => Promise.resolve(jsonResponse({})));
    render(
      <QueryClientProvider client={createIsolatedQueryClient()}>
        <App />
      </QueryClientProvider>,
    );
    expect(await screen.findByLabelText('Password')).toBeTruthy();
    expect(globalThis.location.pathname).toBe('/login');
  });

  it('opens the concert sign-up page at the root for a signed-in member too, without checking the session', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: false, media: query }));
    rememberSessionMarker();
    globalThis.history.replaceState({}, '', '/');
    fetchStub = stubFetch(() =>
      Promise.resolve(
        jsonResponse({
          concerts: [
            {
              sessionId: 'aaaaaaaa-1111-4111-8111-111111111111',
              date: '2026-11-28T20:30:00.000Z',
              venue: 'Le Pop-Up du Label',
              message: null,
              posterUrl: null,
              prize: null,
            },
          ],
        }),
      ),
    );
    render(
      <QueryClientProvider client={createIsolatedQueryClient()}>
        <App />
      </QueryClientProvider>,
    );
    expect(await screen.findByRole('link', { name: 'Le Pop-Up du Label' })).toBeTruthy();
    vi.unstubAllGlobals();
    expect(fetchStub.calls.every((call) => !call.url.includes('/api/instruments'))).toBe(true);
  });

  it('names the screen-reader close button of a sheet in the language the visitor picked', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: false, media: query }));
    const original = i18next.language;
    await i18next.changeLanguage('fr');
    globalThis.history.replaceState({}, '', '/');
    fetchStub = stubFetch(() =>
      Promise.resolve(
        jsonResponse({
          concerts: [
            {
              sessionId: 'aaaaaaaa-1111-4111-8111-111111111111',
              date: '2026-11-28T20:30:00.000Z',
              venue: 'Le Pop-Up du Label',
              message: null,
              posterUrl: null,
              prize: null,
            },
          ],
        }),
      ),
    );
    render(
      <QueryClientProvider client={createIsolatedQueryClient()}>
        <App />
      </QueryClientProvider>,
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Je serai là !' }));
    const dismissNames = (await screen.findAllByRole('button'))
      .map((button) => button.getAttribute('aria-label'))
      .filter((label) => label !== null);
    await i18next.changeLanguage(original);
    vi.unstubAllGlobals();
    expect(dismissNames).not.toContain('Dismiss');
    expect(dismissNames.length).toBeGreaterThan(0);
  });

  it.each([
    [
      '/recover',
      {
        'recover-username': 'ada',
        'recover-shared-password': 'the shared password',
        'recover-new-password': 'a long enough password',
      },
    ],
    ['/login', { 'login-username': 'ada', 'login-password': 'a long enough password' }],
  ])(
    'says that the form at %s needs the network when its request is cut, and keeps what was typed',
    async (address, typed) => {
      globalThis.history.replaceState({}, '', address);
      fetchStub = stubFetch(() => Promise.reject(new TypeError('Failed to fetch')));
      const { container } = render(
        <QueryClientProvider client={createIsolatedQueryClient()}>
          <App />
        </QueryClientProvider>,
      );
      await waitFor(() => expect(container.querySelector('form')).not.toBeNull());
      const fields = Object.entries(typed).map(([id, value]) => {
        const field = container.querySelector(`#${id}`);
        if (field === null) throw new Error(`the field ${id} is missing`);
        fireEvent.change(field, { target: { value } });
        return { field, value };
      });
      const submit = container.querySelector('button[type="submit"]');
      if (submit === null) throw new Error('the submit button is missing');
      await waitFor(() => expect(submit).toHaveProperty('disabled', false));
      fireEvent.click(submit);
      expect((await screen.findByRole('alert')).textContent).toBe(i18next.t('common.needsNetwork'));
      for (const { field, value } of fields) expect(field).toHaveProperty('value', value);
    },
  );

  it('says that answering an assistant needs the network when the request is cut', async () => {
    rememberSessionMarker();
    globalThis.history.replaceState({}, '', '/oauth/consent?client_id=assistant');
    fetchStub = stubFetch((request) =>
      request.method === 'POST'
        ? Promise.reject(new TypeError('Failed to fetch'))
        : Promise.resolve(jsonResponse({ clientName: 'Claude', memberFirstName: 'Ada' })),
    );
    render(
      <QueryClientProvider client={createIsolatedQueryClient()}>
        <App />
      </QueryClientProvider>,
    );
    fireEvent.click(await screen.findByRole('button', { name: i18next.t('consent.allow') }));
    expect((await screen.findByRole('alert')).textContent).toBe(i18next.t('common.needsNetwork'));
  });

  it('keeps the question an assistant asks in place when the page draws again', async () => {
    rememberSessionMarker();
    globalThis.history.replaceState({}, '', '/oauth/consent?client_id=assistant');
    fetchStub = stubFetch(() =>
      Promise.resolve(jsonResponse({ clientName: 'Claude', memberFirstName: 'Ada' })),
    );
    render(
      <QueryClientProvider client={createIsolatedQueryClient()}>
        <App />
      </QueryClientProvider>,
    );
    const allow = await screen.findByRole('button', { name: i18next.t('consent.allow') });
    const original = i18next.language;
    await act(() => i18next.changeLanguage('fr'));
    const redrawn = screen.getByRole('button', { name: i18next.t('consent.allow') });
    await act(() => i18next.changeLanguage(original));
    expect(redrawn).toBe(allow);
  });
});
