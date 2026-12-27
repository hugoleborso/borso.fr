import type { GameSettings } from '@domain/game-settings.types';
import type { ActionRecord } from '@domain/action.types';
import { buildAbsenceSummary } from '@domain/views/absence-summary.core';
import type { AbsenceSummary } from '@domain/views/live-message.types';
import type { Viewer } from '@domain/views/seat-view.types';
import { reportGameFailure } from '../helpers/observability/error-reporting.adapter';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';

export interface PlayedLog {
  readonly code: string;
  readonly settings: GameSettings;
  readonly records: readonly ActionRecord[];
}

// @FollowsBlueprint service-orchestration
export function readAbsence(log: PlayedLog, viewer: Viewer): AbsenceSummary | null {
  try {
    return buildAbsenceSummary(log, viewer);
  } catch (error) {
    if (!(error instanceof Error)) throw error;
    addWideEventFields({ 'game.is_absence_unreadable': true });
    reportGameFailure(error, { gameCode: log.code, revision: log.records.length });
    return null;
  }
}
