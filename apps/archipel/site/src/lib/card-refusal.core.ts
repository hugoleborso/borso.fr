import { IMPROVEMENT_TRACKS, type ProgressCardKind } from '@domain/cities/cities.types';
import { TOP_IMPROVEMENT_LEVEL } from '@domain/cities/improvement.core';
import { CHEAPER_CITY_COST } from '@domain/cities/progress-science.core';
import type { DevelopmentCardKind } from '@domain/game-state.types';
import { countCards, hasCards, readCount } from '@domain/rules/hand.core';
import type { OwnHand, SeatView } from '@domain/views/seat-view.types';
import { listOfferedOfType, selectOwnSeat } from './game-screen.core';

export type CardRefusal =
  | 'none-held'
  | 'wrong-phase'
  | 'not-your-turn'
  | 'before-roll-only'
  | 'after-roll-only'
  | 'bought-this-turn'
  | 'already-played'
  | 'bank-short'
  | 'dice-chosen'
  | 'cards-short'
  | 'city-required'
  | 'changes-nothing';

export const YEAR_OF_PLENTY_PICKS = 2;

function refuseMoment(view: SeatView): CardRefusal | null {
  if (view.phase === 'rush-live') return null;
  if (view.phase !== 'roll' && view.phase !== 'main') return 'wrong-phase';
  return view.turn?.seat === selectOwnSeat(view) ? null : 'not-your-turn';
}

function refuseHeldDevelopmentCard(
  view: SeatView,
  ownHand: OwnHand,
  kind: DevelopmentCardKind,
): CardRefusal {
  const bought = readCount(ownHand.developmentCardsBoughtThisTurn, kind);
  if (readCount(ownHand.developmentCards, kind) === bought) return 'bought-this-turn';
  const isBankShort = kind === 'year-of-plenty' && countCards(view.bank) < YEAR_OF_PLENTY_PICKS;
  return isBankShort ? 'bank-short' : 'already-played';
}

// @FollowsBlueprint core-decision-table-for-a-lifecycle
export function explainDevelopmentRefusal(
  view: SeatView,
  kind: DevelopmentCardKind,
): CardRefusal | null {
  const { ownHand } = view;
  if (ownHand === null || readCount(ownHand.developmentCards, kind) === 0) return 'none-held';
  if (kind === 'victory-point') return null;
  const isPlayable = listOfferedOfType(view, 'play-development-card').some(
    (action) => action.card.kind === kind,
  );
  if (isPlayable) return null;
  return refuseMoment(view) ?? refuseHeldDevelopmentCard(view, ownHand, kind);
}

function refuseSideOfRoll(view: SeatView, kind: ProgressCardKind): CardRefusal | null {
  const isDiceCard = kind === 'choose-dice';
  if (isDiceCard && view.phase === 'main') return 'before-roll-only';
  return !isDiceCard && view.phase === 'roll' ? 'after-roll-only' : null;
}

function hasOwnCity(view: SeatView): boolean {
  return view.buildings.some(
    (building) => building.kind === 'city' && building.seat === selectOwnSeat(view),
  );
}

function hasTrackToImprove(view: SeatView): boolean {
  const own = view.cities?.seats.find((entry) => entry.seat === selectOwnSeat(view));
  return IMPROVEMENT_TRACKS.some((track) => own?.improvements[track] !== TOP_IMPROVEMENT_LEVEL);
}

function refuseProgressEffect(view: SeatView, kind: ProgressCardKind): CardRefusal {
  switch (kind) {
    case 'choose-dice':
      return 'dice-chosen';
    case 'double-wheat':
    case 'double-ore':
      return 'bank-short';
    case 'free-city-wall':
      return hasOwnCity(view) ? 'changes-nothing' : 'city-required';
    case 'cheaper-improvement':
      if (!hasOwnCity(view)) return 'city-required';
      return hasTrackToImprove(view) ? 'cards-short' : 'changes-nothing';
    case 'cheaper-city':
      return hasCards(view.ownHand?.hand ?? {}, CHEAPER_CITY_COST)
        ? 'changes-nothing'
        : 'cards-short';
    default:
      return 'changes-nothing';
  }
}

export function explainProgressRefusal(view: SeatView, kind: ProgressCardKind): CardRefusal | null {
  const isPlayable = listOfferedOfType(view, 'play-progress-card').some(
    (action) => action.card.kind === kind,
  );
  if (isPlayable) return null;
  return refuseMoment(view) ?? refuseSideOfRoll(view, kind) ?? refuseProgressEffect(view, kind);
}
