// @vitest-environment jsdom
import { QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useRecordPassage } from '../../lib/queries/passages.queries';
import { useRegisterPunch } from '../../lib/queries/punches';
import { queryClient } from '../../lib/query-client.setup';
import { useIsBeingMarked } from './being-marked.hook';

const FINISH = { editionSlug: 'lepin-2027', stationId: null };
const STATION = { editionSlug: 'lepin-2027', stationId: 'ravito' };

function useMarksOfTheDesk() {
  return {
    punch: useRegisterPunch().mutate,
    pass: useRecordPassage().mutate,
    isAliceAtFinish: useIsBeingMarked(FINISH, 'alice'),
    isBrunoAtFinish: useIsBeingMarked(FINISH, 'bruno'),
    isAliceAtStation: useIsBeingMarked(STATION, 'alice'),
    isBrunoAtStation: useIsBeingMarked(STATION, 'bruno'),
    isNobody: useIsBeingMarked(FINISH, null),
  };
}

function openDesk() {
  return renderHook(useMarksOfTheDesk, {
    wrapper: ({ children }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    ),
  }).result;
}

async function neverAnswers(): Promise<Response> {
  return await new Promise(() => undefined);
}

const NOBODY_WAITS = {
  isAliceAtFinish: false,
  isBrunoAtFinish: false,
  isAliceAtStation: false,
  isBrunoAtStation: false,
  isNobody: false,
};

beforeEach(() => {
  vi.stubGlobal('fetch', neverAnswers);
});

afterEach(() => {
  cleanup();
  queryClient.clear();
  vi.unstubAllGlobals();
});

// @FollowsBlueprint test-query-hook
describe('useIsBeingMarked', () => {
  it('holds at the finish the runner whose punch leaves, and nobody else', async () => {
    const desk = openDesk();
    expect(desk.current).toMatchObject(NOBODY_WAITS);
    act(() => {
      desk.current.punch({ editionSlug: 'lepin-2027', runnerSlug: 'alice' });
    });
    await waitFor(() => {
      expect(desk.current).toMatchObject({ ...NOBODY_WAITS, isAliceAtFinish: true });
    });
  });

  it('holds at a station the runner whose passage leaves, and nobody else', async () => {
    const desk = openDesk();
    act(() => {
      desk.current.pass({
        editionSlug: 'lepin-2027',
        runnerSlug: 'alice',
        stationId: 'ravito',
        loopIndex: 1,
      });
    });
    await waitFor(() => {
      expect(desk.current).toMatchObject({ ...NOBODY_WAITS, isAliceAtStation: true });
    });
  });
});
