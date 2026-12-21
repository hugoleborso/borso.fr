import type { SeatIndex } from '@domain/game-settings.types';
import type { TableSeat } from '@domain/views/live-message.types';
import { useTranslation } from 'react-i18next';
import { selectBotLabelKey } from './game-labels.core';

// @FollowsBlueprint hook-stateless-callback
export function usePlayerNames(table: readonly TableSeat[]): (seat: SeatIndex) => string {
  const { t } = useTranslation('game');
  return (seat) => {
    const entry = table.find((candidate) => candidate.seat === seat);
    if (entry === undefined) return '';
    return entry.bot === null ? entry.nickname : t(selectBotLabelKey(entry.bot.level));
  };
}
