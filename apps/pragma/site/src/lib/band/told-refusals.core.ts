import type { ApiRoot } from '@domain/stale-scope.core';
import { listTypedNumbers, listTypedTexts, type TypedNumbers } from '../typed-texts.core';
import { DELETE_METHOD, readEarlierFields, readHandedOver } from './earlier-change.core';
import type { RefusedChange } from './refused-changes.core';

const SET_ASIDE_STATUS = 500;

export interface ToldRefusal {
  readonly key: string;
  readonly root: string;
  readonly createdId?: string | undefined;
  readonly isDeletion: boolean;
  readonly typedTexts: readonly string[];
  readonly typedNumbers: readonly TypedNumbers[];
  readonly refusedWith?: unknown;
  readonly canSendAgain: boolean;
}

export type WrittenRoot = ApiRoot | ((input: unknown) => string | null) | undefined;

function selectRoot(written: WrittenRoot, input: unknown): string {
  return (typeof written === 'function' ? written(input) : written) ?? '';
}

function readSentFields({ metadata: { input }, mutations }: RefusedChange): object {
  const isAskedApart = typeof input === 'object' && input !== null;
  return isAskedApart ? input : { ...mutations[0]?.changes };
}

// @FollowsBlueprint core-projection
export function describeToldRefusal(refused: RefusedChange, written: WrittenRoot): ToldRefusal {
  const [subject] = refused.mutations;
  const earlier = readHandedOver(refused.request, refused.metadata.input);
  const fields = earlier === null ? readSentFields(refused) : readEarlierFields(earlier);
  return {
    key: refused.key,
    root: selectRoot(written, refused.metadata.input),
    createdId: subject?.type === 'insert' ? subject.key : undefined,
    isDeletion: subject?.type === 'delete' || earlier?.method === DELETE_METHOD,
    typedTexts: listTypedTexts(fields),
    typedNumbers: listTypedNumbers(fields),
    refusedWith: refused.body,
    canSendAgain: refused.status === SET_ASIDE_STATUS,
  };
}
