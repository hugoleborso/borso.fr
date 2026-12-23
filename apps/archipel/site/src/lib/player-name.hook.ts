import type { BotLevel, SeatIndex } from '@domain/game-settings.types';
import type { TableSeat } from '@domain/views/live-message.types';
import { useTranslation } from 'react-i18next';
import { selectBotLabelKey } from './game-labels.core';

export interface NamedSeat {
  readonly nickname: string;
  readonly botLevel: BotLevel | null;
}

// @FollowsBlueprint hook-stateless-callback
export function useSeatName(): (seat: NamedSeat) => string {
  const { t } = useTranslation('game');
  return (seat) =>
    seat.botLevel === null
      ? seat.nickname
      : t('bot.name', { level: t(selectBotLabelKey(seat.botLevel)) });
}

export function usePlayerNames(table: readonly TableSeat[]): (seat: SeatIndex) => string {
  const nameSeat = useSeatName();
  return (seat) => {
    const entry = table.find((candidate) => candidate.seat === seat);
    if (entry === undefined) return '';
    return nameSeat({ nickname: entry.nickname, botLevel: entry.bot?.level ?? null });
  };
}
