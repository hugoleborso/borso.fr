// @vitest-environment jsdom
import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import '../../i18n/i18n.setup';
import {
  createIsolatedQueryClient,
  type FetchStub,
  jsonResponse,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
import { BandPage } from './BandPage';

const SECTION_PATHS = [
  '/tasks',
  '/members',
  '/instruments',
  '/bars',
  '/compos',
  '/inspirations',
  '/improvements',
  '/account',
];

const NOT_CONNECTED = { status: 'none', accountId: null, accountName: null };

function renderBandPage(): void {
  render(
    <QueryClientProvider client={createIsolatedQueryClient()}>
      <MemoryRouter initialEntries={['/band']}>
        <BandPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

// @FollowsBlueprint test-component-render
describe('the band page', () => {
  let stub: FetchStub | null = null;

  beforeEach(() => {
    stub = stubFetch(({ url }) =>
      Promise.resolve(
        jsonResponse(url.includes('/api/spotify/') ? NOT_CONNECTED : { bandLinks: [] }),
      ),
    );
  });

  afterEach(() => {
    cleanup();
    stub?.restore();
  });

  it('is a menu of the band sections, Tasks first and the account last', () => {
    renderBandPage();
    const menu = screen.getByRole('navigation', { name: 'The band' });
    const links = within(menu).getAllByRole('link');
    expect(links.map((link) => link.getAttribute('href'))).toEqual(SECTION_PATHS);
    expect(links[0]?.textContent).toBe('Tasks');
  });

  it('ends its menu with the Spotify row', async () => {
    renderBandPage();
    const connect = await screen.findByRole('button', { name: /Spotify/ });
    expect(screen.getAllByRole('listitem').at(-1)?.contains(connect)).toBe(true);
  });

  it('shows the menu or the band links, chosen from two tabs in its fixed header', async () => {
    renderBandPage();
    const header = screen.getByRole('heading', { level: 1, name: 'Band' }).closest('header');
    if (header === null) throw new Error('no page header');
    expect(
      within(header)
        .getAllByRole('tab')
        .map((tab) => tab.textContent),
    ).toEqual(['Band', 'Links']);
    expect(screen.queryByRole('button', { name: 'Add a link' })).toBeNull();
    fireEvent.click(within(header).getByRole('tab', { name: 'Links' }));
    expect(await within(header).findByRole('button', { name: 'Add a link' })).toBeTruthy();
    expect(screen.queryByRole('navigation', { name: 'The band' })).toBeNull();
  });

  it('holds no task list', () => {
    renderBandPage();
    expect(screen.queryByRole('list', { name: 'My tasks' })).toBe(null);
  });
});
