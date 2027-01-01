// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { i18next } from './i18n/i18n';

vi.mock('./lib/api', () => ({
  api: {},
  apiUrl: (pathname: string) => pathname,
}));

const currentEdition = vi.hoisted(() => ({
  read: (): object => ({ data: undefined, isSuccess: false, isError: false }),
}));

vi.mock('./lib/queries/editions', () => ({
  useCurrentEdition: () => currentEdition.read(),
  useEditionList: () => ({ data: undefined }),
  editionKeys: {
    all: ['editions'],
    current: () => ['editions', 'current'],
    details: () => ['editions', 'detail'],
  },
}));

vi.mock('./lib/queries/standings', () => ({
  useStandings: () => ({ data: undefined }),
  useLiveEvents: () => ({ data: undefined }),
  standingKeys: { all: ['standings'] },
}));

const { App } = await import('./App');

function Wrapper({ children }: { readonly children: ReactNode }) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

// @FollowsBlueprint test-component-render
describe('App', () => {
  beforeAll(async () => {
    await i18next.changeLanguage('fr');
    HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
      this.open = true;
    };
    HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
      this.open = false;
    };
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('renders the navigation bar and the spectator screen at the root path', () => {
    render(<App />, { wrapper: Wrapper });
    expect(screen.getAllByRole('navigation', { name: 'Navigation principale' })).toHaveLength(2);
    expect(screen.getByRole('img', { name: 'Last Loop Lépin' })).toBeDefined();
  });

  it('offers the four tabs in the bottom bar', () => {
    render(<App />, { wrapper: Wrapper });
    const bottomBar = screen.getAllByRole('navigation', { name: 'Navigation principale' })[1];
    expect(bottomBar?.querySelectorAll('a')).toHaveLength(4);
    for (const name of ['Course', 'Live', 'Archives', 'Compte']) {
      expect(screen.getAllByRole('link', { name }).length).toBeGreaterThan(0);
    }
  });

  it('offers a language toggle showing the current language', () => {
    render(<App />, { wrapper: Wrapper });
    expect(screen.getByRole('button', { name: 'Passer le site en anglais' }).textContent).toBe(
      'FR',
    );
  });

  it('announces that no edition is scheduled only once the API has said so', () => {
    const { unmount } = render(<App />, { wrapper: Wrapper });
    expect(screen.queryByText('Aucune édition annoncée')).toBeNull();
    unmount();
    vi.spyOn(currentEdition, 'read').mockReturnValue({
      data: { edition: null },
      isSuccess: true,
      isError: false,
    });
    render(<App />, { wrapper: Wrapper });
    expect(screen.getByText('Aucune édition annoncée')).toBeDefined();
  });

  it('links the privacy policy from the header', () => {
    render(<App />, { wrapper: Wrapper });
    const link = within(screen.getByRole('banner')).getByRole('link', { name: 'Confidentialité' });
    expect(link.getAttribute('href')).toBe('/confidentialite');
    expect(screen.queryByRole('contentinfo')).toBeNull();
  });

  it('shows the privacy policy to a signed-out visitor', () => {
    window.history.pushState(null, '', '/confidentialite');
    render(<App />, { wrapper: Wrapper });
    expect(
      screen.getByRole('heading', { level: 1, name: 'Politique de confidentialité' }),
    ).toBeDefined();
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(6);
    window.history.pushState(null, '', '/');
  });
});
