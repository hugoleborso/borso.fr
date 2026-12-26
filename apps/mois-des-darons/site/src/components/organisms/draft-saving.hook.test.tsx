import type { BoardContent } from '@domain/board.types';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildBoard, buildBoardContent } from '../../../../test/board-content-utils';
import { type DraftSaving, useDraftSaving } from './draft-saving.hook';

const DELAY = 600;

function SavingProbe({ onReady }: { readonly onReady: (saving: DraftSaving) => void }) {
  const saving = useDraftSaving('board');
  onReady(saving);
  return <div ref={saving.saveOnceGone} />;
}

function openDraft() {
  const sent: string[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>((_input, init) => {
      const draft: BoardContent = JSON.parse(typeof init?.body === 'string' ? init.body : '');
      sent.push(draft.name);
      return Promise.resolve(Response.json({ board: buildBoard({ id: 'board', draft }) }));
    }),
  );
  const client = new QueryClient();
  const probe: { saving?: DraftSaving } = {};
  const tree = render(
    <QueryClientProvider client={client}>
      <SavingProbe
        onReady={(saving) => {
          probe.saving = saving;
        }}
      />
    </QueryClientProvider>,
  );
  const wait = async (milliseconds: number) => {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(milliseconds);
    });
  };
  return {
    sent,
    wait,
    save: async (name: string, delay: number | null) => {
      probe.saving?.save(buildBoardContent({ name }), delay);
      const isSending = client.isMutating() > 0;
      await wait(0);
      return isSending;
    },
    saveWaiting: async () => {
      probe.saving?.saveWaiting();
      await wait(0);
    },
    leave: async () => {
      tree.unmount();
      await wait(0);
    },
  };
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

// @FollowsBlueprint test-hook-probe
describe('useDraftSaving', () => {
  it('saves once the typing rests, and only the last thing typed', async () => {
    const { sent, save, wait } = openDraft();
    await save('Il d', DELAY);
    await wait(DELAY - 1);
    await save('Il dort', DELAY);
    await wait(DELAY - 1);
    expect(sent).toEqual([]);
    await wait(1);
    expect(sent).toEqual(['Il dort']);
    await wait(DELAY);
    expect(sent).toEqual(['Il dort']);
  });

  it('saves at once what is not typed, in the place of what was waiting', async () => {
    const { sent, save, wait } = openDraft();
    expect(await save('Il d', DELAY)).toBe(false);
    expect(await save('Il dort', null)).toBe(true);
    expect(sent).toEqual(['Il dort']);
    await wait(DELAY);
    expect(sent).toEqual(['Il dort']);
  });

  it('saves what waits when it is asked to, once', async () => {
    const { sent, save, saveWaiting, wait } = openDraft();
    await saveWaiting();
    expect(sent).toEqual([]);
    await save('Il dort', DELAY);
    await saveWaiting();
    await saveWaiting();
    await wait(DELAY);
    expect(sent).toEqual(['Il dort']);
  });

  it('saves what waits when its author leaves', async () => {
    const { sent, save, leave, wait } = openDraft();
    await save('Il dort', DELAY);
    await leave();
    expect(sent).toEqual(['Il dort']);
    await wait(DELAY);
    expect(sent).toEqual(['Il dort']);
  });
});
