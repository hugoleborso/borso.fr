// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n.setup';
import {
  createIsolatedQueryClient,
  type FetchStub,
  jsonResponse,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
import { AccountPage } from './AccountPage';
import { BandProvider } from '../../lib/band/band-provider.test-utils';
import { whenBandStarted } from '../../lib/band/band-start.test-utils';

const PASSKEY = { id: 'passkey-1', label: 'iPhone', createdAt: '2026-10-29T10:00:00.000Z' };
const GRANT = {
  id: 'grant-1',
  clientName: 'Claude Code',
  createdAt: '2026-10-29T10:00:00.000Z',
  lastUsedAt: null,
};

function answerAccountApi(request: Request): Response {
  const { pathname } = new URL(request.url);
  if (pathname === `/api/assistant-grants/${GRANT.id}` && request.method === 'DELETE') {
    return jsonResponse({});
  }
  if (pathname === '/api/assistant-grants') return jsonResponse({ grants: [GRANT] });
  if (pathname === '/api/me/passkeys') return jsonResponse({ passkeys: [PASSKEY] });
  return new Response(null, { status: 404 });
}

async function renderAccountPage(path = '/account'): Promise<void> {
  render(
    <BandProvider isSendingChanges client={createIsolatedQueryClient()}>
      <MemoryRouter initialEntries={[path]}>
        <AccountPage />
      </MemoryRouter>
    </BandProvider>,
  );
  await whenBandStarted();
}

// @FollowsBlueprint test-component-render
describe('the account page', () => {
  let stub: FetchStub | null = null;

  beforeEach(() => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: false,
      media: query,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    stub = stubFetch((request) => Promise.resolve(answerAccountApi(request)));
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    stub?.restore();
  });

  it('splits the account into tabs in a fixed header that links back to Band', async () => {
    await renderAccountPage();
    const header = screen.getByRole('heading', { level: 1, name: 'Account' }).closest('header');
    if (header === null) throw new Error('no page header');
    expect(header.classList.contains('pinned')).toBe(true);
    expect(within(header).getByRole('link', { name: 'Band' }).getAttribute('href')).toBe('/band');
    expect(
      within(header)
        .getAllByRole('tab')
        .map((tab) => tab.textContent),
    ).toEqual(['Profile', 'Sign-in', 'Calendar', 'Alerts', 'Language']);
    expect(screen.getByRole('tab', { name: 'Profile' }).getAttribute('aria-selected')).toBe('true');
  });

  it('shows the language switch only on its own tab', async () => {
    await renderAccountPage();
    expect(screen.queryByRole('button', { name: 'FR' })).toBeNull();
    fireEvent.click(screen.getByRole('tab', { name: 'Language' }));
    expect(screen.getByRole('button', { name: 'FR' })).toBeTruthy();
  });

  it('opens the calendar tab from the address free slots link to', async () => {
    await renderAccountPage('/account?view=calendar');
    expect(screen.getByRole('tab', { name: 'Calendar' }).getAttribute('aria-selected')).toBe(
      'true',
    );
  });

  it('opens the password form in a sheet, off the profile until asked', async () => {
    await renderAccountPage();
    expect(document.querySelector('input[type=password]')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Change the password' }));
    const sheet = screen.getByRole('dialog', { name: 'Change the password' });
    expect(sheet.querySelectorAll('input[type=password]').length).toBeGreaterThan(0);
  });

  it('shows the assistants to connect or the connected ones, one list at a time', async () => {
    await renderAccountPage('/account?view=sign-in');
    fireEvent.click(screen.getByRole('radio', { name: 'Connect' }));
    expect(screen.getAllByRole('list').map((list) => list.getAttribute('aria-label'))).toEqual([
      'Connect an assistant',
    ]);
    fireEvent.click(screen.getByRole('radio', { name: 'Connected' }));
    expect(screen.queryByRole('list', { name: 'Connect an assistant' })).toBeNull();
  });

  it('lists the assistants with access under Connected, and revokes one', async () => {
    await renderAccountPage('/account?view=sign-in');
    fireEvent.click(screen.getByRole('radio', { name: 'Connected' }));
    expect(await screen.findByText('Claude Code')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Revoke Claude Code' }));
    await waitFor(() => expect(screen.queryByText('Claude Code')).toBeNull());
    await waitFor(() => {
      const revocation = stub?.calls.find((call) => call.method === 'DELETE');
      expect(revocation?.url).toContain(`/api/assistant-grants/${GRANT.id}`);
    });
  });

  it('opens Sign-in on the passkeys, under Quick sign-in', async () => {
    vi.stubGlobal('PublicKeyCredential', vi.fn());
    await renderAccountPage('/account?view=sign-in');
    expect(screen.getByRole('radio', { name: 'Quick sign-in' })).toHaveProperty('checked', true);
    expect(await screen.findByText('iPhone')).toBeTruthy();
    fireEvent.click(screen.getByRole('radio', { name: 'Connect' }));
    expect(screen.queryByText('iPhone')).toBeNull();
  });

  it('repeats no tab as a heading of its section', async () => {
    await renderAccountPage();
    for (const label of ['Profile', 'Sign-in', 'Calendar', 'Alerts', 'Language']) {
      fireEvent.click(screen.getByRole('tab', { name: label }));
      expect(screen.queryByRole('heading', { name: label })).toBeNull();
    }
  });
});
