// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import '@/i18n/i18n';
import { accountKeys } from '@/lib/queries/account.queries';
import { openScreen, useAppScreen } from '@/navigation/navigation.store';
import { replaceSyncStatus } from '@/review/sync.store';
import { TopBar } from './TopBar';

// @FollowsBlueprint test-hook-probe
function AppScreenProbe() {
  const screen = useAppScreen();
  return <output data-testid="screen">{screen.kind}</output>;
}

function renderWithSession(children: ReactNode, signedIn: boolean | null = null) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  if (signedIn !== null) queryClient.setQueryData(accountKeys.session(), { signedIn });
  render(<QueryClientProvider client={queryClient}>{children}</QueryClientProvider>);
  return queryClient;
}

function answerJson(status: number, body: unknown): Promise<Response> {
  return Promise.resolve(
    new Response(JSON.stringify(body), {
      status,
      headers: { 'content-type': 'application/json' },
    }),
  );
}

const scrollIntoView = vi.fn();

// @FollowsBlueprint test-jsdom-gap-stub
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.open = false;
  };
  HTMLElement.prototype.scrollIntoView = scrollIntoView;
});

afterEach(() => {
  vi.unstubAllGlobals();
  replaceSyncStatus('idle');
});

async function openSettings(section: 'Look' | 'Pieces' | 'General' = 'Look'): Promise<void> {
  await userEvent.click(screen.getByRole('button', { name: 'Settings' }));
  await userEvent.click(screen.getByRole('tab', { name: section }));
}

