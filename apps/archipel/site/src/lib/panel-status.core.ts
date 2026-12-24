import { TAKEOVER_BOT_PROFILE } from '@domain/rules/deadline.core';
import type { IconConcept } from '@site/components/atoms/game-icons.core';
import type { SeatIndex } from '@domain/game-settings.types';
import { paintPlayerColour, type SeatPaint } from '@site/styles/player-colours.utils';
import type { AnswerMark, PanelState } from './game-screen.core';

// @FollowsBlueprint core-lookup-table
const ANSWER_ICONS: Readonly<Record<AnswerMark, IconConcept>> = {
  accept: 'marker.accept',
  refuse: 'marker.refuse',
  counter: 'action.offer-trade',
  waiting: 'ui.waiting',
};

export function selectPanelStatusIcon(panel: PanelState): IconConcept | null {
  if (panel.answer !== null) return ANSWER_ICONS[panel.answer];
  if (panel.isMovingBlocker) return 'marker.blocker';
  if (panel.isTakenOver) return `bot-level.${TAKEOVER_BOT_PROFILE.level}`;
  if (!panel.isConnected) return 'ui.disconnected';
  if (panel.hasVotedDone) return 'action.vote-done';
  if (panel.isAwaited && !panel.isActive) return 'marker.clock';
  return null;
}

export function paintSeat(panels: readonly PanelState[], seat: SeatIndex): SeatPaint | null {
  const panel = panels.find((candidate) => candidate.seat === seat);
  return panel === undefined ? null : paintPlayerColour(panel.colour);
}
