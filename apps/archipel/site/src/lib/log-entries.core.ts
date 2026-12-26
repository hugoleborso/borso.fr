import type { ActionRecord, Refusal } from '@domain/action.types';
import { type HandCard, type HandCardCounts } from '@domain/board/board.types';
import { HAND_CARDS } from '@domain/rules/hand.core';
import type { DicePair } from '@domain/dice.types';
import type { SeatIndex } from '@domain/game-settings.types';
import { showCardByFigure } from '@site/components/atoms/figure-icons.core';
import type { ShownConcept } from '@site/components/atoms/game-icons.core';
import type { RollHarvest } from './game-cache.core';
import type { RefusedSpot } from './refused-spot.core';
import { describeProgressRecord, type ProgressSentence } from './progress-log.core';

export type LogPart =
  | { readonly kind: 'icon'; readonly concept: ShownConcept }
  | { readonly kind: 'dice'; readonly dice: DicePair }
  | { readonly kind: 'cards'; readonly cards: HandCardCounts }
  | { readonly kind: 'seat'; readonly seat: SeatIndex }
  | { readonly kind: 'robot'; readonly seat: SeatIndex }
  | {
      readonly kind: 'gain';
      readonly seat: SeatIndex | null;
      readonly cards: readonly GainedCard[];
    }
  | { readonly kind: 'swap' };

export interface GainedCard {
  readonly card: HandCard;
  readonly count: number;
}

export type LogSentence =
  | 'roll'
  | 'place-settlement'
  | 'place-road'
  | 'place-city'
  | 'buy-development-card'
  | 'play-development-card'
  | 'discard'
  | 'move-blocker'
  | 'move-pirate'
  | 'steal'
  | 'offer-trade'
  | 'answer-trade'
  | 'confirm-trade'
  | 'withdraw-trade'
  | 'trade-with-bank'
  | 'end-turn'
  | 'pass-build-window'
  | 'game-started'
  | 'seat-taken-over'
  | 'seat-resumed'
  | 'place-ship'
  | 'move-ship'
  | 'improve-city'
  | 'build-city-wall'
  | 'build-defender'
  | 'activate-defender'
  | 'promote-defender'
  | 'move-defender'
  | 'displace-defender'
  | 'chase-blocker'
  | 'choose-gold'
  | 'choose-pillaged-city'
  | 'relocate-defender'
  | 'choose-aqueduct-resource'
  | ProgressSentence
  | 'vote-done'
  | 'rush-rolled'
  | 'other';

export type LogFilter = 'all' | 'dice' | 'trades' | 'builds';

export interface LogEntry {
  readonly key: string;
  readonly seat: SeatIndex | null;
  readonly parts: readonly LogPart[];
  readonly sentence: LogSentence;
  readonly refusal: Refusal | null;
  readonly filter: Exclude<LogFilter, 'all'> | null;
}

export interface RefusalNote {
  readonly id: number;
  readonly seat: SeatIndex | null;
  readonly refusal: Refusal;
  readonly spot: RefusedSpot | null;
  readonly revision: number;
}

export function readActorSeat(record: ActionRecord): SeatIndex | null {
  return record.actor.kind === 'clock' ? null : record.actor.seat;
}

const icon = (concept: ShownConcept): LogPart => ({
  kind: 'icon',
  concept: showCardByFigure(concept),
});

export interface Described {
  readonly sentence: LogSentence;
  readonly parts: readonly LogPart[];
  readonly filter: LogEntry['filter'];
}

function describeOther(parts: readonly LogPart[]): Described {
  return { sentence: 'other', parts, filter: null };
}

