// @vitest-environment jsdom
import { switchLocale } from '@site/i18n/i18n.setup';
import { gameKeys } from '@site/lib/queries/game.queries';
import { GAME } from '@site/screen-room.test-utils';
import { onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { RoundRecap } from './RoundRecap';

function drawRecap(rounds: readonly object[] | undefined): string {
  const queryClient = new QueryClient();
  if (rounds !== undefined) queryClient.setQueryData(gameKeys.rounds(GAME.joinCode), rounds);
  return renderToStaticMarkup(
    <QueryClientProvider client={queryClient}>
      <RoundRecap game={GAME} onClose={vi.fn()} />
    </QueryClientProvider>,
  );
}

// @FollowsBlueprint test-component-render
describe('RoundRecap', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    onlineManager.setOnline(true);
  });

  beforeAll(async () => {
    await switchLocale('fr');
  });

  it('says that the rounds are loading until they are read, and only then that none was played', () => {
    expect(drawRecap(undefined)).toContain('Ça charge…');
    expect(drawRecap(undefined)).not.toContain('Aucun tour');
    expect(drawRecap([])).toContain('Aucun tour');
  });

  it.each([
    ['the server refuses', true],
    ['the phone has no network', false],
  ])('says that the rounds cannot be read when %s', async (_why, isOnline) => {
    onlineManager.setOnline(isOnline);
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    const page = document.createElement('div');
    const root = createRoot(page);
    await act(async () => {
      root.render(
        <QueryClientProvider
          client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
        >
          <RoundRecap game={GAME} onClose={vi.fn()} />
        </QueryClientProvider>,
      );
      await Promise.resolve();
    });
    await vi.waitFor(async () => {
      await act(async () => {
        await Promise.resolve();
      });
      expect(page.querySelector('[role=alert]')?.textContent).toContain('peau de banane');
    });
    expect(page.textContent).not.toContain('Ça charge');
    expect(page.textContent).not.toContain('Aucun tour');
    act(() => {
      root.unmount();
    });
  });
});
