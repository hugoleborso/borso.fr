import {
  type MutationFilters,
  type MutationKey,
  useMutation as useLibraryMutation,
  type UseMutationOptions,
  type UseMutationResult,
  useMutationState,
} from '@tanstack/react-query';
import { useId } from 'react';
import { isAboutRow } from './row-mutation.core';

type RowField = 'id' | 'slug' | 'path' | `${string}Id` | `${string}Slug`;

type FilledFieldOf<Variables, Field extends keyof Variables> = {
  [Name in Field]-?: null extends Variables[Name]
    ? never
    : undefined extends Variables[Name]
      ? never
      : Name;
}[Field];

type Named<Variables, Field extends keyof Variables> = {
  readonly [Name in Extract<Field, string>]: Variables[Name];
};

type RowOfObject<Variables, Field extends keyof Variables> = [Field] extends [never]
  ? never
  : [FilledFieldOf<Variables, Field>] extends [never]
    ? Named<Variables, Field>
    : Named<Variables, FilledFieldOf<Variables, Field>>;

export type RowOf<Variables> = Variables extends string
  ? string extends Variables
    ? string
    : never
  : Variables extends object
    ? RowOfObject<Variables, Extract<keyof Variables, RowField>>
    : never;

type LastSend<Data, Failure, Variables, Context> = Pick<
  UseMutationResult<Data, Failure, Variables, Context>,
  'mutate' | 'mutateAsync' | 'reset' | 'error' | 'data' | 'variables'
>;

export interface SendsInFlight<Variables> {
  readonly isPendingFor: (row: RowOf<Variables>) => boolean;
}

export type RowMutation<Data, Failure, Variables, Context = unknown> = LastSend<
  Data,
  Failure,
  Variables,
  Context
> &
  SendsInFlight<Variables>;

export type MutationOf<Data, Failure, Variables, Context> = [RowOf<Variables>] extends [never]
  ? UseMutationResult<Data, Failure, Variables, Context>
  : RowMutation<Data, Failure, Variables, Context>;

function useVariablesInFlight(filters: MutationFilters): readonly unknown[] {
  return useMutationState({
    filters: { ...filters, status: 'pending' },
    select: ({ state }) => state.variables,
  });
}

export function useSendsInFlight<Variables>(mutationKey: MutationKey): SendsInFlight<Variables> {
  const leaving = useVariablesInFlight({ mutationKey });
  return { isPendingFor: (row) => leaving.some((variables) => isAboutRow(variables, row)) };
}

/**
 * @Blueprint hook-row-mutation
 * @BlueprintName Row Mutation
 * @BlueprintUsage Use for every write of a site, in place of the `useMutation` of TanStack Query, which the linter refuses.
 * @BlueprintDescription One screen sends for several rows at once, and the library's `isPending` speaks of the last send alone. When the variables name a row, by a bare string, an `id`, a `slug`, a `path` or a field that ends in `Id` or `Slug`, the type has no `isPending` and no `status`. A row asks for its own wait with `isPendingFor`, which reads every send of this hook in flight and takes every one of those fields: `{ editionSlug }` alone would hold the runners of the whole race, so it does not compile without `runnerSlug`. A screen that shows the sends of another asks `useSendsInFlight` with their `mutationKey`. Variables that name no row keep the library's result, because one form has one send.
 */
export function useMutation<Data = unknown, Failure = Error, Variables = void, Context = unknown>(
  options: UseMutationOptions<Data, Failure, Variables, Context>,
): MutationOf<Data, Failure, Variables, Context>;
export function useMutation(options: UseMutationOptions): unknown {
  const sender = useId();
  const mutation = useLibraryMutation({ ...options, meta: { ...options.meta, sender } });
  const leaving = useVariablesInFlight({ predicate: ({ meta }) => meta?.sender === sender });
  return {
    ...mutation,
    isPendingFor: (row: unknown) => leaving.some((variables) => isAboutRow(variables, row)),
  };
}
