// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { i18next } from '../../i18n/i18n.setup';

const setlistsRead = vi.hoisted((): { error: Error | null } => ({ error: null }));

vi.mock('../../lib/queries/setlists.queries', () => ({
  useSetlistsList: () => ({
    data: { setlists: [] },
    isLoading: false,
    error: setlistsRead.error,
  }),
}));

vi.mock('../../lib/queries/sessions.queries', () => ({
  useSessionsList: () => ({ data: { sessions: [] }, isLoading: false, error: null }),
}));

const { SetlistsPage } = await import('./SetlistsPage');

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean;
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

// @FollowsBlueprint test-component-render
describe('SetlistsPage', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(async () => {
    await i18next.changeLanguage('fr');
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    renderPage();
  });

  function renderPage(): void {
    act(() => {
      root.render(
        <MemoryRouter initialEntries={['/setlists']}>
          <SetlistsPage />
        </MemoryRouter>,
      );
    });
  }

  afterEach(() => {
    setlistsRead.error = null;
    act(() => root.unmount());
    container.remove();
  });

  it('is titled Setlists, the name of the tab that opens it', () => {
    expect(container.querySelector('h1')?.textContent).toBe('Setlists');
  });

  it('shows no Sessions or Setlists toggle, since the tab bar does that job', () => {
    expect(container.querySelector('[role=tablist]')).toBeNull();
  });

  it('says in a sentence, in the language of the member, that the read failed offline', () => {
    setlistsRead.error = new TypeError('Failed to fetch');
    renderPage();
    expect(container.querySelector('[role=alert]')?.textContent).toBe(
      'Les dernières données n’ont pas pu être chargées. Vérifie la connexion.',
    );
  });
});
