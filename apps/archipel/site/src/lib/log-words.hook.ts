import type { SeatIndex } from '@domain/game-settings.types';
import { useTranslation } from 'react-i18next';
import { selectRefusalLabelKey, selectSentenceLabelKey } from './game-labels.core';
import type { PanelState } from './game-screen.core';
import type { LogEntry } from './log-entries.core';
import type { LogSeat } from './log-line.core';

interface LogWords {
  readonly seatOf: (seat: SeatIndex) => LogSeat | null;
  readonly sentenceOf: (line: LogEntry) => string;
}

// @FollowsBlueprint hook-stateless-callback
export function useLogWords(
  panels: readonly PanelState[],
  own: SeatIndex | null,
  nameOf: (seat: SeatIndex) => string,
): LogWords {
  const { t } = useTranslation('game');
  const { t: translateLog } = useTranslation('log');
  return {
    seatOf: (seat) => {
      const panel = panels.find((candidate) => candidate.seat === seat);
      if (panel === undefined) return null;
      const isOwn = seat === own;
      const name = isOwn ? t('panel.me') : nameOf(seat);
      return { name, colour: panel.colour, isBot: panel.botLevel !== null };
    },
    sentenceOf: ({ refusal, sentence }) =>
      refusal === null
        ? translateLog(selectSentenceLabelKey(sentence))
        : translateLog(selectRefusalLabelKey(refusal)),
  };
}
