import type { ApiRoot } from '@domain/stale-scope.core';
import { listTypedNumbers, listTypedTexts, type TypedNumbers } from '../typed-texts.core';
import {
  DELETE_METHOD,
  HANDED_OVER,
  readEarlierFields,
  readHandedOver,
} from './earlier-change.core';
import { bandListKey } from './band-lists.core';
import { type ChangedThing, forgetWhatWasSeen, type RefusedChange } from './refused-changes.core';

const SET_ASIDE_STATUS = 500;

export interface ToldRefusal {
  readonly key: string;
  readonly refusedAt: number;
  readonly deleted: { readonly name: string | null } | null;
  readonly name?: string | null | undefined;
  readonly root: string;
  readonly createdId?: string | undefined;
  readonly isDeletion: boolean;
  readonly typedTexts: readonly string[];
  readonly typedNumbers: readonly TypedNumbers[];
  readonly refusedWith?: unknown;
  readonly canSendAgain: boolean;
}

export type WrittenRoot = ApiRoot | ((input: unknown) => string | null) | undefined;

export interface RefusalContext {
  readonly written: WrittenRoot;
  readonly deletedThing: ChangedThing | null;
}

function selectRoot(written: WrittenRoot, input: unknown): string {
  return (typeof written === 'function' ? written(input) : written) ?? '';
}

function readSentFields({ metadata: { input }, mutations }: RefusedChange): object {
  const typed = forgetWhatWasSeen(input);
  const isAskedApart = typeof typed === 'object' && typed !== null && Object.keys(typed).length > 0;
  return isAskedApart ? typed : { ...mutations[0]?.changes };
}

export interface SendingAgain {
  readonly key: string;
  readonly hasRowsToShow: boolean;
}

// @FollowsBlueprint core-decision
export function planSendAgain(
  { key, request, status, mutations }: RefusedChange,
  newKey: string,
): SendingAgain {
  const isMaybeApplied = status === SET_ASIDE_STATUS;
  return {
    key: isMaybeApplied ? key : newKey,
    hasRowsToShow: request !== HANDED_OVER && mutations.length > 0,
  };
}

// @FollowsBlueprint core-decision
export function findDeletion(refusals: readonly ToldRefusal[], key: string): ToldRefusal | null {
  return refusals.find((told) => told.key === key && told.deleted !== null) ?? null;
}

// @FollowsBlueprint core-projection
export function sortTold(refusals: readonly ToldRefusal[]): ToldRefusal[] {
  return [...refusals].sort((left, right) => left.refusedAt - right.refusedAt);
}

// @FollowsBlueprint core-projection
export function describeToldRefusal(
  refused: RefusedChange,
  { written, deletedThing }: RefusalContext,
): ToldRefusal {
  const [subject] = refused.mutations;
  const earlier = readHandedOver(refused.request, refused.metadata.input);
  const fields = earlier === null ? readSentFields(refused) : readEarlierFields(earlier);
  return {
    key: refused.key,
    refusedAt: refused.refusedAt,
    deleted: deletedThing === null ? null : { name: deletedThing.name },
    name: refused.metadata.things[0]?.name ?? null,
    root:
      deletedThing === null
        ? selectRoot(written, refused.metadata.input)
        : bandListKey(deletedThing.collection)[0],
    createdId: subject?.type === 'insert' ? subject.key : undefined,
    isDeletion: subject?.type === 'delete' || earlier?.method === DELETE_METHOD,
    typedTexts: listTypedTexts(fields),
    typedNumbers: listTypedNumbers(fields),
    refusedWith: refused.body,
    canSendAgain: deletedThing === null && refused.status === SET_ASIDE_STATUS,
  };
}
