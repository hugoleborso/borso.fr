import { SeatDisc } from '@site/components/atoms/history/SeatDisc';
import { readOwnWinningPoints } from '@site/lib/history/history-format.utils';
import {
  ROW_MODE_KEY,
  selectRowStateKey,
  selectRowStatusKey,
} from '@site/lib/history/history-keys.core';
import type { HistoryEntry } from '@site/lib/history/history.queries';
import { useSeatName } from '@site/lib/player-name.hook';
import { ChevronRight, Crown, Timer, Zap } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { SeatStack } from './SeatStack';

interface HistoryRowProps {
  readonly entry: HistoryEntry;
  readonly moment: string;
  readonly name: string;
  readonly onOpen: () => void;
}

// @FollowsBlueprint molecule-presentational
export function HistoryRow({ entry, moment, name, onOpen }: HistoryRowProps) {
  const { t, i18n } = useTranslation('history');
  const winner = entry.seats.find((seat) => seat.seat === entry.winner) ?? null;
  const ownWinningPoints = readOwnWinningPoints(entry);
  const nameSeat = useSeatName();
  const ModeIcon = entry.mode === 'rush' ? Zap : Timer;
  const players = new Intl.ListFormat(i18n.language, { type: 'conjunction' }).format(
    entry.seats.map((seat) => nameSeat(seat)),
  );
  const state = t(selectRowStateKey(entry.status, entry.winner, ownWinningPoints), {
    mode: t(ROW_MODE_KEY[entry.mode]),
    count: ownWinningPoints ?? 0,
    winner: winner === null ? '' : nameSeat(winner),
  });
  return (
    <li>
      <button
        type="button"
        className="bg-parchment border-parchment-edge rounded-panel shadow-panel flex min-h-[66px] w-full items-center gap-1 border-[1.5px] px-2.5 py-1 text-left"
        aria-label={t('row.label', { name, players, state })}
        onClick={onOpen}
      >
        <span className="flex shrink-0 flex-col">
          <span className="font-display text-row leading-5 whitespace-nowrap">{moment}</span>
          <span className="text-ink-soft text-caption flex items-center gap-1.5 leading-5">
            <ModeIcon aria-hidden="true" className="size-4 shrink-0" />
            {t(selectRowStatusKey(entry.status, entry.mode))}
          </span>
        </span>
        <SeatStack
          isFitted
          seats={entry.seats.map((seat) => ({
            key: String(seat.seat),
            nickname: seat.nickname,
            colour: seat.colour,
            isBot: seat.kind === 'bot',
          }))}
        />
        {winner === null ? null : (
          <span className="flex shrink-0 items-center gap-1">
            <Crown aria-hidden="true" className="text-gold-deep size-4" />
            <SeatDisc
              nickname={winner.nickname}
              colour={winner.colour}
              isBot={winner.kind === 'bot'}
              size="small"
            />
          </span>
        )}
        {ownWinningPoints === null ? null : (
          <span className="bg-gold text-gold-ink font-display flex size-[26px] shrink-0 items-center justify-center rounded-full text-sm">
            {ownWinningPoints}
          </span>
        )}
        <ChevronRight aria-hidden="true" className="text-ink size-[18px] shrink-0" />
      </button>
    </li>
  );
}
