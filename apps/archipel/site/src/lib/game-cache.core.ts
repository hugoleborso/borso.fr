import type { ActionRecord } from '@domain/action.types';
import type { PlayerColour, SeatIndex } from '@domain/game-settings.types';
import type { GameStatus, Phase } from '@domain/game-state.types';
import {
  type AbsenceSummary,
  type LiveMessage,
  type Reaction,
  REACTIONS,
  type SeatAbsence,
  type TableSeat,
} from '@domain/views/live-message.types';
import type { SeatView } from '@domain/views/seat-view.types';
import { sumDice } from '@domain/rules/dice.core';
import { listHarvest, type SeatHarvest } from '@domain/rules/production.core';
import { z } from 'zod';
import type { GameAnswer } from './api.client';

export interface GameCache {
  readonly code: string;
  readonly status: GameStatus;
  readonly hostSeat: SeatIndex;
  readonly rematchCode: string | null;
  readonly groupId: string | null;
  readonly table: readonly TableSeat[];
  readonly view: SeatView;
  readonly log: readonly ActionRecord[];
  readonly connectedSeats: readonly SeatIndex[];
  readonly absences: readonly SeatAbsence[];
  readonly spectatorCount: number;
  readonly harvest: RollHarvest | null;
  readonly absence: AbsenceSummary | null;
  readonly reactions: readonly HeardReaction[];
}

export interface HeardReaction {
  readonly id: number;
  readonly from: SeatIndex | null;
  readonly reaction: Reaction;
  readonly target: SeatIndex | null;
}

export interface RollHarvest {
  readonly revision: number;
  readonly gains: readonly SeatHarvest[];
}

function isObject(value: unknown): value is object {
  return typeof value === 'object' && value !== null;
}

const seatViewSchema = z.custom<SeatView>(
  (value) =>
    isObject(value) &&
    'revision' in value &&
    typeof value.revision === 'number' &&
    'phase' in value &&
    'legalActions' in value,
);

const tableSeatSchema = z.custom<TableSeat>(
  (value) => isObject(value) && 'seat' in value && 'colour' in value,
);

const absenceSummarySchema = z.custom<AbsenceSummary>(
  (value) => isObject(value) && 'turns' in value && 'points' in value && 'built' in value,
);

const actionRecordSchema = z.custom<ActionRecord>(
  (value) => isObject(value) && 'revision' in value && 'action' in value,
);

function selectStatus(phase: Phase): GameStatus {
  if (phase === 'lobby') return 'lobby';
  return phase === 'finished' ? 'finished' : 'live';
}

function isAtLeastAsNew(cached: SeatView, incoming: SeatView): boolean {
  return incoming.revision >= cached.revision;
}

export function measureRollHarvest(
  before: SeatView,
  after: SeatView,
  records: readonly ActionRecord[],
): RollHarvest | null {
  if (after.revision !== before.revision + 1) return null;
  const record = records.find((candidate) => candidate.revision === after.revision);
  const dice = record?.outcome?.dice;
  if (dice === undefined) return null;
  return { revision: after.revision, gains: listHarvest(before, sumDice(dice)) };
}

function keepHarvest(
  cache: GameCache,
  view: SeatView,
  records: readonly ActionRecord[],
): RollHarvest | null {
  return measureRollHarvest(cache.view, view, records) ?? cache.harvest;
}

// @FollowsBlueprint core-newest-view-wins
export function receiveAnswer(cache: GameCache | undefined, answer: GameAnswer): GameCache {
  if (cache !== undefined && !isAtLeastAsNew(cache.view, answer.view)) return cache;
  return {
    code: answer.code,
    status: answer.status,
    hostSeat: answer.hostSeat,
    rematchCode: answer.rematchCode,
    groupId: answer.groupId,
    table: answer.table,
    view: answer.view,
    log: answer.log,
    connectedSeats: answer.view.connectedSeats,
    absences: cache?.absences ?? [],
    spectatorCount: cache?.spectatorCount ?? 0,
    harvest: cache === undefined ? null : keepHarvest(cache, answer.view, answer.log),
    absence: answer.absence ?? null,
    reactions: cache?.reactions ?? [],
  };
}

