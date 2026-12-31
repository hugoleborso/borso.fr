import { useIsSending } from '@borso/shared/query-cache/row-mutation';
import { sendsOfPassages } from '../../lib/queries/passages.queries';
import { sendsOfPunches } from '../../lib/queries/punches';
import { isAnyMarkLeaving, type MarkPlace, nameMarkedRows } from './being-marked.core';

// @FollowsBlueprint hook-stateful-helper
export function useIsBeingMarked(place: MarkPlace, runnerSlug: string | null): boolean {
  const { punch, passage } = nameMarkedRows(place, runnerSlug);
  const isPunching = useIsSending(sendsOfPunches, punch);
  const isPassing = useIsSending(sendsOfPassages, passage);
  return isAnyMarkLeaving({ isPunching, isPassing });
}
