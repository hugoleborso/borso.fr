// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { createElement, type PropsWithChildren } from 'react';
import { describe, expect, expectTypeOf, it } from 'vitest';
import { type RowOf, useMutation, useSendsInFlight } from './row-mutation.hook';

interface Punch {
  readonly slug: string;
}

interface EditionPunch {
  readonly editionSlug: string;
  readonly runnerSlug: string;
  readonly stationId: string | null;
  readonly loopIndex: number;
}

const NO_SEND = ['nothing'];

function renderPunches(mutationKey?: readonly string[]) {
  const client = new QueryClient();
  const answers = new Map<string, () => void>();
  const wrapper = ({ children }: PropsWithChildren) =>
    createElement(QueryClientProvider, { client }, children);
  const { result } = renderHook(
    () => ({
      punch: useMutation({
        ...(mutationKey === undefined ? {} : { mutationKey }),
        mutationFn: async ({ slug }: Punch) =>
          await new Promise<void>((resolve) => {
            answers.set(slug, resolve);
          }),
      }),
      otherHook: useMutation({
        ...(mutationKey === undefined ? {} : { mutationKey }),
        mutationFn: async ({ slug }: Punch) => await Promise.resolve(slug),
      }),
      signIn: useMutation({
        mutationFn: async ({ email }: { email: string }) => await Promise.resolve(email),
      }),
    }),
    { wrapper },
  );
  const elsewhere = renderHook(() => useSendsInFlight<Punch>(mutationKey ?? NO_SEND), { wrapper });
  const listLeaving = () =>
    ['alice', 'bruno', 'carla'].filter((slug) => result.current.punch.isPendingFor({ slug }));
  return { result, answers, listLeaving, elsewhere: elsewhere.result };
}

// @FollowsBlueprint test-query-hook
describe('useMutation of the sites', () => {
  it('holds each row until its own answer, whichever comes first', async () => {
    const { result, answers, listLeaving } = renderPunches();
    expect(listLeaving()).toEqual([]);
    act(() => {
      result.current.punch.mutate({ slug: 'alice' });
    });
    act(() => {
      result.current.punch.mutate({ slug: 'bruno' });
    });
    await waitFor(() => {
      expect(listLeaving()).toEqual(['alice', 'bruno']);
    });
    answers.get('bruno')?.();
    await waitFor(() => {
      expect(listLeaving()).toEqual(['alice']);
    });
    answers.get('alice')?.();
    await waitFor(() => {
      expect(listLeaving()).toEqual([]);
    });
  });

  it.each([
    ['no key', undefined],
    ['one key', ['races']],
  ])('keeps the sends of two hooks apart, with %s', async (_what, mutationKey) => {
    const { result, listLeaving } = renderPunches(mutationKey);
    act(() => {
      result.current.punch.mutate({ slug: 'alice' });
    });
    await waitFor(() => {
      expect(listLeaving()).toEqual(['alice']);
    });
    expect(result.current.otherHook.isPendingFor({ slug: 'alice' })).toBe(false);
  });

  it('answers a screen that shows the sends of another, by their key', async () => {
    const { result, answers, elsewhere } = renderPunches(['races']);
    act(() => {
      result.current.punch.mutate({ slug: 'alice' });
    });
    await waitFor(() => {
      expect(elsewhere.current.isPendingFor({ slug: 'alice' })).toBe(true);
    });
    expect(elsewhere.current.isPendingFor({ slug: 'bruno' })).toBe(false);
    answers.get('alice')?.();
    await waitFor(() => {
      expect(elsewhere.current.isPendingFor({ slug: 'alice' })).toBe(false);
    });
  });

  it('has no shared wait to read when the variables name a row', () => {
    const { result } = renderPunches();
    expectTypeOf(result.current.punch).not.toHaveProperty('isPending');
    expectTypeOf(result.current.punch).not.toHaveProperty('status');
    expectTypeOf(result.current.signIn).toHaveProperty('isPending');
    expect(result.current.signIn.isPending).toBe(false);
  });

  it('asks for every field that names the row, and for none that may be empty', () => {
    const { result } = renderPunches();
    expectTypeOf<RowOf<EditionPunch>>().toEqualTypeOf<{
      readonly editionSlug: string;
      readonly runnerSlug: string;
    }>();
    expectTypeOf<{ readonly editionSlug: string }>().not.toExtend<RowOf<EditionPunch>>();
    expectTypeOf<RowOf<{ readonly songId?: string }>>().toEqualTypeOf<{
      readonly songId: string | undefined;
    }>();
    expectTypeOf<RowOf<{ readonly bib: number }>>().toBeNever();
    expect(result.current.punch.isPendingFor({ slug: 'alice' })).toBe(false);
  });
});