export function appendRecords(
  log: readonly ActionRecord[],
  records: readonly ActionRecord[],
): readonly ActionRecord[] {
  const lastRevision = log.at(-1)?.revision ?? 0;
  const fresh = records.filter((record) => record.revision > lastRevision);
  const isContiguous = fresh[0]?.revision === lastRevision + 1;
  return isContiguous ? [...log, ...fresh] : log;
}

function receiveView(
  cache: GameCache,
  { view, records, absence }: Extract<LiveMessage, { readonly kind: 'view' }>,
): GameCache {
  if (!isAtLeastAsNew(cache.view, view)) return cache;
  return {
    ...cache,
    view,
    log: appendRecords(cache.log, records),
    status: selectStatus(view.phase),
    connectedSeats: view.connectedSeats,
    harvest: keepHarvest(cache, view, records),
    absence,
  };
}

export function receiveLiveMessage(cache: GameCache, message: LiveMessage): GameCache {
  switch (message.kind) {
    case 'view':
      return receiveView(cache, message);
    case 'table':
      return { ...cache, table: message.table };
    case 'presence':
      return {
        ...cache,
        connectedSeats: message.connectedSeats,
        absences: message.absences,
        hostSeat: message.hostSeat,
        spectatorCount: message.spectatorCount,
      };
    case 'rematch':
      return { ...cache, rematchCode: message.code };
    case 'group':
      return { ...cache, groupId: message.groupId };
    case 'reaction':
      return {
        ...cache,
        reactions: [
          {
            id: cache.reactions.length + 1,
            from: message.from,
            reaction: message.reaction,
            target: message.target,
          },
          ...cache.reactions,
        ],
      };
  }
}

const seatIndexSchema = z.number().int().nonnegative();

const liveMessageSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('view'),
    view: seatViewSchema,
    records: z.array(actionRecordSchema),
    absence: absenceSummarySchema.nullable().catch(null),
  }),
  z.object({ kind: z.literal('table'), table: z.array(tableSeatSchema) }),
  z.object({
    kind: z.literal('presence'),
    connectedSeats: z.array(seatIndexSchema),
    absences: z.array(z.object({ seat: seatIndexSchema, since: z.string() })),
    hostSeat: seatIndexSchema,
    spectatorCount: z.number().int().nonnegative(),
  }),
  z.object({ kind: z.literal('rematch'), code: z.string().nullable() }),
  z.object({ kind: z.literal('group'), groupId: z.string() }),
  z.object({
    kind: z.literal('reaction'),
    from: seatIndexSchema.nullable(),
    reaction: z.enum(REACTIONS),
    target: seatIndexSchema.nullable(),
  }),
]);

function parseJson(raw: unknown): unknown {
  if (typeof raw !== 'string') return null;
  // Stryker disable BlockStatement: equivalent, the undefined an emptied try or catch answers fails the message schema exactly as null does.
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
  // Stryker restore BlockStatement
}

// @FollowsBlueprint core-failure-code-from-an-untrusted-body
export function parseLiveMessage(raw: unknown): LiveMessage | null {
  const message = liveMessageSchema.safeParse(parseJson(raw));
  return message.success ? message.data : null;
}

export function selectViewerColour(cache: GameCache): PlayerColour | null {
  const { viewer } = cache.view;
  // Stryker disable next-line ConditionalExpression: equivalent, a spectator viewer has no seat, so the lookup below would compare with undefined and find no entry, the same null.
  if (viewer.kind !== 'seat') return null;
  return cache.table.find((entry) => entry.seat === viewer.seat)?.colour ?? null;
}