// @FollowsBlueprint core-view-projection
function describeRecord(record: ActionRecord): Described {
  const { action, outcome } = record;
  switch (action.type) {
    case 'roll':
    case 'rush-rolled':
      return {
        sentence: action.type,
        parts:
          outcome?.dice === undefined
            ? [icon('action.roll')]
            : [{ kind: 'dice', dice: outcome.dice }],
        filter: 'dice',
      };
    case 'place-settlement':
    case 'place-road':
    case 'place-city':
    case 'place-ship':
    case 'improve-city':
    case 'build-city-wall':
    case 'build-defender':
    case 'promote-defender':
      return { sentence: action.type, parts: [icon(`action.${action.type}`)], filter: 'builds' };
    case 'buy-development-card':
      return {
        sentence: action.type,
        parts: [
          icon('action.buy-development-card'),
          ...(outcome?.developmentCard === undefined
            ? []
            : [icon(`development-card.${outcome.developmentCard}`)]),
        ],
        filter: 'builds',
      };
    case 'play-development-card':
      return {
        sentence: action.type,
        parts: [icon(`development-card.${action.card.kind}`)],
        filter: null,
      };
    case 'discard':
      return {
        sentence: action.type,
        parts: [icon('action.discard'), { kind: 'cards', cards: action.cards }],
        filter: null,
      };
    case 'move-blocker':
      return action.blocker === 'pirate'
        ? { sentence: 'move-pirate', parts: [icon('marker.pirate')], filter: null }
        : { sentence: action.type, parts: [icon('marker.blocker')], filter: null };
    case 'steal':
      return {
        sentence: action.type,
        parts: [
          icon('action.steal'),
          { kind: 'seat', seat: action.victim },
          ...(outcome?.stolenCards ?? []).map((stolen): LogPart => ({
            kind: 'cards',
            cards: { [stolen.card]: 1 },
          })),
        ],
        filter: null,
      };
    case 'offer-trade':
      return {
        sentence: action.type,
        parts: [
          { kind: 'cards', cards: action.give },
          { kind: 'swap' },
          { kind: 'cards', cards: action.receive },
        ],
        filter: 'trades',
      };
    case 'answer-trade':
      return {
        sentence: action.type,
        parts: [icon(action.answer.kind === 'refuse' ? 'marker.refuse' : 'marker.accept')],
        filter: 'trades',
      };
    case 'confirm-trade':
      return {
        sentence: action.type,
        parts: [icon('action.offer-trade'), { kind: 'seat', seat: action.partner }],
        filter: 'trades',
      };
    case 'withdraw-trade':
      return { sentence: action.type, parts: [icon('action.withdraw-trade')], filter: 'trades' };
    case 'trade-with-bank':
      return {
        sentence: action.type,
        parts: [
          { kind: 'cards', cards: action.give },
          { kind: 'swap' },
          { kind: 'cards', cards: action.receive },
        ],
        filter: 'trades',
      };
    case 'end-turn':
    case 'pass-build-window':
      return { sentence: action.type, parts: [icon(`action.${action.type}`)], filter: null };
    case 'game-started':
      return { sentence: action.type, parts: [icon('ui.start')], filter: null };
    case 'seat-taken-over':
      return {
        sentence: action.type,
        parts: [
          { kind: 'seat', seat: action.seat },
          { kind: 'robot', seat: action.seat },
        ],
        filter: null,
      };
    case 'seat-resumed':
      return {
        sentence: action.type,
        parts: [{ kind: 'seat', seat: action.seat }, icon('ui.connected')],
        filter: null,
      };
    case 'play-progress-card':
    case 'give-commodity':
    case 'give-cards':
    case 'take-cards':
    case 'take-progress-card':
    case 'discard-progress-card':
    case 'choose-progress-reward':
    case 'remove-defender':
    case 'place-deserted-defender':
      return describeProgressRecord(action);
    case 'move-ship':
    case 'activate-defender':
    case 'move-defender':
    case 'displace-defender':
    case 'chase-blocker':
    case 'choose-gold':
    case 'choose-pillaged-city':
    case 'relocate-defender':
    case 'choose-aqueduct-resource':
    case 'vote-done':
      return { sentence: action.type, parts: [icon(`action.${action.type}`)], filter: null };
    case 'build-window-closed':
    case 'offer-expired':
      return describeOther([icon('marker.clock')]);
  }
}

export function projectLogEntry(record: ActionRecord): LogEntry {
  const described = describeRecord(record);
  return {
    key: `record-${record.revision}`,
    seat: readActorSeat(record),
    parts: described.parts,
    sentence: described.sentence,
    refusal: null,
    filter: described.filter,
  };
}

export function projectRefusalEntry(note: RefusalNote): LogEntry {
  return {
    key: `refusal-${note.id}`,
    seat: note.seat,
    parts: [icon(`refusal.${note.refusal}`)],
    sentence: 'other',
    refusal: note.refusal,
    filter: null,
  };
}

export function filterLog(entries: readonly LogEntry[], filter: LogFilter): LogEntry[] {
  return filter === 'all' ? [...entries] : entries.filter((entry) => entry.filter === filter);
}

export interface ShownCard {
  readonly card: HandCard;
  readonly count: number;
  readonly isSeveral: boolean;
}

export function listShownCards(cards: HandCardCounts): ShownCard[] {
  return HAND_CARDS.flatMap((card) => {
    const count = cards[card] ?? 0;
    return count > 0 ? [{ card, count, isSeveral: count > 1 }] : [];
  });
}

function listGainedCards(cards: HandCardCounts): GainedCard[] {
  return HAND_CARDS.flatMap((card) => {
    const count = cards[card] ?? 0;
    return count > 0 ? [{ card, count }] : [];
  });
}

export function attachHarvest(entry: LogEntry, harvest: RollHarvest | null): LogEntry {
  if (harvest === null || entry.key !== `record-${harvest.revision}`) return entry;
  const own = harvest.gains.filter((gain) => gain.seat === entry.seat);
  const others = harvest.gains.filter((gain) => gain.seat !== entry.seat);
  const gains = [
    ...own.map((gain): LogPart => ({
      kind: 'gain',
      seat: null,
      cards: listGainedCards(gain.cards),
    })),
    ...others.map((gain): LogPart => ({
      kind: 'gain',
      seat: gain.seat,
      cards: listGainedCards(gain.cards),
    })),
  ];
  return { ...entry, parts: [...entry.parts, ...gains] };
}
