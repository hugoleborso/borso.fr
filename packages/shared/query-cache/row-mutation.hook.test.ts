// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, renderHook, screen, waitFor } from '@testing-library/react';
import { createElement, type PropsWithChildren } from 'react';
import { describe, expect, expectTypeOf, it } from 'vitest';
import {
  type ContentField,
  type RowOf,
  selectSendsOf,
  useIsSending,
  useMutation,
  WaitOfRow,
} from './row-mutation.hook';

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
  const refusals = new Map<string, (error: Error) => void>();
  const wrapper = ({ children }: PropsWithChildren) =>
    createElement(QueryClientProvider, { client }, children);
  const { result } = renderHook(
    () => {
      const punch = useMutation({
        ...(mutationKey === undefined ? {} : { mutationKey }),
        mutationFn: async ({ slug }: Punch) =>
          await new Promise<void>((resolve, reject) => {
            answers.set(slug, resolve);
            refusals.set(slug, reject);
          }),
      });
      const otherHook = useMutation({
        ...(mutationKey === undefined ? {} : { mutationKey }),
        mutationFn: async ({ slug }: Punch) => await Promise.resolve(slug),
      });
      const signIn = useMutation({
        content: ['email'],
        mutationFn: async ({ email }: { email: string }) => await Promise.resolve(email),
      });
      const waits = {
        alice: useIsSending(punch.sends, { slug: 'alice' }),
        bruno: useIsSending(punch.sends, { slug: 'bruno' }),
        carla: useIsSending(punch.sends, { slug: 'carla' }),
      };
      return {
        punch,
        signIn,
        waits,
        isNobodySending: useIsSending(punch.sends, null),
        isOtherSending: useIsSending(otherHook.sends, { slug: 'alice' }),
      };
    },
    { wrapper },
  );
  const sendsByKey = selectSendsOf<Punch>(mutationKey ?? NO_SEND);
  const elsewhere = renderHook(
    () => ({
      alice: useIsSending(sendsByKey, { slug: 'alice' }),
      bruno: useIsSending(sendsByKey, { slug: 'bruno' }),
    }),
    { wrapper },
  );
  const listLeaving = () =>
    Object.entries(result.current.waits).flatMap(([slug, isSending]) => (isSending ? [slug] : []));
  return { result, answers, refusals, listLeaving, elsewhere: elsewhere.result, wrapper };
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
    expect(result.current.isOtherSending).toBe(false);
    expect(result.current.isNobodySending).toBe(false);
  });

  it('answers a screen that shows the sends of another, by their key', async () => {
    const { result, answers, elsewhere } = renderPunches(['races']);
    act(() => {
      result.current.punch.mutate({ slug: 'alice' });
    });
    await waitFor(() => {
      expect(elsewhere.current.alice).toBe(true);
    });
    expect(elsewhere.current.bruno).toBe(false);
    answers.get('alice')?.();
    await waitFor(() => {
      expect(elsewhere.current.alice).toBe(false);
    });
  });

  it('has no shared wait to read when the variables name a row', () => {
    const { result } = renderPunches();
    expectTypeOf(result.current.punch).not.toHaveProperty('isPending');
    expectTypeOf(result.current.punch).not.toHaveProperty('status');
    expectTypeOf(result.current.punch).not.toHaveProperty('variables');
    expectTypeOf(result.current.punch).not.toHaveProperty('isError');
    expectTypeOf(result.current.punch).not.toHaveProperty('isSuccess');
    expectTypeOf(result.current.signIn).toHaveProperty('isPending');
    expect(result.current.signIn.isPending).toBe(false);
  });

  it('asks for every field that names the row, and for none that may be empty', () => {
    const { result } = renderPunches();
    expectTypeOf<RowOf<EditionPunch, 'loopIndex'>>().toEqualTypeOf<{
      readonly editionSlug: string;
      readonly runnerSlug: string;
    }>();
    expectTypeOf<{ readonly editionSlug: string }>().not.toExtend<
      RowOf<EditionPunch, 'loopIndex'>
    >();
    expectTypeOf<RowOf<{ readonly songId?: string }>>().toEqualTypeOf<{
      readonly songId: string | undefined;
    }>();
    expectTypeOf<RowOf<{ readonly bib: number }>>().toEqualTypeOf<{ readonly bib: number }>();
    expectTypeOf<RowOf<{ readonly email: string }>>().toEqualTypeOf<{ readonly email: string }>();
    expectTypeOf<RowOf<boolean>>().toBeNever();
    expect(result.current.waits.alice).toBe(false);
  });

  it('names the row by the id or the slug of a whole object, which is never content', () => {
    const { result } = renderPunches();
    interface WholeRow {
      readonly runner: { readonly slug: string; readonly laps: number };
      readonly note: string;
      readonly place: { readonly latitude: number };
    }
    expectTypeOf<RowOf<WholeRow, 'note'>>().toEqualTypeOf<{
      readonly runner: { readonly slug: string };
    }>();
    expectTypeOf<ContentField<WholeRow>>().toEqualTypeOf<'note'>();
    expectTypeOf<RowOf<{ readonly place: WholeRow['place'] }>>().toBeNever();
    expect(result.current.waits.alice).toBe(false);
  });

  it('leaves out of the row what is said to be content, and never a field that names a row', () => {
    const { result } = renderPunches();
    expectTypeOf<ContentField<EditionPunch>>().toEqualTypeOf<'loopIndex'>();
    expectTypeOf<
      ContentField<{ readonly id: string; readonly name: string }>
    >().toEqualTypeOf<'name'>();
    expect(result.current.signIn).not.toHaveProperty('content');
  });

  it('keeps the variables of a refused send alone', async () => {
    const { result, refusals } = renderPunches();
    act(() => {
      result.current.punch.mutate({ slug: 'alice' });
    });
    await waitFor(() => {
      expect(refusals.has('alice')).toBe(true);
    });
    expect(result.current.punch.refused).toBeUndefined();
    refusals.get('alice')?.(new Error('409'));
    await waitFor(() => {
      expect(result.current.punch.refused).toEqual({ slug: 'alice' });
    });
  });

  it('draws one row of a list with its own wait', async () => {
    const { result, wrapper } = renderPunches();
    render(
      createElement(WaitOfRow<Punch>, {
        sends: result.current.punch.sends,
        row: { slug: 'bruno' },
        children: (isSending) => (isSending ? 'held' : 'free'),
      }),
      { wrapper },
    );
    expect(screen.getByText('free')).toBeTruthy();
    act(() => {
      result.current.punch.mutate({ slug: 'alice' });
      result.current.punch.mutate({ slug: 'bruno' });
    });
    expect(await screen.findByText('held')).toBeTruthy();
  });
});
