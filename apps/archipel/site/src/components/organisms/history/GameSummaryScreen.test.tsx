import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import '@site/i18n/i18n.setup';
import i18next from 'i18next';
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RAISED_BUTTON_CLASS_BY_TONE } from '@site/components/atoms/raised-button.variants';
import { GameSummaryScreen } from './GameSummaryScreen';

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean;
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const stage: { root: Root | null; container: HTMLDivElement | null } = {
  root: null,
  container: null,
};

function mount(node: ReactNode): void {
  act(() => {
    stage.root?.render(node);
  });
}

beforeEach(() => {
  const container = document.createElement('div');
  document.body.append(container);
  stage.container = container;
  stage.root = createRoot(container);
});

afterEach(() => {
  act(() => stage.root?.unmount());
  stage.container?.remove();
  vi.unstubAllGlobals();
});

function withQueries(node: ReactNode): ReactNode {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{node}</QueryClientProvider>;
}

async function settle(): Promise<void> {
  for (let tick = 0; tick < 3; tick += 1) {
    await act(async () => {
      await new Promise((resolve) => {
        setTimeout(resolve, 0);
      });
    });
  }
}

const translate = i18next.getFixedT(null, 'history');

// @FollowsBlueprint test-component-render
describe('GameSummaryScreen', () => {
  it('shares the link of the summary from its header, as the summary artboard does', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => await Promise.resolve(new Response('{}', { status: 500 }))),
    );
    const share = vi.fn(async () => {
      await Promise.resolve();
    });
    vi.stubGlobal('navigator', { share });
    mount(
      withQueries(
        <GameSummaryScreen
          code="KX7PQ"
          onBack={vi.fn()}
          onOpenStatistics={vi.fn()}
          onOpenReplay={vi.fn()}
          onOpenGroup={vi.fn()}
        />,
      ),
    );
    const replay = document.querySelector(`button[aria-label="${translate('summary.replay')}"]`);
    expect(replay?.className).toContain(RAISED_BUTTON_CLASS_BY_TONE.go);
    expect(replay?.className).toContain('min-h-14');
    act(() => {
      document
        .querySelector<HTMLButtonElement>(`button[aria-label="${translate('summary.makeGroup')}"]`)
        ?.click();
    });
    const createGroup = document.querySelector('form button[type="submit"]');
    expect(createGroup?.textContent).toBe(i18next.getFixedT(null, 'groups')('create.submit'));
    expect(createGroup?.className).toContain(RAISED_BUTTON_CLASS_BY_TONE.go);
    const button = document.querySelector<HTMLButtonElement>(
      `button[aria-label="${translate('summary.share')}"]`,
    );
    await act(async () => {
      button?.click();
      await Promise.resolve();
    });
    await settle();
    expect(share).toHaveBeenCalledWith({
      title: translate('summary.shareTitle'),
      url: `${window.location.origin}/history/KX7PQ`,
    });
    expect(document.querySelector('[role="status"]')?.textContent).toBe(
      translate('summary.shared'),
    );
  });
});
