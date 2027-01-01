// @vitest-environment jsdom
import { QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import french from '../i18n/fr.json';
import '../i18n/i18n.setup';
import { useDraftActions } from './draft-actions.hook';
import { queryClient } from './query-client.setup';
import { jsonResponse, stubFetch } from './queries/queries.test-utils';
import { dismissToast, readShownToast } from './toast.hook';

const LINK = 'https://example.com/fil';
const READY = { slug: 'relance', status: 'pret', body: 'Bonjour', link: LINK };

const restores: (() => void)[] = [];
const writeText = vi.fn<(text: string) => Promise<void>>();

function openDraftActions() {
  const stub = stubFetch(async () => jsonResponse(READY));
  restores.push(stub.restore);
  const { result } = renderHook(useDraftActions, {
    wrapper: ({ children }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    ),
  });
  return { result, stub };
}

async function readChange(request: Request): Promise<{ path: string; body: unknown }> {
  const body: unknown = await request.clone().json();
  return { path: new URL(request.url).pathname, body };
}

async function readChanges(calls: readonly Request[]) {
  return await Promise.all(calls.filter(({ method }) => method === 'PATCH').map(readChange));
}

beforeEach(() => {
  writeText.mockReset();
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
});

afterEach(() => {
  cleanup();
  dismissToast();
  queryClient.clear();
  for (const restore of restores.splice(0)) restore();
  Reflect.deleteProperty(navigator, 'clipboard');
  vi.restoreAllMocks();
});

// @FollowsBlueprint test-query-hook
describe('useDraftActions', () => {
  it.each([
    [
      'the copy went through',
      async (): Promise<void> => undefined,
      'neutral',
      french['toast.copied'],
    ],
    [
      'the browser refused the copy',
      async () => {
        throw new Error('refused');
      },
      'danger',
      french['toast.copy-failed'],
    ],
  ] as const)('says that %s', async (_case, answer, tone, message) => {
    writeText.mockImplementation(answer);
    const { result } = openDraftActions();
    act(() => result.current.copy('Bonjour'));
    await waitFor(() => {
      expect(readShownToast()).toMatchObject({ tone, message });
    });
    expect(writeText).toHaveBeenCalledWith('Bonjour');
  });

  it('offers on a sheet what each draft allows, and does it', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    writeText.mockResolvedValue();
    const { result, stub } = openDraftActions();
    const actions = result.current.selectSheetActions(READY);
    expect(actions.map(({ labelKey, icon }) => [labelKey, icon])).toEqual([
      ['drafts.copy', 'copy'],
      ['drafts.open-link', 'open'],
      ['drafts.sent', 'sent'],
      ['drafts.abandon', 'abandon'],
    ]);

    for (const { onSelect } of actions) act(onSelect);

    expect(writeText).toHaveBeenCalledWith(READY.body);
    expect(open).toHaveBeenCalledWith(LINK, '_blank', 'noopener');
    await waitFor(async () => {
      expect(await readChanges(stub.calls)).toEqual([
        { path: '/api/drafts/relance', body: { status: 'envoye' } },
        { path: '/api/drafts/relance', body: { status: 'abandonne' } },
      ]);
    });
  });
});
