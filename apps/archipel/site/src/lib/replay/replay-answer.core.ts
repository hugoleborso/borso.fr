import type { ActionRecord } from '@domain/action.types';
import type { GameSettings } from '@domain/game-settings.types';
import { z } from 'zod';

export interface ReplaySource {
  readonly code: string;
  readonly settings: GameSettings;
  readonly records: readonly ActionRecord[];
}

function isRecordLike(value: unknown): boolean {
  return (
    typeof value === 'object' &&
    value !== null &&
    'revision' in value &&
    'actor' in value &&
    'action' in value
  );
}

function isSettingsLike(value: unknown): boolean {
  return typeof value === 'object' && value !== null && 'mode' in value && 'seatCount' in value;
}

const replayAnswerSchema = z.object({
  code: z.string(),
  replay: z.object({
    state: z.object({ settings: z.custom<GameSettings>(isSettingsLike) }),
    records: z.array(z.custom<ActionRecord>(isRecordLike)),
  }),
});

// @FollowsBlueprint types-front-end-owns-the-shape-it-reads
export function readReplaySource(body: unknown): ReplaySource {
  const answer = replayAnswerSchema.parse(body);
  return {
    code: answer.code,
    settings: answer.replay.state.settings,
    records: answer.replay.records,
  };
}
