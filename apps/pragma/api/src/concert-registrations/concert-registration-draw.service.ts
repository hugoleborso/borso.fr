import type { DatabaseExecutor } from '../database/client';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';
import { didClaimConcertWithin } from '../sessions/sessions.service';
import { decideDraw, type Draw } from './concert-registrations.core';
import {
  clearDrawWithin,
  type ConcertRegistrationRow,
  listRegistrationsOfConcertWithin,
  markDrawnWithin,
  runInOneRegistrationTransaction,
} from './concert-registrations.repository';
import { describeRegistrations } from './concert-registrations.service';
import { refuse, type Refused, type RegistrationListEntry } from './concert-registrations.types';

export interface DrawWinnersParams {
  readonly sessionId: string;
  readonly replacesWinners: boolean;
  readonly random: () => number;
  readonly now: Date;
}

export type DrawWinnersOutcome = { kind: 'ok'; registrations: RegistrationListEntry[] } | Refused;

interface SavedDraw extends Draw {
  readonly registrations: readonly ConcertRegistrationRow[];
}

async function drawWinnersWithin(
  executor: DatabaseExecutor,
  params: DrawWinnersParams,
): Promise<SavedDraw | Refused> {
  const isConcertClaimed = await didClaimConcertWithin(executor, params.sessionId);
  if (!isConcertClaimed) return refuse('not-a-concert');
  const draw = decideDraw({
    registrations: await listRegistrationsOfConcertWithin(executor, params.sessionId),
    replacesWinners: params.replacesWinners,
    random: params.random,
  });
  if (draw.kind === 'refused') return draw;
  await clearDrawWithin(executor, draw.replacedWinnerIds);
  await markDrawnWithin(executor, draw.winnerIds, params.now);
  return {
    ...draw,
    registrations: await listRegistrationsOfConcertWithin(executor, params.sessionId),
  };
}

// @FollowsBlueprint service-orchestration
export async function drawWinners(params: DrawWinnersParams): Promise<DrawWinnersOutcome> {
  addWideEventFields({
    'concert.id': params.sessionId,
    'draw.replaces_winners': params.replacesWinners,
  });
  const draw = await runInOneRegistrationTransaction(
    async (executor) => await drawWinnersWithin(executor, params),
  );
  if (draw.kind === 'refused') return draw;
  addWideEventFields({
    'draw.entrant_count': draw.entrantCount,
    'draw.replaced_winner_ids': draw.replacedWinnerIds,
    'draw.winner_ids': draw.winnerIds,
  });
  return { kind: 'ok', registrations: await describeRegistrations(draw.registrations) };
}
