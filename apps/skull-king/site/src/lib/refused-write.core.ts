import type { PlayerColor } from '@domain/player-mark.core';
import { BONUS_KINDS, type BonusKind, selectFinalBid, UNWRITTEN_ENTRY } from '@domain/scoring.core';
import { formatCount } from './count-stepper.core';
import type { EntryEdit, GameEdit, PlayerEdit } from './game-edits.core';
import { formatSignedPoints } from './game-scores.core';
import type { GameView } from './game-view.core';
import { REFUSED_CARD_KEYS, REFUSED_COLOR_KEYS } from './translation-keys.core';

type TypedKey =
  | (typeof REFUSED_CARD_KEYS)[BonusKind]
  | (typeof REFUSED_COLOR_KEYS)[PlayerColor]
  | 'refused.bid'
  | 'refused.tricks'
  | 'refused.missed'
  | 'refused.harry'
  | 'refused.rascal'
  | 'refused.name'
  | 'refused.pirate';

interface TypedValue {
  readonly key: TypedKey;
  readonly value: string;
}

export interface RefusedWrite extends TypedValue {
  readonly name: string;
}

function describeTricks({ isMissed, tricks = null, seen }: EntryEdit): TypedValue {
  const count =
    isMissed === false ? selectFinalBid({ ...UNWRITTEN_ENTRY, ...seen, tricks: null }) : tricks;
  return isMissed === true && count === null
    ? { key: 'refused.missed', value: '' }
    : { key: 'refused.tricks', value: formatCount(count) };
}

function describeEntryEdit(edit: EntryEdit): TypedValue {
  const { bonuses = {}, bid, bidAdjustment, rascalBet } = edit;
  const [card] = BONUS_KINDS.flatMap((kind) => {
    const count = bonuses[kind];
    return count === undefined ? [] : [{ key: REFUSED_CARD_KEYS[kind], value: formatCount(count) }];
  });
  if (card !== undefined) return card;
  if (bid !== undefined) return { key: 'refused.bid', value: formatCount(bid) };
  if (bidAdjustment !== undefined) {
    return { key: 'refused.harry', value: formatSignedPoints(bidAdjustment) };
  }
  if (rascalBet !== undefined) return { key: 'refused.rascal', value: formatCount(rascalBet) };
  return describeTricks(edit);
}

function describePlayerEdit({ name, color }: PlayerEdit): TypedValue {
  if (name !== undefined) return { key: 'refused.name', value: name };
  return { key: color === undefined ? 'refused.pirate' : REFUSED_COLOR_KEYS[color], value: '' };
}

// @FollowsBlueprint utils-pure-module
export function describeRefusedWrite(
  game: GameView | undefined,
  change: GameEdit,
): RefusedWrite | null {
  if (change.kind !== 'entry' && change.kind !== 'player') return null;
  const player = game?.players.find((candidate) => candidate.id === change.playerId);
  if (player === undefined) return null;
  return change.kind === 'entry'
    ? { name: player.name, ...describeEntryEdit(change.edit) }
    : {
        name: change.edit.seen?.name ?? player.name,
        ...describePlayerEdit(change.edit),
      };
}
