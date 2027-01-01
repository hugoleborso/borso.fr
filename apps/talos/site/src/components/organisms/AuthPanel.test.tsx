// @vitest-environment jsdom
import { QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n.setup';
import {
  createIsolatedQueryClient,
  type FetchStub,
  holdAnswer,
  jsonResponse,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
import { sessionKeys } from '../../lib/queries/session.queries';
import { AuthPanel } from './AuthPanel';

const passkeyAdapter = vi.hoisted(() => ({
  isPasskeySupported: () => true,
  startPasskeyRegistration: vi.fn(async () => await Promise.resolve({ id: 'attestation' })),
  startPasskeyLogin: async () => await Promise.resolve({ id: 'assertion' }),
}));

vi.mock('../../lib/passkey.adapter', () => passkeyAdapter);

const REGISTRATION_OPTIONS_PATH = '/api/auth/registration/options';
const REGISTRATION_PATH = '/api/auth/registration/verification';
const LOGIN_PATH = '/api/auth/login/verification';

interface AuthApi {
  readonly registered: boolean;
  readonly refusedPath: string;
  readonly status: number;
}

function serveAuth({ registered, refusedPath, status }: AuthApi): FetchStub {
  return stubFetch(async (request) => {
    const path = new URL(request.url).pathname;
    if (path === '/api/session') return jsonResponse({ signedIn: false, registered });
    if (path === refusedPath) return jsonResponse({ error: 'refus' }, status);
    return await Promise.resolve(jsonResponse({ challenge: 'challenge' }));
  });
}

function renderPanel(client = createIsolatedQueryClient()): void {
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <AuthPanel />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

async function submitStartCode(): Promise<void> {
  fireEvent.change(await screen.findByLabelText('Code de démarrage'), {
    target: { value: 'un-code' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Créer la passkey' }));
}

// @FollowsBlueprint test-component-render
describe('the sign-in panel', () => {
  let fetchStub: FetchStub | null = null;

  afterEach(() => {
    cleanup();
    fetchStub?.restore();
  });

  it('says nothing but its title and what to do', async () => {
    fetchStub = serveAuth({ registered: true, refusedPath: '', status: 401 });
    renderPanel();
    await screen.findByRole('button');
    expect(document.querySelectorAll('p')).toHaveLength(0);
  });

  it('says the code is wrong when the start code is refused', async () => {
    fetchStub = serveAuth({
      registered: false,
      refusedPath: REGISTRATION_OPTIONS_PATH,
      status: 401,
    });
    renderPanel();
    await submitStartCode();
    expect(await screen.findByText('Code incorrect')).toBeTruthy();
    expect(screen.queryByText('Passkey refusée')).toBeNull();
  });

  it('says the passkey is refused when the new passkey is', async () => {
    fetchStub = serveAuth({ registered: false, refusedPath: REGISTRATION_PATH, status: 401 });
    renderPanel();
    await submitStartCode();
    expect(await screen.findByText('Passkey refusée')).toBeTruthy();
    expect(screen.queryByText('Code incorrect')).toBeNull();
  });

  it('does not blame the code when a passkey was created meanwhile', async () => {
    fetchStub = serveAuth({ registered: false, refusedPath: REGISTRATION_PATH, status: 403 });
    renderPanel();
    await submitStartCode();
    expect(await screen.findByText('Connexion impossible')).toBeTruthy();
  });

  it('says the passkey is cancelled when the owner dismisses its prompt', async () => {
    passkeyAdapter.startPasskeyRegistration.mockRejectedValueOnce(
      Object.assign(new Error('dismissed'), { name: 'NotAllowedError' }),
    );
    fetchStub = serveAuth({ registered: false, refusedPath: REGISTRATION_PATH, status: 500 });
    renderPanel();
    await submitStartCode();
    expect(await screen.findByText('Passkey annulée')).toBeTruthy();
  });

  it('does not call a dropped connection a cancelled passkey', async () => {
    fetchStub = stubFetch(async (request) => {
      if (new URL(request.url).pathname !== '/api/session') throw new TypeError('Failed to fetch');
      return await Promise.resolve(jsonResponse({ signedIn: false, registered: false }));
    });
    renderPanel();
    await submitStartCode();
    expect(await screen.findByText('Connexion impossible')).toBeTruthy();
  });

  it.each([
    { registered: false, button: 'Créer la passkey' },
    { registered: true, button: 'Se connecter avec une passkey' },
  ])('takes the failure away when « $button » is pressed again', async ({ registered, button }) => {
    const held = holdAnswer<Response>();
    const answers = [async () => await Promise.reject(new TypeError('Failed to fetch'))];
    fetchStub = stubFetch(async (request) => {
      if (new URL(request.url).pathname !== '/api/session')
        return await (answers.shift()?.() ?? held.promise);
      return jsonResponse({ signedIn: false, registered });
    });
    renderPanel();
    if (registered) fireEvent.click(await screen.findByRole('button', { name: button }));
    else await submitStartCode();
    expect(await screen.findByText('Connexion impossible')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: button }));
    await waitFor(() => {
      expect(screen.queryByText('Connexion impossible')).toBeNull();
    });
    held.resolve(jsonResponse({ error: 'refus' }, 401));
    expect(await screen.findByText(registered ? 'Passkey refusée' : 'Code incorrect')).toBeTruthy();
  });

  it('keeps the sign-in button when a later read of the session fails', async () => {
    const answers = [jsonResponse({ signedIn: false, registered: true })];
    fetchStub = stubFetch(async () => await Promise.resolve(answers.shift() ?? Response.error()));
    const client = createIsolatedQueryClient();
    renderPanel(client);
    const label = { name: 'Se connecter avec une passkey' };
    await screen.findByRole('button', label);
    await act(async () => await client.refetchQueries());
    await waitFor(() => {
      expect(client.getQueryState(sessionKeys.current())?.status).toBe('error');
    });
    expect(screen.getByRole('button', label)).toBeTruthy();
  });

  it('offers to read the session again when its first read failed', async () => {
    let isServerDown = true;
    fetchStub = stubFetch(
      async () =>
        await Promise.resolve(
          isServerDown ? Response.error() : jsonResponse({ signedIn: false, registered: true }),
        ),
    );
    renderPanel();
    const retry = await screen.findByRole('button', { name: 'Réessayer' });
    isServerDown = false;
    fireEvent.click(retry);
    expect(
      await screen.findByRole('button', { name: 'Se connecter avec une passkey' }),
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Réessayer' })).toBeNull();
  });

  it('says the passkey is refused when signing in with it is', async () => {
    fetchStub = serveAuth({ registered: true, refusedPath: LOGIN_PATH, status: 401 });
    renderPanel();
    fireEvent.click(await screen.findByRole('button', { name: 'Se connecter avec une passkey' }));
    expect(await screen.findByText('Passkey refusée')).toBeTruthy();
  });
});
