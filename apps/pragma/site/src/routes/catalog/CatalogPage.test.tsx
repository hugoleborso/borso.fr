// @vitest-environment jsdom
import { FailureNotice } from '../../components/organisms/FailureNotice';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import '../../i18n/i18n.setup';
import {
  createIsolatedQueryClient,
  type FetchStub,
  jsonResponse,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
import { CatalogPage } from './CatalogPage';
import { BandProvider } from '../../lib/band/band-provider.test-utils';
import { whenBandStarted } from '../../lib/band/band-start.test-utils';

function answerCatalogApi(request: Request): Response {
  if (request.url.includes('/api/songs')) return jsonResponse({ songs: [] });
  if (request.url.includes('/api/instruments')) return jsonResponse({ instruments: [] });
  return new Response(null, { status: 404 });
}

async function renderCatalogPage(): Promise<void> {
  render(
    <BandProvider client={createIsolatedQueryClient()}>
      <FailureNotice />
      <MemoryRouter initialEntries={['/catalog']}>
        <CatalogPage />
      </MemoryRouter>
    </BandProvider>,
  );
  await whenBandStarted();
}

// @FollowsBlueprint test-component-render
describe('the songs page', () => {
  let stub: FetchStub | null = null;

  beforeEach(() => {
    stub = stubFetch((request) => Promise.resolve(answerCatalogApi(request)));
  });

  afterEach(() => {
    cleanup();
    stub?.restore();
  });

  it('pins the title, the search and the filters together at the top', async () => {
    await renderCatalogPage();
    const pinned = screen
      .getByRole('heading', { level: 1, name: 'Songs' })
      .closest('[data-page-header]');
    expect(pinned).not.toBeNull();
    expect(pinned?.classList.contains('top-(--failure-notice-height,0px)')).toBe(true);
    expect(pinned?.contains(screen.getByRole('searchbox'))).toBe(true);
    expect(pinned?.contains(screen.getByRole('group', { name: 'Show' }))).toBe(true);
    expect(
      pinned?.querySelector('[class*="overflow-y-auto"], [class*="overflow-y-scroll"]'),
    ).toBeNull();
  });

  it('names the current filter on one button and changes it from the menu, with no sliding row', async () => {
    await renderCatalogPage();
    fireEvent.click(screen.getByRole('button', { name: 'Filter: All' }));
    expect(screen.getAllByRole('menuitem')).toHaveLength(8);
    fireEvent.click(screen.getByRole('menuitem', { name: 'Rehearsed' }));
    expect(screen.getByRole('button', { name: 'Filter: Rehearsed' })).toBeTruthy();
    expect(document.querySelector('[class*="overflow-x-auto"]')).toBeNull();
  });

  it('opens the Add a song page, carrying no title when nothing was searched', async () => {
    await renderCatalogPage();
    const addSong = screen.getByRole('link', { name: 'Add a song' });
    expect(addSong.getAttribute('href')).toBe('/catalog/add');
    expect(addSong.dataset.variant).toBe('primary');
  });

  it('says in a sentence that the latest data could not be loaded when the server refuses the read', async () => {
    stub?.restore();
    stub = stubFetch(() => Promise.resolve(jsonResponse({ error: 'refused' }, 400)));
    await renderCatalogPage();
    expect((await screen.findByRole('alert')).textContent).toBe(
      'The latest data could not be loaded. Check the connection.',
    );
  });
});
