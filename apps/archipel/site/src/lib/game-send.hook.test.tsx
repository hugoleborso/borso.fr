// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useGameSend } from './game-send.hook';

const fetchStub = vi.fn<typeof fetch>();

function SendProbe() {
  const { play, failure, send } = useGameSend('KX7PQ', 'seat-token', 0, 8, () => undefined);
  return (
    <div>
      <p data-testid="state">{`${play.status} ${String(failure.isShown)}`}</p>
      <button type="button" onClick={() => send({ type: 'end-turn' })}>
        send
      </button>
    </div>
  );
}

async function send(): Promise<void> {
  await act(async () => {
    screen.getByText('send').click();
    await new Promise((resolve) => {
      setTimeout(resolve, 0);
    });
  });
}

function readState(): string | null {
  return screen.getByTestId('state').textContent;
}

// @FollowsBlueprint test-hook-probe
describe('useGameSend', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', fetchStub);
    render(
      <QueryClientProvider client={new QueryClient()}>
        <SendProbe />
      </QueryClientProvider>,
    );
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('shows that a move failed, until it is tried again', async () => {
    fetchStub.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await send();
    expect(readState()).toBe('error true');
    fetchStub.mockReturnValueOnce(new Promise<Response>(() => undefined));
    await send();
    expect(readState()).toBe('pending false');
  });
});
