import type { GameErrorCode } from '@domain/game-error.core';
import type { PirateAvatar } from '@domain/pirate-avatar.core';
import type { PlayerColor, PlayerIcon, PlayerMark } from '@domain/player-mark.core';
import {
  canCloseRound,
  isBidAdjustedOnce,
  isEveryBidPlaced,
  isRascalBetOnce,
  ROUND_COUNT,
  type RoundDiscards,
  type RoundPhase,
  selectCardCount,
  tallyTricks,
} from '@domain/round.core';
import {
  type BidAdjustment,
  BONUS_KINDS,
  type BonusCounts,
  type BonusKind,
  listBonusKinds,
  type RascalBet,
  type ScoredEntry,
  selectMaximumBonusCount,
  UNWRITTEN_ENTRY,
} from '@domain/scoring.core';

export interface RoundEntryFacts extends ScoredEntry {
  readonly playerId: string;
}

const ENTRY_CELLS = ['bid', 'bidAdjustment', 'rascalBet', 'isMissed', 'tricks'] as const;
type EntryCell = (typeof ENTRY_CELLS)[number];

const CHANGED_CELL_CODES = {
  bid: 'bid-changed',
  bidAdjustment: 'ability-changed',
  rascalBet: 'ability-changed',
  isMissed: 'tricks-changed',
  tricks: 'tricks-changed',
} as const satisfies Record<EntryCell, GameErrorCode>;

export type SeenCells = {
  readonly [Cell in EntryCell]?: ScoredEntry[Cell] | undefined;
};

export interface EntryWriteFacts {
  readonly roundNumber: number;
  readonly currentRound: number;
  readonly seatedPlayerIds: readonly string[];
  readonly hasExpansion: boolean;
  readonly playerId: string;
  readonly changes: EntryChanges;
  readonly seen: SeenCells;
  readonly seenBonuses: Partial<BonusCounts>;
  readonly roundEntries: readonly RoundEntryFacts[];
}

export interface EntryChangesInput {
  readonly bid?: number | null | undefined;
  readonly bidAdjustment?: BidAdjustment | null | undefined;
  readonly rascalBet?: RascalBet | null | undefined;
  readonly isMissed?: boolean | undefined;
  readonly tricks?: number | null | undefined;
  readonly bonuses?: Partial<BonusCounts> | null | undefined;
}

export interface EntryChanges extends Partial<BonusCounts> {
  readonly bid?: number | null;
  readonly bidAdjustment?: BidAdjustment;
  readonly rascalBet?: RascalBet;
  readonly isMissed?: boolean;
  readonly tricks?: number | null;
}

function isAboveCardCount(count: number | null | undefined, cardCount: number): boolean {
  return (count ?? 0) > cardCount;
}

export function refuseRoundWrite(roundNumber: number, currentRound: number): GameErrorCode | null {
  return roundNumber > currentRound ? 'round-not-played' : null;
}

function withAbilities(entry: RoundEntryFacts, changes: EntryChanges): RoundEntryFacts {
  return {
    ...entry,
    bidAdjustment: changes.bidAdjustment ?? entry.bidAdjustment,
    rascalBet: changes.rascalBet ?? entry.rascalBet,
  };
}

function isSecondAbility(facts: EntryWriteFacts): boolean {
  const after = facts.roundEntries.map((entry) =>
    entry.playerId === facts.playerId ? withAbilities(entry, facts.changes) : entry,
  );
  return !isBidAdjustedOnce(after) || !isRascalBetOnce(after);
}

interface WrittenBonus {
  readonly kind: BonusKind;
  readonly count: number;
}

function listWrittenBonuses(changes: EntryChanges): readonly WrittenBonus[] {
  return BONUS_KINDS.flatMap((kind) => {
    const count = changes[kind];
    return count === undefined ? [] : [{ kind, count }];
  });
}

function isBonusAllowed({ kind, count }: WrittenBonus, hasExpansion: boolean): boolean {
  return (
    listBonusKinds(hasExpansion).includes(kind) &&
    count <= selectMaximumBonusCount(kind, hasExpansion)
  );
}

function refuseCellWrite(
  { changes, seen }: EntryWriteFacts,
  stored: ScoredEntry,
): GameErrorCode | null {
  const written = ENTRY_CELLS.filter((cell) => changes[cell] !== undefined);
  if (written.some((cell) => seen[cell] === undefined)) return 'value-out-of-range';
  const conflicts = written.filter(
    (cell) => stored[cell] !== seen[cell] && stored[cell] !== changes[cell],
  );
  return conflicts.map((cell) => CHANGED_CELL_CODES[cell]).at(0) ?? null;
}

function refuseBonusWrite(facts: EntryWriteFacts, stored: BonusCounts): GameErrorCode | null {
  const { hasExpansion, seenBonuses } = facts;
  const written = listWrittenBonuses(facts.changes);
  const isEveryBonusValid = written.every(
    (bonus) => isBonusAllowed(bonus, hasExpansion) && seenBonuses[bonus.kind] !== undefined,
  );
  if (!isEveryBonusValid) return 'value-out-of-range';
  return written.every(({ kind }) => seenBonuses[kind] === stored[kind]) ? null : 'bonus-changed';
}

// @FollowsBlueprint core-decision-table-for-a-lifecycle
export function refuseEntryWrite(facts: EntryWriteFacts): GameErrorCode | null {
  const roundRefusal = refuseRoundWrite(facts.roundNumber, facts.currentRound);
  if (roundRefusal !== null) return roundRefusal;
  if (!facts.seatedPlayerIds.includes(facts.playerId)) return 'player-not-found';
  const cardCount = selectCardCount(
    facts.roundNumber,
    facts.seatedPlayerIds.length,
    facts.hasExpansion,
  );
  if (
    isAboveCardCount(facts.changes.bid, cardCount) ||
    isAboveCardCount(facts.changes.tricks, cardCount)
  ) {
    return 'value-out-of-range';
  }
  if (isSecondAbility(facts)) return 'value-out-of-range';
  const stored =
    facts.roundEntries.find((entry) => entry.playerId === facts.playerId) ?? UNWRITTEN_ENTRY;
  return refuseCellWrite(facts, stored) ?? refuseBonusWrite(facts, stored.bonuses);
}