// @FollowsBlueprint test-component-render
describe('TopBar', () => {
  it('lets the user change the board style', async () => {
    renderWithSession(<TopBar />);
    await openSettings();
    const nord = screen.getByRole('radio', { name: 'Nord Blue' });
    await userEvent.click(nord);
    expect(nord).toHaveProperty('checked', true);
  });

  it('lets the user change the pieces, whatever the board', async () => {
    renderWithSession(<TopBar />);
    await openSettings('Pieces');
    await userEvent.click(screen.getByRole('radio', { name: 'Toy box' }));
    expect(screen.getByRole('radio', { name: 'Toy box' })).toHaveProperty('checked', true);
    expect(document.documentElement.style.getPropertyValue('--piece-wK')).toBe(
      "url('/pieces/toy/wK.svg')",
    );
  });

  it('opens on Braise and lets the user change the coach', async () => {
    renderWithSession(<TopBar />);
    await openSettings();
    expect(screen.getByRole('radio', { name: 'Braise' })).toHaveProperty('checked', true);
    await userEvent.click(screen.getByRole('radio', { name: 'Bagarre' }));
    expect(screen.getByRole('radio', { name: 'Bagarre' })).toHaveProperty('checked', true);
  });

  it('offers no style, and every board, set of pieces and coach', async () => {
    renderWithSession(<TopBar />);
    await openSettings();
    const countOptions = (name: string) =>
      within(screen.getByRole('group', { name })).getAllByRole('radio').length;
    expect(screen.queryByRole('group', { name: 'Look' })).toBeNull();
    expect([countOptions('Board'), countOptions('Your coach')]).toEqual([6, 4]);
    expect(screen.getAllByRole('radio', { name: 'Campfire' })).toHaveLength(1);
    await userEvent.click(screen.getByRole('tab', { name: 'Pieces' }));
    const pieces = within(screen.getByRole('tabpanel', { name: 'Pieces' }));
    expect(pieces.getAllByRole('radio')).toHaveLength(6);
    expect(pieces.queryByText('Pieces')).toBeNull();
  });

  it('shows one section of the settings at a time, and signing in takes the place of the last one', async () => {
    renderWithSession(<TopBar />, false);
    await openSettings();
    expect(screen.queryByRole('tabpanel', { name: 'Pieces' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Credits' })).toBeNull();
    await userEvent.click(screen.getByRole('tab', { name: 'General' }));
    expect(screen.queryByRole('group', { name: 'Board' })).toBeNull();
    const settings = within(screen.getByRole('tabpanel', { name: 'General' }));
    settings.getByRole('button', { name: 'Interface language' });
    settings.getByRole('combobox', { name: 'Daily goal' });
    settings.getByRole('combobox', { name: 'Stockfish strength' });
    settings.getByRole('button', { name: 'Evaluation bar' });
    settings.getByRole('button', { name: 'Move sound' });
    settings.getByRole('button', { name: 'Credits' });
    await userEvent.click(settings.getByRole('button', { name: 'Sign in' }));
    settings.getByRole('heading', { name: 'Sign in to sync' });
    expect(settings.queryByRole('button', { name: 'Credits' })).toBeNull();
    expect(settings.queryByRole('combobox', { name: 'Stockfish strength' })).toBeNull();
  });

  it('opens Credits', async () => {
    openScreen({ kind: 'coach' });
    renderWithSession(
      <>
        <TopBar />
        <AppScreenProbe />
      </>,
    );
    await openSettings('General');
    expect(screen.getByTestId('screen').textContent).toBe('coach');
    await userEvent.click(screen.getByRole('button', { name: 'Credits' }));
    expect(screen.getByTestId('screen').textContent).toBe('credits');
    expect(screen.queryByRole('dialog', { name: 'Settings' })).toBeNull();
  });

  it('no longer carries the mode toggle, which lives in Explore', async () => {
    renderWithSession(<TopBar />);
    await openSettings();
    expect(screen.queryByRole('button', { name: 'Toggle mode' })).toBeNull();
  });

  it('shows no account link while the API has not answered, or when no API exists', async () => {
    renderWithSession(<TopBar />);
    await openSettings('General');
    expect(screen.queryByRole('button', { name: 'Sign in' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Sign out' })).toBeNull();
  });

  it('signs the operator in from the form and then offers sign-out', async () => {
    const fetchMock = vi.fn(() => answerJson(200, { signedIn: true }));
    vi.stubGlobal('fetch', fetchMock);
    const queryClient = renderWithSession(<TopBar />, false);
    await openSettings('General');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(screen.getByRole('heading', { name: 'Sign in to sync' })).toBeTruthy();
    const submit = screen.getByRole('button', { name: 'Sign in' });
    await userEvent.click(submit);
    expect(fetchMock).not.toHaveBeenCalled();
    await userEvent.type(screen.getByLabelText('Password'), 'correct-horse');
    await userEvent.click(submit);
    expect(await screen.findByRole('button', { name: 'Sign out' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Sign in to sync' })).toBeNull();
    expect(queryClient.getQueryData(accountKeys.session())).toEqual({ signedIn: true });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it.each([
    [401, { error: 'invalid-credentials' }, 'Wrong password.'],
    [429, { error: 'rate-limited' }, 'Too many attempts. Try again later.'],
    [503, { error: 'auth-not-bootstrapped' }, 'Sign-in is not set up on this server yet.'],
    [500, { error: 'unexpected-failure' }, 'The server cannot be reached. Try again later.'],
  ])('keeps the form open and says why a %i sign-in failed', async (status, body, message) => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => answerJson(status, body)),
    );
    renderWithSession(<TopBar />, false);
    await openSettings('General');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    await userEvent.type(screen.getByLabelText('Password'), 'wrong{Enter}');
    expect((await screen.findByRole('alert')).textContent).toBe(message);
    expect(screen.getByRole('heading', { name: 'Sign in to sync' })).toBeTruthy();
  });

  it('brings the password field into view, ready to type in', async () => {
    renderWithSession(<TopBar />, false);
    await openSettings('General');
    scrollIntoView.mockClear();
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    const field = screen.getByLabelText('Password');
    expect(document.activeElement).toBe(field);
    expect(scrollIntoView.mock.contexts).toEqual([field]);
  });

  it('closes the form without signing in', async () => {
    renderWithSession(<TopBar />, false);
    await openSettings('General');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('heading', { name: 'Sign in to sync' })).toBeNull();
    expect(screen.getByRole('tab', { name: 'General' }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('button', { name: 'Credits' })).toBeTruthy();
  });

  it('signs out and offers sign-in again', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(new Response(null, { status: 204 }))),
    );
    renderWithSession(<TopBar />, true);
    await openSettings('General');
    await userEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    expect(await screen.findByRole('button', { name: 'Sign in' })).toBeTruthy();
  });

  it('stays signed in when the sign-out never reached the API', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => answerJson(500, {})),
    );
    const queryClient = renderWithSession(<TopBar />, true);
    await openSettings('General');
    await userEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeTruthy();
    expect(queryClient.getQueryData(accountKeys.session())).toEqual({ signedIn: true });
  });

  it('says the sign-out failed when the network refuses it, and takes the message away on the next try', async () => {
    const fetchMock = vi.fn(() => Promise.reject(new TypeError('Failed to fetch')));
    vi.stubGlobal('fetch', fetchMock);
    renderWithSession(<TopBar />, true);
    await openSettings('General');
    await userEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    const sheet = within(screen.getByRole('dialog', { name: 'Settings' }));
    expect((await sheet.findByRole('alert')).textContent).toBe(
      'The server cannot be reached. Try again later.',
    );
    fetchMock.mockReturnValue(new Promise<never>(() => undefined));
    await userEvent.click(sheet.getByRole('button', { name: 'Sign out' }));
    await waitFor(() => expect(sheet.queryByRole('alert')).toBeNull());
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('says the session expired after a 401 and opens the sign-in form in the settings sheet', async () => {
    replaceSyncStatus('expired');
    openScreen({ kind: 'coach' });
    renderWithSession(<TopBar />, false);
    expect(screen.getByRole('status').textContent).toBe('Session expired.Sign in');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(screen.getByRole('dialog', { name: 'Settings' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Sign in to sync' })).toBeTruthy();
  });

  it('says nothing about an expired session to a device that never signed in', () => {
    renderWithSession(<TopBar />, false);
    expect(screen.queryByRole('status')).toBeNull();
  });
});
