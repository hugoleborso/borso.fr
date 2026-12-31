import {
  type MutationFilters,
  type MutationKey,
  useMutation as useLibraryMutation,
  type UseMutationOptions,
  type UseMutationResult,
  useMutationState,
} from '@tanstack/react-query';
import { type ReactNode, useId } from 'react';
import { isAboutRow } from './row-mutation.core';

type RowField = 'id' | 'slug' | 'path' | `${string}Id` | `${string}Slug`;

type OpenName<Value> = Value extends string
  ? string extends Value
    ? Value
    : never
  : Value extends number
    ? number extends Value
      ? Value
      : never
    : Value extends object
      ? NameWithin<Value, Extract<OpenFieldOf<Value>, RowField>>
      : never;

type NameWithin<Value, Field extends keyof Value> = [Field] extends [never]
  ? never
  : Named<Value, Field>;

type RequiredFieldOf<Variables> = {
  [Field in keyof Variables]-?: null extends Variables[Field]
    ? never
    : undefined extends Variables[Field]
      ? never
      : Field;
}[keyof Variables];

type OpenFieldOf<Variables> = {
  [Field in RequiredFieldOf<Variables>]: [OpenName<Variables[Field]>] extends [never]
    ? never
    : Field;
}[RequiredFieldOf<Variables>];

type NamingFieldOf<Variables, Content> = Exclude<OpenFieldOf<Variables>, Content>;

type OptionalNameOf<Variables> = Extract<keyof Variables, RowField>;

type Named<Variables, Field extends keyof Variables> = {
  readonly [Name in Extract<Field, string>]-?: Variables[Name] extends object
    ? OpenName<Variables[Name]>
    : Variables[Name];
};

type RowOfObject<Variables, Content> = [NamingFieldOf<Variables, Content>] extends [never]
  ? [OptionalNameOf<Variables>] extends [never]
    ? never
    : Named<Variables, OptionalNameOf<Variables>>
  : Named<Variables, NamingFieldOf<Variables, Content>>;

export type RowOf<Variables, Content = never> = Variables extends string | number
  ? OpenName<Variables>
  : Variables extends object
    ? RowOfObject<Variables, Content>
    : never;

type ObjectFieldOf<Variables> = {
  [Field in keyof Variables]: Variables[Field] extends object ? Field : never;
}[keyof Variables];

export type ContentField<Variables> = Variables extends object
  ? Exclude<Extract<OpenFieldOf<Variables>, string>, RowField | ObjectFieldOf<Variables>>
  : never;

class SendsOf<Row> {
  readonly #filters: MutationFilters;
  declare protected readonly acceptsRow: (row: Row) => void;

  constructor(filters: MutationFilters) {
    this.#filters = filters;
  }

  static readFilters(sends: Sends<never>): MutationFilters {
    return sends.#filters;
  }
}

export type Sends<Row> = SendsOf<Row>;

type LastSend<Data, Failure, Variables, Context> = Pick<
  UseMutationResult<Data, Failure, Variables, Context>,
  'mutate' | 'mutateAsync' | 'reset' | 'error' | 'data'
>;

export interface RowMutation<
  Data,
  Failure,
  Variables,
  Context = unknown,
  Row = RowOf<Variables>,
> extends LastSend<Data, Failure, Variables, Context> {
  readonly sends: Sends<Row>;
  readonly refused: Variables | undefined;
}

export type MutationOf<Data, Failure, Variables, Context, Content = never> = [
  RowOf<Variables, Content>,
] extends [never]
  ? UseMutationResult<Data, Failure, Variables, Context>
  : RowMutation<Data, Failure, Variables, Context, RowOf<Variables, Content>>;

export interface SendOptions<
  Data,
  Failure,
  Variables,
  Context,
  Content extends string,
> extends UseMutationOptions<Data, Failure, Variables, Context> {
  readonly content?: readonly Content[];
}

export function selectSendsOf<Variables, Content extends ContentField<Variables> = never>(
  mutationKey: MutationKey,
): Sends<RowOf<Variables, Content>> {
  return new SendsOf({ mutationKey });
}

export function useIsSending<Row>(sends: Sends<Row>, row: NoInfer<Row> | null): boolean {
  const leaving = useMutationState({
    filters: { ...SendsOf.readFilters(sends), status: 'pending' },
    select: ({ state }) => state.variables,
  });
  return row !== null && leaving.some((variables) => isAboutRow(variables, row));
}

interface WaitOfRowProps<Row> {
  readonly sends: Sends<Row>;
  readonly row: NoInfer<Row>;
  readonly children: (isSending: boolean) => ReactNode;
}

export function WaitOfRow<Row>({ sends, row, children }: WaitOfRowProps<Row>): ReactNode {
  return children(useIsSending(sends, row));
}

/**
 * @Blueprint hook-row-mutation
 * @BlueprintName Row Mutation
 * @BlueprintUsage Use for every write of a site, in place of the `useMutation` of TanStack Query, which the linter refuses.
 * @BlueprintDescription One screen sends for several rows at once, and the library's `isPending` speaks of the last send alone. When the variables can name a row, by a string or a number that is required, or by a whole object that holds an `id` or a `slug`, the type has no `isPending`, no `status` and no `variables`. The component of the row asks `useIsSending(mutation.sends, row)`, which reads every send of this hook in flight. It is a hook, so no list can gather the waits of its rows into one value, and it takes every field that names the row: `{ editionSlug }` alone would hold the runners of the whole race. A text or an amount that says what is sent, and not whom, is listed in `content`. Once nothing is left to name a row, one form or one choice has one send, and the library's result comes back whole. A screen that shows the sends of another asks for them by their key, through `selectSendsOf`.
 */
export function useMutation<
  Data = unknown,
  Failure = Error,
  Variables = void,
  Context = unknown,
  Content extends ContentField<Variables> = never,
>(
  options: SendOptions<Data, Failure, Variables, Context, Content>,
): MutationOf<Data, Failure, Variables, Context, Content>;
export function useMutation({
  content: _content,
  ...options
}: SendOptions<unknown, Error, unknown, unknown, string>): unknown {
  const sender = useId();
  const mutation = useLibraryMutation({ ...options, meta: { ...options.meta, sender } });
  return {
    ...mutation,
    refused: mutation.isError ? mutation.variables : undefined,
    sends: new SendsOf({ predicate: ({ meta }) => meta?.sender === sender }),
  };
}