function selectBonusChanges(
  bonuses: Partial<BonusCounts> | null | undefined,
  hasExpansion: boolean,
): Partial<BonusCounts> {
  if (bonuses === undefined) return {};
  return bonuses ?? Object.fromEntries(listBonusKinds(hasExpansion).map((kind) => [kind, 0]));
}

export function selectEntryChanges(input: EntryChangesInput, hasExpansion: boolean): EntryChanges {
  return {
    ...(input.bid === undefined ? {} : { bid: input.bid }),
    ...(input.bidAdjustment === undefined ? {} : { bidAdjustment: input.bidAdjustment ?? 0 }),
    ...(input.rascalBet === undefined ? {} : { rascalBet: input.rascalBet ?? 0 }),
    ...(input.isMissed === undefined ? {} : { isMissed: input.isMissed }),
    ...(input.tricks === undefined ? {} : { tricks: input.tricks }),
    ...selectBonusChanges(input.bonuses, hasExpansion),
  };
}

export interface SeatToCreate extends PlayerMark {
  readonly name: string;
  readonly avatar?: PirateAvatar | undefined;
  readonly isMe?: boolean | undefined;
}

export interface CreatedSeat extends PlayerMark {
  readonly seat: number;
  readonly name: string;
  readonly avatar: string | null;
  readonly accountId: string | null;
}

function storeAvatar(avatar: PirateAvatar | undefined): string | null {
  return avatar === undefined ? null : JSON.stringify(avatar);
}

export function seatTable(
  players: readonly SeatToCreate[],
  accountId: string | null,
): readonly CreatedSeat[] {
  return players.map(({ name, icon, color, avatar, isMe }, seat) => ({
    seat,
    name,
    icon,
    color,
    avatar: storeAvatar(avatar),
    accountId: isMe === true ? accountId : null,
  }));
}

export interface PlayerChangesInput {
  readonly name?: string | undefined;
  readonly icon?: PlayerIcon | undefined;
  readonly color?: PlayerColor | undefined;
  readonly avatar?: PirateAvatar | undefined;
}

export interface PlayerChanges {
  readonly name?: string;
  readonly icon?: PlayerIcon;
  readonly color?: PlayerColor;
  readonly avatar?: string;
}

export function selectPlayerChanges(input: PlayerChangesInput): PlayerChanges {
  return {
    ...(input.name === undefined ? {} : { name: input.name }),
    ...(input.icon === undefined ? {} : { icon: input.icon }),
    ...(input.color === undefined ? {} : { color: input.color }),
    ...(input.avatar === undefined ? {} : { avatar: JSON.stringify(input.avatar) }),
  };
}

export interface ClaimableSeat {
  readonly id: string;
  readonly accountId: string | null;
}

export interface SeatClaim {
  readonly refusal: GameErrorCode | null;
  readonly isLinking: boolean;
}

export function decideSeatClaim(
  seats: readonly ClaimableSeat[],
  playerId: string,
  accountId: string,
): SeatClaim {
  const seat = seats.find((candidate) => candidate.id === playerId);
  if (seat === undefined) return { refusal: 'player-not-found', isLinking: false };
  if (seat.accountId === null) return { refusal: null, isLinking: true };
  return { refusal: seat.accountId === accountId ? null : 'seat-taken', isLinking: false };
}

export interface PhasePosition {
  readonly round: number;
  readonly phase: RoundPhase;
}

export interface PlayedRound extends RoundDiscards {
  readonly number: number;
  readonly cardCount: number;
  readonly entries: readonly ScoredEntry[];
}

export interface PhaseMoveFacts {
  readonly current: PhasePosition;
  readonly target: PhasePosition;
  readonly rounds: readonly PlayedRound[];
}

function isSamePosition(first: PhasePosition, second: PhasePosition): boolean {
  return first.round === second.round && first.phase === second.phase;
}

function isWithinRound(current: PhasePosition, target: PhasePosition): boolean {
  return target.round === current.round && target.phase !== 'finished';
}

function isNextRound(current: PhasePosition, target: PhasePosition): boolean {
  return target.round === current.round + 1 && target.phase === 'bidding';
}

function isClosingLastRound(current: PhasePosition, target: PhasePosition): boolean {
  return (
    current.round === ROUND_COUNT && current.phase === 'scoring' && target.round === ROUND_COUNT
  );
}

function areBidsPlaced(rounds: readonly PlayedRound[], roundNumber: number): boolean {
  return rounds.every((round) => round.number !== roundNumber || isEveryBidPlaced(round.entries));
}

function isBalanced(round: PlayedRound): boolean {
  return canCloseRound(tallyTricks(round.entries, round.cardCount, round));
}

export function refusePhaseMove(facts: PhaseMoveFacts): GameErrorCode | null {
  const { current, target } = facts;
  if (isSamePosition(current, target)) return null;
  const isWithin = isWithinRound(current, target);
  if (!isWithin && !isNextRound(current, target) && !isClosingLastRound(current, target)) {
    return 'value-out-of-range';
  }
  if (target.phase === 'scoring' && !areBidsPlaced(facts.rounds, target.round)) {
    return 'bids-missing';
  }
  if (!isWithin && !facts.rounds.every(isBalanced)) return 'tricks-unbalanced';
  return null;
}
