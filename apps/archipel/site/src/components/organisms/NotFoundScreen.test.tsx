// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, render, screen } from '@testing-library/react';
import i18next from 'i18next';
import { afterEach, describe, expect, it } from 'vitest';
import '@site/i18n/i18n.setup';
import { RootPage } from '@site/routes/RootPage';
import { NotFoundScreen } from './NotFoundScreen';

const LANGUAGES = ['fr', 'en'] as const;

function openAddress(path: string): void {
  act(() => {
    window.history.replaceState(null, '', path);
    window.dispatchEvent(new PopStateEvent('popstate'));
  });
}

// @FollowsBlueprint test-component-render
describe('NotFoundScreen', () => {
  afterEach(async () => {
    cleanup();
    window.history.replaceState(null, '', '/');
    await i18next.changeLanguage('fr');
  });

  it.each(LANGUAGES)(
    'says the page does not exist and offers one way home, in %s',
    async (language) => {
      await i18next.changeLanguage(language);
      const translate = i18next.getFixedT(language, 'common');
      window.history.replaceState(null, '', '/nowhere/at/all');
      render(<NotFoundScreen />);
      expect(translate('notFound.message')).not.toBe('notFound.message');
      expect(screen.getByRole('alert').textContent).toContain(translate('notFound.message'));
      const home = screen.getByRole('button', { name: translate('notFound.home') });
      act(() => home.click());
      expect(window.location.pathname).toBe('/');
    },
  );

  it.each(['/nowhere/at/all', '/ZZ'])(
    'is what the app shows at %s, with the address kept and no bottom bar',
    (path) => {
      const queryClient = new QueryClient();
      render(
        <QueryClientProvider client={queryClient}>
          <RootPage />
        </QueryClientProvider>,
      );
      openAddress(path);
      expect(screen.getByRole('alert').textContent).toContain(i18next.t('common:notFound.message'));
      expect(window.location.pathname).toBe(path);
      expect(screen.queryByRole('navigation')).toBeNull();
    },
  );
});
