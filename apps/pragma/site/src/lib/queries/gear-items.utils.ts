/** @Feature sessions */

import { keepHoldingOfPresentMember, selectGearCopySource } from '@domain/gear-status.core';
import { isFixedStageObject, UNPLACED_GEAR } from '@domain/stage-plot.core';
import { CONCERT_KIND } from '@domain/upcoming-concerts.core';
import type { BandRow } from '../band/band-lists.setup';

type GearItem = BandRow<'gearItems'>;
type Session = BandRow<'sessions'>;

export interface GearCopySource {
  readonly sessionId: string;
  readonly venue: string | null;
  readonly date: string;
  readonly itemCount: number;
}

function listBandGearOf(gear: readonly GearItem[], sessionId: string): GearItem[] {
  return gear.filter(
    (item) => item.sessionId === sessionId && !isFixedStageObject(item.stageObject),
  );
}

// @FollowsBlueprint utils-pure-module
export function selectCopySource(
  sessions: readonly Session[],
  gear: readonly GearItem[],
  target: Session,
): GearCopySource | null {
  const concerts = sessions
    .filter((session) => session.kind === CONCERT_KIND)
    .map(({ id, venue, date }) => ({
      id,
      venue,
      date: new Date(date),
      gearItemCount: listBandGearOf(gear, id).length,
    }));
  const source = selectGearCopySource(concerts, { id: target.id, date: new Date(target.date) });
  if (source === null) return null;
  const { id: sessionId, venue, date, gearItemCount: itemCount } = source;
  return { sessionId, venue, date: date.toISOString(), itemCount };
}

export function selectNextGearPosition(gear: readonly GearItem[], sessionId: string): number {
  return gear
    .filter((item) => item.sessionId === sessionId)
    .reduce((next, item) => Math.max(next, item.position + 1), 0);
}

interface CopyTarget {
  readonly fromSessionId: string;
  readonly sessionId: string;
  readonly memberIds: ReadonlySet<string>;
}

// @FollowsBlueprint utils-pure-module
export function buildGearCopies(
  gear: readonly GearItem[],
  { fromSessionId, sessionId, memberIds }: CopyTarget,
): { readonly itemId: string; readonly copy: GearItem }[] {
  return [...listBandGearOf(gear, fromSessionId)]
    .sort((left, right) => left.position - right.position)
    .map((item, position) => {
      const { status, memberId } = keepHoldingOfPresentMember(item, memberIds);
      const { label, model } = item;
      const id = crypto.randomUUID();
      const copy = { ...UNPLACED_GEAR, id, sessionId, label, model, status, memberId, position };
      return { itemId: item.id, copy };
    });
}
